// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::error::PlaybackError;
use uuid::Uuid;

pub(super) struct NewPlaySession<'a> {
    pub user_id: Uuid,
    pub profile_id: Uuid,
    pub media_item_id: Uuid,
    pub library_id: Uuid,
    pub stream_decision: &'a str,
    pub transcode_session_id: Option<Uuid>,
    pub media_file_id: Option<Uuid>,
    pub quality_mode: Option<&'a str>,
    pub max_streaming_bitrate: Option<u64>,
    pub playback_mode: &'a str,
    pub ambient_channel: Option<&'a crate::domains::profiles::types::AmbientChannelRow>,
    pub direct_context: Option<(&'a super::direct::DirectContext, Uuid)>,
    pub source_route: Option<&'a super::source_context::AcceptedRoute>,
}

impl NewPlaySession<'_> {
    pub(super) async fn insert<'e>(
        self,
        executor: impl sqlx::Executor<'e, Database = sqlx::Postgres>,
    ) -> Result<Uuid, PlaybackError> {
        let Self {
            user_id,
            profile_id,
            media_item_id,
            library_id,
            stream_decision,
            transcode_session_id,
            media_file_id,
            quality_mode,
            max_streaming_bitrate,
            playback_mode,
            ambient_channel,
            direct_context,
            source_route,
        } = self;
        let session_id = Uuid::now_v7();

        let mut metadata = serde_json::json!({
            "transcode_session_id": transcode_session_id,
            "media_file_id": media_file_id,
            "current_state": "playing",
            "current_position_ms": 0,
            "quality_mode": quality_mode,
            "max_streaming_bitrate": max_streaming_bitrate,
            "stream_decision": stream_decision,
        });
        if let Some((context, revision)) = direct_context {
            super::direct::attach(&mut metadata, context, revision);
        }
        if let Some(route) = source_route {
            super::source_context::attach(&mut metadata, route);
        }

        if let Some(channel) = ambient_channel {
            let result = sqlx::query(
            "INSERT INTO play_sessions (id, user_id, profile_id, media_item_id, library_id, playback_mode, \
             ambient_channel_id, started_at, client_name, stream_decision, metadata) \
             SELECT $1, $2, $3, $4, $5, $6, c.id, now(), 'duskcue-web', $10, $11 \
             FROM ambient_channels c \
             JOIN ambient_channel_items i ON i.channel_id = c.id AND i.media_item_id = $4 \
             WHERE c.id = $7 AND c.owner_user_id = $2 AND c.audience = $8 AND c.is_enabled = true \
               AND c.updated_at = $9",
        )
        .bind(session_id)
        .bind(user_id)
        .bind(profile_id)
        .bind(media_item_id)
        .bind(library_id)
        .bind(playback_mode)
        .bind(channel.id)
        .bind(&channel.audience)
        .bind(channel.updated_at)
        .bind(stream_decision)
        .bind(&metadata)
        .execute(executor)
        .await?;
            if result.rows_affected() == 0 {
                return Err(PlaybackError::AmbientChannelStale);
            }
        } else {
            sqlx::query(
            "INSERT INTO play_sessions (id, user_id, profile_id, media_item_id, library_id, playback_mode, \
             started_at, client_name, stream_decision, metadata) \
             VALUES ($1, $2, $3, $4, $5, $6, now(), 'duskcue-web', $7, $8)",
        )
        .bind(session_id)
        .bind(user_id)
        .bind(profile_id)
        .bind(media_item_id)
        .bind(library_id)
        .bind(playback_mode)
        .bind(stream_decision)
        .bind(&metadata)
        .execute(executor)
        .await?;
        }

        Ok(session_id)
    }
}
