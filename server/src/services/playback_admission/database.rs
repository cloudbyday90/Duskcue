// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

mod lease;
#[cfg(test)]
pub(crate) mod qualification;

use super::{
    AdmissionError,
    observation::{self, Phase},
    types::Row,
};
use sqlx::{PgConnection, PgPool};
use std::time::Duration;
use tokio::time::{Instant, timeout_at};
use uuid::Uuid;

pub(super) async fn transaction<T>(
    pool: &PgPool,
    action: impl AsyncFnOnce(&mut PgConnection) -> Result<T, AdmissionError>,
) -> Result<T, AdmissionError> {
    let end = Instant::now() + Duration::from_secs(3);
    let connection = timeout_at(end, pool.acquire()).await.map_err(|_| {
        observation::deadline();
        AdmissionError::Storage
    })??;
    let mut lease = lease::Lease::new(connection);
    let conn = lease.connection()?;
    observation::phase(Phase::Begin);
    let result = timeout_at(end, async {
        sqlx::query("BEGIN ISOLATION LEVEL READ COMMITTED")
            .execute(&mut *conn)
            .await?;
        let backend: i32 = sqlx::query_scalar(
            "SELECT pg_backend_pid(),
                    set_config('lock_timeout','500ms',true),
                    set_config('statement_timeout','1500ms',true),
                    set_config('transaction_timeout','3s',true),
                    set_config('application_name',COALESCE($1,current_setting('application_name')),true)",
        )
        .bind(observation::label())
        .fetch_one(&mut *conn)
        .await?;
        observation::backend(backend);
        action(conn).await
    })
    .await
    .unwrap_or_else(|_| {
        observation::deadline();
        Err(AdmissionError::Storage)
    });
    match result {
        Ok(value) => {
            observation::phase(Phase::Commit);
            timeout_at(end, sqlx::query("COMMIT").execute(&mut *conn))
                .await
                .map_err(|_| {
                    observation::deadline();
                    AdmissionError::Indeterminate
                })?
                .map_err(|error| {
                    observation::failure(&error);
                    AdmissionError::Indeterminate
                })?;
            observation::cleanup();
            lease.committed();
            Ok(value)
        }
        Err(error) => {
            observation::cleanup();
            let _ = timeout_at(end, sqlx::query("ROLLBACK").execute(&mut *conn)).await;
            lease.discard(end).await;
            Err(error)
        }
    }
}

pub(super) async fn instance(
    conn: &mut PgConnection,
    id: Uuid,
    active: bool,
) -> Result<(), AdmissionError> {
    let row: Option<(bool,)> =
        sqlx::query_as("SELECT fenced FROM playback_instances WHERE id=$1 FOR SHARE")
            .bind(id)
            .fetch_optional(conn)
            .await?;
    match row {
        Some((false,)) => Ok(()),
        Some((true,)) if !active => Ok(()),
        _ => Err(AdmissionError::Closed),
    }
}

pub(super) async fn household(conn: &mut PgConnection, id: Uuid) -> Result<(), AdmissionError> {
    lock_household(conn, id)
        .await?
        .ok_or(AdmissionError::Authority)?;
    Ok(())
}

pub(super) async fn lock_household(
    conn: &mut PgConnection,
    id: Uuid,
) -> Result<Option<Uuid>, AdmissionError> {
    observation::household_started();
    let found = sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE")
        .bind(id)
        .fetch_optional(conn)
        .await?;
    if found.is_some() {
        observation::household_acquired();
    }
    Ok(found)
}

pub(super) async fn row(conn: &mut PgConnection, id: Uuid) -> Result<Option<Row>, AdmissionError> {
    Ok(sqlx::query_as(
        "WITH locked AS MATERIALIZED (
             SELECT id,instance_id,household_id,fingerprint,kind,assignment_id,
                    source_generation,channel_key,state,deadline
             FROM playback_reservations WHERE id=$1 FOR UPDATE
         )
         SELECT locked.*,clock_timestamp() AS observed_at FROM locked",
    )
    .bind(id)
    .fetch_optional(conn)
    .await?)
}
