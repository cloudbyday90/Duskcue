// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{
    cleanup_auth::{CleanupActor, CleanupCredential},
    database,
    error::CommandError,
    ownership::Commands,
    representation,
    types::{CommandRow, StatusResponse},
};
use crate::{
    domains::household_security::types::Scope,
    services::playback_admission::{
        AdmissionError, Request,
        observation::{self, Phase, Retirement},
        vod,
    },
    state::AppState,
};
use chrono::{DateTime, Utc};
use sqlx::PgConnection;
use std::sync::Arc;
use tokio::sync::Notify;
use uuid::Uuid;

struct Decision {
    outcome: Outcome,
    observed_at: DateTime<Utc>,
}

enum Outcome {
    Stopping(Option<Arc<Notify>>),
    Released,
    Failed,
    Uncertain,
}

impl Outcome {
    fn status(&self) -> &'static str {
        match self {
            Self::Stopping(_) => "stopping",
            Self::Released => "released",
            Self::Failed => "failed",
            Self::Uncertain => "uncertain",
        }
    }
}

async fn locked(
    conn: &mut PgConnection,
    scope: Scope,
    credential: Option<&CleanupCredential>,
    idle: Option<i32>,
    id: Uuid,
) -> Result<(CommandRow, Request), AdmissionError> {
    observation::phase(Phase::Authority);
    database::cleanup_session(conn, scope, idle, credential.map(CleanupCredential::hash)).await?;
    observation::phase(Phase::Snapshot);
    let Some(row) = database::read_scoped(conn, id, Some(scope.user)).await? else {
        vod::missing(conn, id).await?;
        return Err(AdmissionError::Conflict);
    };
    let request = database::actor(id, &row, scope, 0, true)?;
    Ok((row, request))
}

async fn decide(
    conn: &mut PgConnection,
    row: CommandRow,
    id: Uuid,
    instance: Uuid,
    commands: &Commands,
) -> Result<Decision, AdmissionError> {
    let mut observed_at = row.observed_at;
    let outcome = if row.reservation_state == "released" {
        if row.state == "failed" {
            Outcome::Failed
        } else {
            Outcome::Released
        }
    } else if row.instance_id != instance {
        Outcome::Uncertain
    } else {
        observation::phase(Phase::Transition);
        let retry = commands.get(id).map(|viewer| viewer.retry.target());
        sqlx::query(
            "UPDATE playback_reservations SET state='retiring' WHERE id=$1 AND state='held'",
        )
        .bind(id)
        .execute(&mut *conn)
        .await?;
        sqlx::query("UPDATE playback_vod_commands SET state='stopping' WHERE reservation_id=$1 AND state IN ('preparing','ready')")
            .bind(id).execute(&mut *conn).await?;
        observed_at = sqlx::query_scalar("SELECT clock_timestamp()")
            .fetch_one(conn)
            .await?;
        Outcome::Stopping(retry)
    };
    Ok(Decision {
        outcome,
        observed_at,
    })
}

pub(super) async fn stop(
    state: &AppState,
    scope: Scope,
    credential: Option<CleanupCredential>,
    id: Uuid,
) -> Result<StatusResponse, CommandError> {
    let owner = state
        .playback_admission
        .get()
        .ok_or(CommandError::Unavailable)?;
    let instance = owner.instance();
    let idle = state.runtime_config.load().auth.session_idle_timeout_hours;
    let commands = state.vod_commands.clone();
    let decision = owner
        .stop_sql(
            move |conn| {
                Box::pin(async move {
                    let (row, _) = locked(conn, scope, credential.as_ref(), idle, id).await?;
                    decide(conn, row, id, instance, &commands).await
                })
            },
            move |owner, decision| {
                if let Outcome::Stopping(retry) = &decision.outcome {
                    owner.stop(id)?;
                    if let Some(target) = retry {
                        target.notify_waiters();
                    }
                }
                Ok(())
            },
        )
        .await?;
    let mut receipt =
        StatusResponse::receipt(id, decision.outcome.status(), decision.observed_at, None);
    receipt.status_url = format!("/api/v1/playback-commands/{id}/retirement");
    Ok(receipt)
}

pub(super) async fn status(
    state: &AppState,
    actor: CleanupActor,
    id: Uuid,
) -> Result<StatusResponse, CommandError> {
    let owner = state
        .playback_admission
        .get()
        .ok_or(CommandError::Unavailable)?;
    let idle = state.runtime_config.load().auth.session_idle_timeout_hours;
    let (row, request) = owner
        .retirement_sql(Retirement::Status, move |conn| {
            Box::pin(
                async move { locked(conn, actor.scope, Some(&actor.credential), idle, id).await },
            )
        })
        .await?;
    if row.instance_id == owner.instance()
        && row.reservation_state == "held"
        && row.deadline > row.observed_at
    {
        return Err(CommandError::Conflict);
    }
    let mut response = representation::present(state, owner, row, request, true).await?;
    response.status_url = format!("/api/v1/playback-commands/{id}/retirement");
    Ok(response)
}
