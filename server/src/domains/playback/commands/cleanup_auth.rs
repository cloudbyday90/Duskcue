// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::error::CommandError;
use crate::{
    domains::{auth::AuthError, household_security::types::Scope},
    error::AppError,
    extractors::{CredentialTransport, browser_session, extract_session_token},
    services::playback_admission::{
        AdmissionError,
        observation::{self, Phase, Retirement},
    },
    state::AppState,
};
use axum::{
    extract::FromRequestParts,
    http::request::Parts,
    response::{IntoResponse, Response},
};
use sqlx::PgConnection;
use uuid::Uuid;

pub struct CleanupActor {
    pub(super) scope: Scope,
    pub(super) credential: CleanupCredential,
}

pub struct CleanupCredential {
    hash: String,
    transport: CredentialTransport,
    expected: Option<Uuid>,
}

impl FromRequestParts<AppState> for CleanupCredential {
    type Rejection = Response;

    async fn from_request_parts(parts: &mut Parts, _: &AppState) -> Result<Self, Response> {
        let (token, transport) =
            extract_session_token(parts).map_err(IntoResponse::into_response)?;
        let hash = ring::digest::digest(&ring::digest::SHA256, token.as_bytes())
            .as_ref()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        let expected =
            browser_session::expected(&parts.headers, transport).map_err(|_| Self::expired())?;
        Ok(Self {
            hash,
            transport,
            expected,
        })
    }
}

impl CleanupCredential {
    pub(super) async fn resolve(
        &self,
        conn: &mut PgConnection,
        idle: Option<i32>,
    ) -> Result<Option<Scope>, AdmissionError> {
        let row: Option<(Uuid, Uuid, Option<Uuid>, i64)> = sqlx::query_as(
            "SELECT s.id,s.user_id,s.active_profile_id,s.credential_version
             FROM user_sessions s JOIN users u ON u.id=s.user_id
             WHERE s.token_hash=$1 AND s.expires_at>clock_timestamp()
               AND ($2::int IS NULL OR $2<=0 OR s.last_active_at>clock_timestamp()-make_interval(hours=>$2))
               AND u.status='active' AND u.deleted_at IS NULL",
        )
        .bind(&self.hash)
        .bind(idle)
        .fetch_optional(conn)
        .await?;
        let matched = row.filter(|(session, ..)| self.expected.is_none_or(|id| id == *session));
        Ok(matched.map(|(session, user, profile, version)| Scope {
            session,
            user,
            profile: profile.unwrap_or(Uuid::nil()),
            version,
            transport: self.transport,
            binding: None,
        }))
    }

    pub(super) fn hash(&self) -> &str {
        &self.hash
    }

    pub(super) fn expired() -> Response {
        AppError::Auth(AuthError::SessionExpired).into_response()
    }
}

impl FromRequestParts<AppState> for CleanupActor {
    type Rejection = Response;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Response> {
        let credential = CleanupCredential::from_request_parts(parts, state).await?;
        let owner = state
            .playback_admission
            .get()
            .ok_or_else(|| CommandError::Unavailable.into_response())?;
        let idle = state.runtime_config.load().auth.session_idle_timeout_hours;
        let actor = owner
            .retirement_sql(Retirement::Authentication, move |conn| {
                Box::pin(async move {
                    observation::phase(Phase::Authentication);
                    let resolved = credential.resolve(conn, idle).await?;
                    Ok(resolved.map(|scope| Self { scope, credential }))
                })
            })
            .await
            .map_err(|error| CommandError::from(error).into_response())?
            .ok_or_else(CleanupCredential::expired)?;
        Ok(actor)
    }
}
