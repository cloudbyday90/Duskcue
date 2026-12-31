// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{
    database::Database,
    settlement_reads::assert_unavailable,
    support::{self, Fixture},
};
use reqwest::Method;
use serde_json::{Value, json};
use sqlx::PgConnection;
use std::time::Duration;
use uuid::Uuid;

pub(super) async fn waiter(
    conn: &mut PgConnection,
    blocker: i32,
    prefix: &str,
) -> anyhow::Result<i32> {
    tokio::time::timeout(Duration::from_secs(3), async {
        loop {
            let pid: Option<i32> = sqlx::query_scalar(
                "SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND state='active'
                 AND starts_with(query,$2) AND $1=ANY(pg_blocking_pids(pid))"
            ).bind(blocker).bind(prefix).fetch_optional(&mut *conn).await?;
            if let Some(pid) = pid {
                tracing::debug!(target: "duskcue::retirement", blocker_pid = blocker, backend_pid = pid, "observed PostgreSQL block");
                return Ok(pid);
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
    }).await?
}

pub(super) async fn contention(db: &Database) -> anyhow::Result<()> {
    support::run(db, async |f| {
        let id = Uuid::now_v7();
        let base = format!("/api/v1/playback-commands/{id}");
        let path = format!("{base}/stop");
        let mut lock = db.pool.begin().await?;
        let blocker_pid: i32 = sqlx::query_scalar("SELECT pg_backend_pid() FROM users WHERE id=$1 FOR NO KEY UPDATE")
            .bind(f.base.actor.user)
            .fetch_one(&mut *lock)
            .await?;
        let mut observer = db.pool.acquire().await?;
        let (refused, blocked) = tokio::join!(
            f.response(Method::POST, &path, Some(json!({})), false),
            waiter(
                &mut observer,
                blocker_pid,
                "SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE",
            ),
        );
        drop(observer);
        lock.rollback().await?;
        let backend_pid = blocked?;
        assert_unavailable(refused?).await?;
        tracing::debug!(target: "duskcue::retirement", blocker_pid, backend_pid, status = 503, "blocked Stop refused");
        let (status, _) = f.json(Method::POST, &path, Some(json!({}))).await?;
        anyhow::ensure!(status == 409);
        f.start(id, false, false).await?;
        f.ready(id).await?;
        let mismatch = f
            .response(Method::POST, &path, Some(json!({})), true)
            .await?;
        anyhow::ensure!(mismatch.status() == 409);
        let (status, _) = f
            .json(Method::GET, &format!("{base}/retirement"), None)
            .await?;
        anyhow::ensure!(status == 409);
        let response = behind_monitor(db, f, &path).await?;
        anyhow::ensure!(
            response.status() == 202
                && response.headers()["location"] == format!("{base}/retirement")
        );
        let receipt: Value = response.json().await?;
        anyhow::ensure!(
            receipt["status"] == "stopping"
                && receipt["ready"].is_null()
                && receipt["stream_url"].is_null()
        );
        released(f, id).await?;
        let (status, reply) = f.json(Method::POST, &path, Some(json!({}))).await?;
        anyhow::ensure!(status == 202 && reply["status"] == "released");
        rotate(db, f, &path, Some(json!({}))).await?;
        rotate(db, f, &format!("{base}/retirement"), None).await?;
        rotate(
            db,
            f,
            &format!("{base}/operations/{}/retirement", Uuid::now_v7()),
            None,
        )
        .await?;
        rotate(
            db,
            f,
            &format!("{base}/withdraw"),
            Some(json!({"protocol":"duskcue-vod-command/2"})),
        )
        .await?;
        Ok(())
    })
    .await
}

async fn behind_monitor(
    db: &Database,
    f: &Fixture,
    path: &str,
) -> anyhow::Result<reqwest::Response> {
    let mut observer = db.pool.acquire().await?;
    let mut lock = db.pool.begin().await?;
    let holder =
        sqlx::query_scalar("SELECT pg_backend_pid() FROM media_files WHERE id=$1 FOR UPDATE")
            .bind(f.file)
            .fetch_one(&mut *lock)
            .await?;
    let monitor = waiter(
        &mut observer,
        holder,
        "SELECT id FROM media_files WHERE id=$1 AND media_item_id=$2 FOR SHARE",
    )
    .await?;
    let (response, blocked) = tokio::join!(
        f.response(Method::POST, path, Some(json!({})), false),
        async {
            waiter(
                &mut observer,
                monitor,
                "SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE",
            )
            .await?;
            lock.rollback().await?;
            Ok::<_, anyhow::Error>(())
        }
    );
    blocked?;
    println!("VOD_STOP_OVERLAP media_lock monitor_check household_wait confirmed");
    response
}

async fn rotate(db: &Database, f: &Fixture, path: &str, body: Option<Value>) -> anyhow::Result<()> {
    let mut observer = db.pool.acquire().await?;
    let mut lock = db.pool.begin().await?;
    let holder = sqlx::query_scalar(
        "UPDATE user_sessions SET token_hash=repeat('a',64) WHERE id=$1 RETURNING pg_backend_pid()",
    )
    .bind(f.base.actor.session)
    .fetch_one(&mut *lock)
    .await?;
    let method = if body.is_some() {
        Method::POST
    } else {
        Method::GET
    };
    let (response, rotated) = tokio::join!(
        f.response(method.clone(), path, body.clone(), false),
        async {
            waiter(&mut observer, holder, "SELECT s.credential_version=").await?;
            lock.commit().await?;
            Ok::<_, anyhow::Error>(())
        }
    );
    rotated?;
    let status = response?.status();
    anyhow::ensure!(
        status == 403,
        "cleanup after same-revision credential rotation: {status}"
    );
    anyhow::ensure!(f.response(method, path, body, false).await?.status() == 401);
    sqlx::query("UPDATE user_sessions SET token_hash=$2 WHERE id=$1")
        .bind(f.base.actor.session)
        .bind(super::actors::hash(&f.token))
        .execute(&mut *observer)
        .await?;
    Ok(())
}

pub(super) async fn released(f: &Fixture, id: Uuid) -> anyhow::Result<()> {
    tokio::time::timeout(Duration::from_secs(10), async {
        loop {
            let released: bool = sqlx::query_scalar(
                "SELECT r.state='released' AND c.resources_completed AND h.stopped_at IS NOT NULL
                 FROM playback_reservations r JOIN playback_vod_commands c ON c.reservation_id=r.id
                 JOIN play_sessions h ON h.id=c.history_id AND h.started_at=c.history_started_at WHERE r.id=$1"
            ).bind(id).fetch_one(&f.base.state.pool).await?;
            if released {
                return Ok::<_, anyhow::Error>(());
            }
            tokio::time::sleep(Duration::from_millis(25)).await;
        }
    }).await??;
    let (status, body) = f
        .json(
            Method::GET,
            &format!("/api/v1/playback-commands/{id}/retirement"),
            None,
        )
        .await?;
    anyhow::ensure!(
        status == 200
            && body["status"] == "released"
            && body["ready"].is_null()
            && body["stream_url"].is_null()
    );
    Ok(())
}
