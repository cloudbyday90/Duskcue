// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use crate::services::playback_admission::AdmissionError;
use chrono::{DateTime, Utc};
use sqlx::PgConnection;
use uuid::Uuid;

#[derive(sqlx::FromRow)]
struct Receipt {
    id: Uuid,
    reservation_id: Uuid,
    candidate_output: Uuid,
    clear_current: bool,
}

const RECHECK: &str = "
    SELECT o.id, o.reservation_id, o.candidate_output,
           v.current_output IS NOT DISTINCT FROM o.candidate_output AS clear_current
    FROM unnest($1::uuid[], $2::uuid[]) AS s(operation_id, viewer)
    JOIN playback_vod_operations o ON (o.id, o.reservation_id) = (s.operation_id, s.viewer)
    JOIN playback_reservations r ON r.id = o.reservation_id
    JOIN playback_vod_controls v ON v.reservation_id = r.id
    WHERE o.household_id = $3 AND r.household_id = $3 AND o.prune_after <= $4
      AND v.pending_operation IS DISTINCT FROM o.id
      AND (v.current_output IS DISTINCT FROM o.candidate_output
           OR (r.state = 'released' AND v.state = 'retiring'))
    ORDER BY o.reservation_id, o.id
    FOR UPDATE OF o";

const CLEAR_CURRENT: &str = "
    UPDATE playback_vod_controls
    SET current_output = NULL, checkpoint_output = NULL,
        checkpoint_sequence = 0, checkpoint_position = NULL
    WHERE reservation_id = $1 AND current_output = $2 AND state = 'retiring'";

const DELETE_OUTPUTS: &str = "
    DELETE FROM playback_vod_outputs x
    USING unnest($1::uuid[], $2::uuid[], $3::uuid[]) AS s(operation_id, viewer, output_id)
    WHERE (x.operation_id, x.reservation_id, x.id) = (s.operation_id, s.viewer, s.output_id)
      AND x.resources_completed";

const DELETE_OPERATIONS: &str = "
    DELETE FROM playback_vod_operations o
    USING unnest($1::uuid[], $2::uuid[]) AS s(operation_id, viewer)
    WHERE (o.id, o.reservation_id) = (s.operation_id, s.viewer)";

pub(super) async fn remove(
    conn: &mut PgConnection,
    household: Uuid,
    now: DateTime<Utc>,
    selected: Vec<(Uuid, Uuid)>,
) -> Result<usize, AdmissionError> {
    let (operations, viewers): (Vec<_>, Vec<_>) = selected.into_iter().unzip();
    let receipts: Vec<Receipt> = sqlx::query_as(RECHECK)
        .bind(operations)
        .bind(viewers)
        .bind(household)
        .bind(now)
        .fetch_all(&mut *conn)
        .await?;
    if receipts.is_empty() {
        return Ok(0);
    }
    let mut operations = Vec::with_capacity(receipts.len());
    let mut viewers = Vec::with_capacity(receipts.len());
    let mut outputs = Vec::with_capacity(receipts.len());
    for receipt in &receipts {
        if receipt.clear_current {
            let cleared = sqlx::query(CLEAR_CURRENT)
                .bind(receipt.reservation_id)
                .bind(receipt.candidate_output)
                .execute(&mut *conn)
                .await?;
            require_count(cleared.rows_affected(), 1)?;
        }
        operations.push(receipt.id);
        viewers.push(receipt.reservation_id);
        outputs.push(receipt.candidate_output);
    }
    let removed = sqlx::query(DELETE_OUTPUTS)
        .bind(&operations)
        .bind(&viewers)
        .bind(outputs)
        .execute(&mut *conn)
        .await?;
    require_count(removed.rows_affected(), receipts.len())?;
    let removed = sqlx::query(DELETE_OPERATIONS)
        .bind(operations)
        .bind(viewers)
        .execute(conn)
        .await?;
    require_count(removed.rows_affected(), receipts.len())?;
    Ok(receipts.len())
}

fn require_count(actual: u64, expected: usize) -> Result<(), AdmissionError> {
    if usize::try_from(actual) != Ok(expected) {
        return Err(AdmissionError::Storage);
    }
    Ok(())
}
