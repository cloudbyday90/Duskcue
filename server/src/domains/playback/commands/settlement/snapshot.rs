// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{database, types::SettlementResponse};
use crate::{
    domains::{household_security::types::Scope, playback::commands::types::PROTOCOL},
    services::playback_admission::AdmissionError,
};
use chrono::{DateTime, Utc};
use sqlx::PgConnection;
use uuid::Uuid;

#[derive(sqlx::FromRow)]
struct Snapshot {
    observed_at: DateTime<Utc>,
    matches_actor: Option<bool>,
    admission_fenced: bool,
    preparation_complete: bool,
    promoted: bool,
    settled: bool,
    uncertain: bool,
    parent_released: Option<bool>,
    parent_matches: Option<bool>,
    permanent: bool,
}

impl Snapshot {
    fn response(self, id: Uuid) -> Result<SettlementResponse, AdmissionError> {
        match self.matches_actor {
            Some(false) => return Err(AdmissionError::Conflict),
            None if self.parent_released.is_some() => return Err(AdmissionError::Conflict),
            _ => {}
        }
        if self.parent_matches == Some(false) || self.promoted != self.parent_released.is_some() {
            return Err(AdmissionError::Storage);
        }
        let permanent = self.matches_actor.is_none() && self.permanent;
        let status = if permanent || (self.settled && self.parent_released != Some(false)) {
            "settled"
        } else if self.uncertain {
            "uncertain"
        } else {
            "pending"
        };
        Ok(SettlementResponse {
            protocol: PROTOCOL,
            request_id: id,
            status,
            status_url: format!("/api/v1/playback-commands/{id}/settlement"),
            observed_at: self.observed_at,
            admission_fenced: permanent || self.admission_fenced,
            preparation_complete: permanent || self.preparation_complete,
            parent_released: self.parent_released,
        })
    }
}

pub(super) async fn read(
    conn: &mut PgConnection,
    scope: Scope,
    id: Uuid,
    instance: Uuid,
) -> Result<SettlementResponse, AdmissionError> {
    sqlx::query_as::<_,Snapshot>(
        "SELECT clock_timestamp() AS observed_at,
           (i.household_id=$2 AND i.session_id=$3 AND i.credential_version=$4 AND i.transport=$5) AS matches_actor,
           COALESCE(i.admission_fenced,false) AS admission_fenced,
           COALESCE(i.preparation_complete,false) AS preparation_complete,
           COALESCE(i.promoted,false) AS promoted,
           i.settled_at IS NOT NULL AS settled,
           COALESCE(i.instance_id<>$6 AND (NOT i.preparation_complete OR i.promoted),false) AS uncertain,
           r.state='released' AS parent_released, r.household_id=$2 AS parent_matches,
           uuid_extract_timestamp($1)<p.cutoff AS permanent
         FROM playback_retention p
         LEFT JOIN playback_start_intents i ON i.id=$1
         LEFT JOIN playback_reservations r ON r.id=$1
         WHERE p.id",
    )
    .bind(id)
    .bind(scope.user)
    .bind(scope.session)
    .bind(scope.version)
    .bind(database::transport(scope)?)
    .bind(instance)
    .fetch_one(conn)
    .await?
    .response(id)
}
