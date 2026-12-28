// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{database::classify, types::IntentRow};
use crate::{
    domains::{
        household_security::types::Scope,
        playback::commands::{
            database,
            types::{CommandRow, StatusResponse},
        },
    },
    services::playback_admission::{
        AdmissionError, AdmissionOwner, Request,
        observation::{self, Phase},
        vod,
    },
};
use sqlx::{FromRow, PgConnection, Row};
use std::sync::Arc;
use uuid::Uuid;

pub(in crate::domains::playback::commands) enum Lookup {
    Receipt(StatusResponse),
    Command(CommandRow, Request),
}

pub(in crate::domains::playback::commands) async fn lookup(
    owner: &Arc<AdmissionOwner>,
    scope: Scope,
    id: Uuid,
    idle: Option<i32>,
) -> Result<Lookup, AdmissionError> {
    let instance = owner.instance();
    owner
        .sql(false, move |conn| {
            Box::pin(async move {
                observation::phase(Phase::Authority);
                let revision = database::context(conn, scope, idle).await?;
                observation::phase(Phase::Snapshot);
                read(conn, scope, id, instance, revision).await
            })
        })
        .await
}

async fn read(
    conn: &mut PgConnection,
    scope: Scope,
    id: Uuid,
    instance: Uuid,
    revision: i64,
) -> Result<Lookup, AdmissionError> {
    let row = sqlx::query(
        "SELECT clock_timestamp() AS observed_at, i.id IS NOT NULL AS has_intent,
             i.household_id,i.session_id,i.credential_version,i.transport,i.profile_id,i.profile_revision,
             i.intent_hash AS start_hash,i.instance_id AS start_instance,
             i.admission_fenced,i.preparation_complete,i.promoted,
             r.id IS NOT NULL AS has_parent, r.fingerprint,r.instance_id,r.state AS reservation_state,r.deadline,
             c.reservation_id IS NOT NULL AS has_command,c.protocol,c.intent_hash,c.state,
             c.history_id,c.history_started_at,c.resources_completed,c.cleanup_uncertain
         FROM (VALUES ($1::uuid)) AS requested(id)
         LEFT JOIN playback_start_intents i ON i.id=requested.id AND i.household_id=$2
         LEFT JOIN playback_reservations r ON r.id=requested.id AND r.household_id=$2
         LEFT JOIN playback_vod_commands c ON c.reservation_id=r.id",
    ).bind(id).bind(scope.user).fetch_one(&mut *conn).await?;
    let has_command: bool = row.try_get("has_command")?;
    if row.try_get("has_intent")? {
        let intent = IntentRow::from_row(&row)?;
        let pending = classify(&intent, scope, revision, instance, id, None)?;
        if intent.promoted != row.try_get::<bool, _>("has_parent")?
            || intent.promoted != has_command
        {
            return Err(AdmissionError::Storage);
        }
        if let Some(status) = pending {
            return Ok(Lookup::Receipt(status));
        }
        if intent.instance_id != row.try_get::<Uuid, _>("instance_id")?
            || intent.intent_hash != row.try_get::<Option<Vec<u8>>, _>("intent_hash")?
        {
            return Err(AdmissionError::Storage);
        }
    }
    if !has_command {
        vod::missing(conn, id).await?;
        return Ok(Lookup::Receipt(StatusResponse::receipt(
            id,
            "unknown",
            row.try_get("observed_at")?,
            None,
        )));
    }
    let command = CommandRow::from_row(&row)?;
    let request = database::actor(id, &command, scope, revision, false)?;
    Ok(Lookup::Command(command, request))
}
