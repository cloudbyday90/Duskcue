// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{database, snapshot, types::SettlementResponse};
use crate::{
    domains::{
        household_security::types::Scope,
        playback::commands::{cleanup_auth::CleanupCredential, error::CommandError},
    },
    services::playback_admission::{
        AdmissionError,
        observation::{self, Phase},
    },
    state::AppState,
};
use sqlx::PgConnection;
use uuid::Uuid;

pub(super) enum Read {
    Expired,
    Invalid,
    Found(SettlementResponse),
}

pub(super) async fn read(
    state: &AppState,
    credential: CleanupCredential,
    id: Option<Uuid>,
) -> Result<Read, CommandError> {
    let owner = state
        .playback_admission
        .get()
        .ok_or(CommandError::Unavailable)?;
    let instance = owner.instance();
    let idle = state.runtime_config.load().auth.session_idle_timeout_hours;
    Ok(owner
        .settlement_sql(move |conn| {
            Box::pin(async move {
                observation::phase(Phase::Authentication);
                let Some(scope) = credential.resolve(conn, idle).await? else {
                    return Ok(Read::Expired);
                };
                let Some(id) = id.filter(|id| id.get_version_num() == 7) else {
                    return Ok(Read::Invalid);
                };
                authorize(conn, scope, instance, idle, Some(credential.hash())).await?;
                observation::phase(Phase::Snapshot);
                snapshot::read(conn, scope, id, instance)
                    .await
                    .map(Read::Found)
            })
        })
        .await?)
}

async fn authorize(
    conn: &mut PgConnection,
    scope: Scope,
    instance: Uuid,
    idle: Option<i32>,
    hash: Option<&str>,
) -> Result<(), AdmissionError> {
    observation::phase(Phase::Instance);
    sqlx::query_scalar::<_, Uuid>("SELECT id FROM playback_instances WHERE id=$1 FOR SHARE")
        .bind(instance)
        .fetch_one(&mut *conn)
        .await?;
    observation::phase(Phase::Authority);
    super::super::database::cleanup_session(conn, scope, idle, hash).await?;
    observation::phase(Phase::Compatibility);
    database::compatible(conn).await
}

pub(in crate::domains::playback::commands) async fn withdraw(
    state: &AppState,
    scope: Scope,
    id: Uuid,
    credential: Option<CleanupCredential>,
) -> Result<SettlementResponse, CommandError> {
    if id.get_version_num() != 7 {
        return Err(CommandError::Invalid);
    }
    let owner = state
        .playback_admission
        .get()
        .ok_or(CommandError::Unavailable)?;
    let instance = owner.instance();
    let idle = state.runtime_config.load().auth.session_idle_timeout_hours;
    let (response, credential) = owner
        .sql(true, move |conn| {
            Box::pin(async move {
                authorize(
                    conn,
                    scope,
                    instance,
                    idle,
                    credential.as_ref().map(CleanupCredential::hash),
                )
                .await?;
                database::fence(conn, scope, id, instance).await?;
                let response = snapshot::read(conn, scope, id, instance).await?;
                Ok((response, credential))
            })
        })
        .await?;
    state.vod_commands.cancel_preparation(id)?;
    if response.parent_released == Some(false) {
        super::super::retirement::stop(state, scope, None, id).await?;
    }
    Ok(owner
        .sql(true, move |conn| {
            Box::pin(async move {
                authorize(
                    conn,
                    scope,
                    instance,
                    idle,
                    credential.as_ref().map(CleanupCredential::hash),
                )
                .await?;
                snapshot::read(conn, scope, id, instance).await
            })
        })
        .await?)
}
