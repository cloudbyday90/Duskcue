// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{database::Database, support};
use reqwest::{Method, StatusCode};
use serde_json::{Value, json};
use std::time::Duration;
use uuid::Uuid;

pub(super) async fn assert_unavailable(response: reqwest::Response) -> anyhow::Result<()> {
    anyhow::ensure!(response.status() == StatusCode::SERVICE_UNAVAILABLE);
    anyhow::ensure!(response.headers()["retry-after"] == "5");
    anyhow::ensure!(
        response.headers()["cache-control"]
            .to_str()?
            .contains("no-store")
    );
    let body: Value = response.json().await?;
    anyhow::ensure!(body["code"] == "VOD_COMMAND_006" && body["status"] == 503);
    Ok(())
}

pub(super) async fn profile_switch(db: &Database) -> anyhow::Result<()> {
    support::run(db, async |f| verify(db, f).await).await
}

async fn verify(db: &Database, f: &support::Fixture) -> anyhow::Result<()> {
    let id = Uuid::now_v7();
    f.start(id, false, false).await?;
    f.ready(id).await?;
    let session = f.base.actor.session;
    let peer = Uuid::now_v7();
    sqlx::query("INSERT INTO user_profiles(id,owner_user_id,name) VALUES ($1,$2,'Peer')")
        .bind(peer)
        .bind(f.base.actor.user)
        .execute(&db.pool)
        .await?;
    sqlx::query("UPDATE user_sessions SET active_profile_id=$2 WHERE id=$1")
        .bind(session)
        .bind(peer)
        .execute(&db.pool)
        .await?;
    let path = format!("/api/v1/playback-commands/{id}");
    let (status, _) = f
        .json(
            Method::POST,
            &format!("{path}/withdraw"),
            Some(json!({"protocol": "duskcue-vod-command/2"})),
        )
        .await?;
    anyhow::ensure!(status == 202);
    tokio::time::timeout(Duration::from_secs(10), async {
        loop {
            let released: bool = sqlx::query_scalar(
                "SELECT i.settled_at IS NOT NULL AND r.state='released'
                 FROM playback_start_intents i JOIN playback_reservations r USING(id) WHERE i.id=$1",
            )
            .bind(id)
            .fetch_one(&db.pool)
            .await?;
            if released {
                return Ok::<_, anyhow::Error>(());
            }
            tokio::time::sleep(Duration::from_millis(25)).await;
        }
    })
    .await??;
    let route = format!("{path}/settlement");
    let read = || {
        f.client
            .get(format!("{}{route}", f.url))
            .header("cookie", format!("session={}", f.token))
            .send()
    };
    anyhow::ensure!(read().await?.status() == 200);
    let (status, body) = f.json(Method::GET, &route, None).await?;
    anyhow::ensure!(status == 200 && body["status"] == "settled");
    let mut held = db.pool.begin().await?;
    sqlx::query_scalar::<_, Uuid>("SELECT id FROM playback_start_intents WHERE id=$1 FOR UPDATE")
        .bind(id)
        .fetch_one(&mut *held)
        .await?;
    let response = read().await?;
    held.rollback().await?;
    let status = response.status();
    let body: Value = response.json().await?;
    anyhow::ensure!(
        status == 200 && body["status"] == "settled" && body["parent_released"] == true,
        "committed settlement behind receipt lock: {status}, code {}",
        body["code"]
    );
    let mut held = db.pool.begin().await?;
    sqlx::query_scalar::<_, Uuid>("SELECT id FROM user_sessions WHERE id=$1 FOR UPDATE")
        .bind(session)
        .fetch_one(&mut *held)
        .await?;
    let response = read().await?;
    held.rollback().await?;
    assert_unavailable(response).await?;
    anyhow::ensure!(read().await?.status() == 200);
    let uncommitted = Uuid::now_v7();
    let mut pending = db.pool.begin().await?;
    sqlx::query("INSERT INTO playback_start_intents
            (id,household_id,session_id,credential_version,transport,instance_id,admission_fenced,preparation_complete)
            VALUES ($1,$2,$3,1,0,$4,true,true)")
            .bind(uncommitted).bind(f.base.actor.user).bind(session).bind(f.owner.instance())
            .execute(&mut *pending).await?;
    let (status, body) = f
        .json(
            Method::GET,
            &format!("/api/v1/playback-commands/{uncommitted}/settlement"),
            None,
        )
        .await?;
    pending.rollback().await?;
    anyhow::ensure!(
        status == 200 && body["status"] == "pending" && body["admission_fenced"] == false
    );
    let invalid = "/api/v1/playback-commands/invalid/settlement";
    anyhow::ensure!(
        f.response(Method::GET, invalid, None, false)
            .await?
            .status()
            == 400
    );
    rotate_during_read(db, f, &route).await?;
    anyhow::ensure!(read().await?.status() == 401);
    anyhow::ensure!(
        f.response(Method::GET, invalid, None, false)
            .await?
            .status()
            == 401
    );
    sqlx::query("UPDATE user_sessions SET token_hash=$2,expires_at=clock_timestamp() WHERE id=$1")
        .bind(session)
        .bind(super::actors::hash(&f.token))
        .execute(&db.pool)
        .await?;
    anyhow::ensure!(read().await?.status() == 401);
    Ok(())
}

async fn rotate_during_read(
    db: &Database,
    f: &support::Fixture,
    route: &str,
) -> anyhow::Result<()> {
    let session = f.base.actor.session;
    let mut rotation = db.pool.begin().await?;
    let pid: i32 = sqlx::query_scalar(
        "UPDATE user_sessions SET token_hash=repeat('a',64) WHERE id=$1 RETURNING pg_backend_pid()",
    )
    .bind(session)
    .fetch_one(&mut *rotation)
    .await?;
    let observer = db.pool.acquire().await?;
    let request = f.response(Method::GET, route, None, false);
    let (response, rotated) = tokio::join!(request, async {
        let mut observer = observer;
        tokio::time::timeout(Duration::from_secs(2), async {
            loop {
                let blocked: bool = sqlx::query_scalar(
                    "SELECT EXISTS(SELECT 1 FROM pg_stat_activity
                     WHERE datname=current_database() AND $1=ANY(pg_blocking_pids(pid))
                     AND starts_with(query,'SELECT s.credential_version='))",
                )
                .bind(pid)
                .fetch_one(&mut *observer)
                .await?;
                if blocked {
                    return Ok::<_, anyhow::Error>(());
                }
                tokio::time::sleep(Duration::from_millis(5)).await;
            }
        })
        .await??;
        rotation.commit().await?;
        Ok::<_, anyhow::Error>(())
    });
    rotated?;
    anyhow::ensure!(
        response?.status() == 403,
        "session changed during settlement read"
    );
    Ok(())
}
