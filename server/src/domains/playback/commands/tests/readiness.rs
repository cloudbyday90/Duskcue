// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{
    commit_proxy::Proxy,
    database::Database,
    settlement_reads::assert_unavailable,
    support::{self, Fixture},
};
use reqwest::Method;
use serde_json::Value;
use std::time::Duration;
use uuid::Uuid;

pub(super) async fn contention(db: &Database) -> anyhow::Result<()> {
    support::run(db, async |f| {
        let id = Uuid::now_v7();
        let path = format!("/api/v1/playback-commands/{id}");
        let mut held = db.pool.begin().await?;
        sqlx::query_scalar::<_, Uuid>("SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE")
            .bind(f.base.actor.user)
            .fetch_one(&mut *held)
            .await?;
        let refused = f.response(Method::GET, &path, None, false).await?;
        held.rollback().await?;
        assert_unavailable(refused).await?;
        let (status, unknown) = f.json(Method::GET, &path, None).await?;
        anyhow::ensure!(status == 200 && unknown["status"] == "unknown");

        overlap(db, f, id, &path).await?;
        let ready = observe_publication(db, f, id).await?;
        let mut held = db.pool.begin().await?;
        sqlx::query_scalar::<_, Uuid>(
            "SELECT id FROM playback_start_intents WHERE id=$1 FOR UPDATE",
        )
        .bind(id)
        .fetch_one(&mut *held)
        .await?;
        let result = unchanged(f, &path, &ready).await;
        held.rollback().await?;
        result?;
        f.stop(id).await?;
        Ok(())
    })
    .await
}

async fn overlap(db: &Database, f: &Fixture, id: Uuid, path: &str) -> anyhow::Result<()> {
    let mut observer = db.pool.acquire().await?;
    let mut held = db.pool.begin().await?;
    sqlx::query("LOCK TABLE playback_start_intents IN SHARE MODE")
        .execute(&mut *held)
        .await?;
    let pid: i32 = sqlx::query_scalar("SELECT pg_backend_pid()")
        .fetch_one(&mut *held)
        .await?;
    let (send, wait) = tokio::sync::oneshot::channel();
    let (start, read, release) = tokio::join!(
        f.start(id, false, false),
        async {
            wait.await?;
            f.json(Method::GET, path, None).await
        },
        async {
            tokio::time::timeout(Duration::from_secs(2), async {
                let mut signal = Some(send);
                loop {
                    let blocked: Option<bool> = sqlx::query_scalar(
                        "SELECT EXISTS(SELECT 1 FROM pg_stat_activity reader
                             WHERE reader.datname=current_database()
                             AND starts_with(reader.query,'SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE')
                             AND writer.pid=ANY(pg_blocking_pids(reader.pid)))
                         FROM pg_stat_activity writer WHERE writer.datname=current_database()
                         AND starts_with(writer.query,'INSERT INTO playback_start_intents')
                         AND $1=ANY(pg_blocking_pids(writer.pid))"
                    ).bind(pid).fetch_optional(&mut *observer).await?;
                    if blocked == Some(true) {
                        break;
                    }
                    if blocked.is_some() && let Some(sender) = signal.take() {
                        sender.send(()).map_err(|_| anyhow::anyhow!("observer dropped"))?;
                    }
                    tokio::time::sleep(Duration::from_millis(5)).await;
                }
                Ok::<_, anyhow::Error>(())
            }).await??;
            held.rollback().await?;
            Ok::<_, anyhow::Error>(())
        }
    );
    release?;
    start?;
    let (status, early) = read?;
    anyhow::ensure!(
        status == 200
            && early["status"] == "preparing"
            && early["ready"].is_null()
            && early["stream_url"].is_null()
    );
    Ok(())
}

async fn observe_publication(db: &Database, f: &Fixture, id: Uuid) -> anyhow::Result<Value> {
    let mut conn = db.pool.acquire().await?;
    let done = tokio_util::sync::CancellationToken::new();
    let (ready, sampling) = tokio::join!(
        async {
            let result = f.ready(id).await;
            done.cancel();
            result
        },
        async {
            let mut samples = 0u16;
            for _ in 0..200 {
                tokio::select! {
                    _ = done.cancelled() => break,
                    _ = tokio::time::sleep(Duration::from_millis(100)) => {}
                }
                let sample: Option<(String, String, i64)> = sqlx::query_as(
                    "SELECT CASE WHEN holder.query LIKE '%play_sessions%' THEN 'history'
                                 WHEN holder.query LIKE '%playback_vod_%' THEN 'output'
                                 WHEN holder.query LIKE '%playback_reservations%' THEN 'reservation'
                                 WHEN holder.query LIKE '%playback_start_intents%' THEN 'intent'
                                 WHEN holder.query LIKE '%streaming_policies%' THEN 'policy'
                                 WHEN holder.query LIKE '%user_sessions%' THEN 'session'
                                 WHEN holder.query LIKE '%media_%' THEN 'media'
                                 ELSE 'other' END,
                         CASE WHEN holder.wait_event_type='Lock' THEN 'waiting_on_lock'
                              WHEN holder.state='idle in transaction' THEN 'idle_in_transaction'
                              WHEN holder.wait_event_type='Client' THEN 'waiting_on_client'
                              WHEN holder.state='active' THEN 'active'
                              ELSE 'other' END,
                         (extract(epoch FROM clock_timestamp()-holder.xact_start)*1000)::bigint
                     FROM pg_stat_activity waiter JOIN pg_stat_activity holder
                         ON holder.pid=ANY(pg_blocking_pids(waiter.pid))
                     WHERE waiter.datname=current_database() AND holder.xact_start IS NOT NULL
                         AND starts_with(waiter.query,'SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE')
                     ORDER BY holder.xact_start LIMIT 1"
                ).fetch_optional(&mut *conn).await?;
                samples += 1;
                if let Some((activity, state, transaction_ms)) = sample {
                    tracing::debug!(target: "duskcue::readiness", activity, state, transaction_ms, "household blocker sample");
                }
            }
            tracing::debug!(target: "duskcue::readiness", samples, "publication sampling complete");
            Ok::<_, anyhow::Error>(())
        }
    );
    sampling?;
    ready
}

async fn unchanged(f: &Fixture, path: &str, ready: &Value) -> anyhow::Result<()> {
    let (status, observed) = f.json(Method::GET, path, None).await?;
    anyhow::ensure!(
        status == 200
            && observed["status"] == "ready"
            && observed["lease_deadline"] == ready["lease_deadline"]
            && observed["ready"] == ready["ready"]
            && observed["stream_url"] == ready["stream_url"],
        "independent readiness read changed or refused: {status}"
    );
    let counts: (i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM playback_reservations), (SELECT count(*) FROM play_sessions),
         (SELECT count(*) FROM playback_vod_commands)",
    )
    .fetch_one(&f.base.state.pool)
    .await?;
    anyhow::ensure!(counts == (1, 1, 1));
    Ok(())
}

#[derive(Clone, Copy)]
pub(super) enum Probe {
    Lookup,
    Current,
    Delivery,
}

pub(super) async fn wire(db: &Database, probe: Probe, before: bool) -> anyhow::Result<()> {
    let needle: &'static [u8] = match probe {
        Probe::Lookup => b"AS has_intent",
        Probe::Current => b"FROM playback_vod_outputs WHERE reservation_id=$1 AND id=$2 FOR UPDATE",
        Probe::Delivery => b"FROM media_files WHERE id = $1 AND media_item_id = $2 AND is_healthy",
    };
    let proxy = Proxy::start(&db.url, needle, before, false).await?;
    proxy.resume();
    let pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(4)
        .acquire_timeout(Duration::from_secs(3))
        .connect(&proxy.url)
        .await?;
    let mut f = Fixture::with_owner_pool(db, Some(pool.clone())).await?;
    let result = async {
        let id = Uuid::now_v7();
        let path = format!("/api/v1/playback-commands/{id}");
        f.start(id, false, false).await?;
        let ready = f.ready(id).await?;
        proxy.arm();
        let response = f.response(Method::GET, &path, None, false).await?;
        proxy.resume();
        anyhow::ensure!(proxy.dropped() == 1);
        assert_unavailable(response).await?;
        unchanged(&f, &path, &ready).await?;
        f.stop(id).await?;
        Ok::<_, anyhow::Error>(())
    }
    .await;
    proxy.resume();
    let cleanup = f.close().await;
    pool.close().await;
    let closed = proxy.finish().await;
    result?;
    cleanup?;
    closed
}
