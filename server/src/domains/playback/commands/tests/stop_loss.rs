// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{
    commit_proxy::Proxy,
    database::Database,
    settlement_reads::assert_unavailable,
    stop::{released, waiter},
    support::{self, Fixture},
};
use crate::domains::playback::commands::{cleanup_auth::CleanupActor, retirement};
use axum::{extract::FromRequestParts, http::Request};
use reqwest::Method;
use serde_json::json;
use std::time::Duration;
use uuid::Uuid;

pub(super) async fn observer_loss(db: &Database) -> anyhow::Result<()> {
    support::run(db, async |f| {
        let id = Uuid::now_v7();
        f.start(id, false, false).await?;
        f.ready(id).await?;
        sqlx::query("ALTER TABLE play_sessions_commands_test ADD CONSTRAINT stop_fixture CHECK (stopped_at IS NULL)")
            .execute(&db.pool).await?;
        f.owner.stop(id)?;
        tokio::time::timeout(Duration::from_secs(5), async {
            loop {
                let parked: bool = sqlx::query_scalar(
                    "SELECT r.state='retiring' AND c.cleanup_uncertain AND NOT c.resources_completed
                     FROM playback_reservations r JOIN playback_vod_commands c ON c.reservation_id=r.id WHERE r.id=$1"
                ).bind(id).fetch_one(&db.pool).await?;
                if parked {
                    return Ok::<_, anyhow::Error>(());
                }
                tokio::time::sleep(Duration::from_millis(25)).await;
            }
        }).await??;
        sqlx::query("ALTER TABLE play_sessions_commands_test DROP CONSTRAINT stop_fixture")
            .execute(&db.pool).await?;
        let (mut parts, _) = Request::builder()
            .header("cookie", format!("session={}", f.token))
            .body(())?
            .into_parts();
        let actor = CleanupActor::from_request_parts(&mut parts, &f.base.state)
            .await
            .map_err(|_| anyhow::anyhow!("Stop authentication failed"))?;
        let mut observer = db.pool.acquire().await?;
        let mut held = db.pool.begin().await?;
        let pid = sqlx::query_scalar(
            "SELECT pg_backend_pid() FROM playback_vod_commands WHERE reservation_id=$1 FOR UPDATE",
        )
        .bind(id)
        .fetch_one(&mut *held)
        .await?;
        tokio::select! {
            result = waiter(&mut observer, pid, "SELECT c.protocol,r.fingerprint") => { result?; },
            _ = retirement::stop(&f.base.state, actor.scope, Some(actor.credential), id) => {
                anyhow::bail!("Stop completed before the observer was dropped")
            }
        }
        held.rollback().await?;
        drop(observer);
        released(f, id).await?;
        let stops: i64 = sqlx::query_scalar("SELECT count(*) FROM play_events WHERE event_type='stop'")
            .fetch_one(&db.pool).await?;
        anyhow::ensure!(stops == 1, "retry must freeze one Stop event");
        Ok(())
    })
    .await
}

pub(super) async fn wire(db: &Database, before: bool) -> anyhow::Result<()> {
    let proxy = Proxy::start(
        &db.url,
        b"UPDATE playback_vod_commands SET state='stopping' WHERE reservation_id=$1",
        before,
        false,
    )
    .await?;
    proxy.resume();
    let pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(4)
        .acquire_timeout(Duration::from_secs(3))
        .connect(&proxy.url)
        .await?;
    let mut f = Fixture::with_owner_pool(db, Some(pool.clone())).await?;
    let result = async {
        let id = Uuid::now_v7();
        f.start(id, false, false).await?;
        f.ready(id).await?;
        let viewer = f.base.state.vod_commands.get(id).ok_or_else(|| anyhow::anyhow!("missing local viewer"))?;
        let path = format!("/api/v1/playback-commands/{id}");
        proxy.arm();
        let response = f.response(Method::POST, &format!("{path}/stop"), Some(json!({})), false).await?;
        proxy.resume();
        anyhow::ensure!(proxy.dropped() == 1);
        assert_unavailable(response).await?;
        anyhow::ensure!(tokio::time::timeout(Duration::from_millis(50), viewer.retry.notified()).await.is_err());
        let (reservation, command): (String, String) = sqlx::query_as(
            "SELECT r.state,c.state FROM playback_reservations r JOIN playback_vod_commands c ON c.reservation_id=r.id WHERE r.id=$1"
        ).bind(id).fetch_one(&db.pool).await?;
        if before {
            anyhow::ensure!(reservation == "held" && command == "ready" && viewer.group.active());
            let (status, _) = f.json(Method::GET, &format!("{path}/retirement"), None).await?;
            anyhow::ensure!(status == 409);
        } else {
            anyhow::ensure!(matches!(reservation.as_str(), "retiring" | "released") && command == "stopping");
        }
        f.stop(id).await?;
        released(&f, id).await?;
        let sessions: i64 = sqlx::query_scalar("SELECT count(*) FROM play_sessions WHERE stopped_at IS NOT NULL")
            .fetch_one(&db.pool).await?;
        anyhow::ensure!(sessions == 1);
        Ok::<_, anyhow::Error>(())
    }.await;
    proxy.resume();
    let cleanup = f.close().await;
    pool.close().await;
    let closed = proxy.finish().await;
    result?;
    cleanup?;
    closed
}
