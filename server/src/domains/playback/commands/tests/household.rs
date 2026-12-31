// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{
    database::Database,
    settlement_reads::assert_unavailable,
    stop::{released, waiter},
    support,
};
use reqwest::Method;
use std::time::Duration;
use uuid::Uuid;

pub(super) async fn parked(db: &Database, id: Uuid) -> anyhow::Result<()> {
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
        }).await?
}

pub(super) async fn history(db: &Database) -> anyhow::Result<()> {
    support::run(db, async |f| {
        let id = Uuid::now_v7();
        f.start(id, false, false).await?;
        f.ready(id).await?;
        let session: Uuid = sqlx::query_scalar(
            "UPDATE play_sessions SET metadata=metadata||'{\"cancelled_before_start\":true}'::jsonb RETURNING id"
        ).fetch_one(&db.pool).await?;
        f.owner.stop(id)?;
        parked(db,id).await?;
        let (stopped, events): (bool, i64) = sqlx::query_as(
            "SELECT stopped_at IS NOT NULL,(SELECT count(*) FROM play_events WHERE event_type='stop')
             FROM play_sessions WHERE id=$1"
        ).bind(session).fetch_one(&db.pool).await?;
        anyhow::ensure!(!stopped && events == 0);

        let mut observer = db.pool.acquire().await?;
        let mut block = db.pool.begin().await?;
        let pid = sqlx::query_scalar(
            "UPDATE play_sessions SET metadata=metadata-'cancelled_before_start' WHERE id=$1 RETURNING pg_backend_pid()"
        ).bind(session).fetch_one(&mut *block).await?;
        let (stop, waited) = tokio::join!(f.stop(id), async {
            let blocked = waiter(&mut observer, pid, "SELECT profile_id, playback_mode, media_item_id").await?;
            let labeled: bool = sqlx::query_scalar(
                "SELECT application_name='vod.history' FROM pg_stat_activity WHERE pid=$1"
            ).bind(blocked).fetch_one(&mut *observer).await?;
            block.commit().await?;
            drop(observer);
            anyhow::ensure!(labeled);
            Ok::<_,anyhow::Error>(())
        });
        waited?;
        stop?;
        released(f,id).await?;
        let count: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM play_events WHERE play_session_id=$1 AND event_type='stop'"
        ).bind(session).fetch_one(&db.pool).await?;
        anyhow::ensure!(count==1);

        let next=Uuid::now_v7();
        f.start(next,false,false).await?;
        f.ready(next).await?;
        let removed=sqlx::query(
            "DELETE FROM play_sessions h USING playback_vod_commands c
             WHERE c.reservation_id=$1 AND h.id=c.history_id AND h.started_at=c.history_started_at"
        ).bind(next).execute(&db.pool).await?;
        anyhow::ensure!(removed.rows_affected()==1);
        f.stop(next).await?;
        let (done,total): (bool,i64) = sqlx::query_as(
            "SELECT resources_completed,(SELECT count(*) FROM play_events WHERE event_type='stop')
             FROM playback_vod_commands WHERE reservation_id=$1"
        ).bind(next).fetch_one(&db.pool).await?;
        anyhow::ensure!(done && total==1);
        Ok(())
    }).await
}

async fn library_scope(db: &Database, f: &support::Fixture) -> anyhow::Result<()> {
    use crate::domains::profiles::service::{is_media_allowed, load_profile_scope_on_connection};

    let actor = f.base.actor;
    let mut tx = db.pool.begin().await?;
    let library: Uuid = sqlx::query_scalar("SELECT library_id FROM media_items WHERE id=$1")
        .bind(f.item)
        .fetch_one(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO profile_library_access(profile_id,library_id) VALUES ($1,$2)")
        .bind(actor.profile)
        .bind(library)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO user_library_access(user_id,library_id) VALUES ($1,$2)")
        .bind(actor.user)
        .bind(library)
        .execute(&mut *tx)
        .await?;
    for all in [false, true] {
        let scope =
            load_profile_scope_on_connection(&mut tx, actor.user, actor.profile, all).await?;
        anyhow::ensure!(scope.library_ids == [library]);
        anyhow::ensure!(scope.user_library_ids.is_empty() == all);
        anyhow::ensure!(is_media_allowed(&scope, library, None));
        anyhow::ensure!(is_media_allowed(&scope, Uuid::now_v7(), None) == all);
    }
    sqlx::query("DELETE FROM user_library_access WHERE user_id=$1")
        .bind(actor.user)
        .execute(&mut *tx)
        .await?;
    let scope = load_profile_scope_on_connection(&mut tx, actor.user, actor.profile, false).await?;
    anyhow::ensure!(!is_media_allowed(&scope, library, None));
    tx.rollback().await?;
    Ok(())
}

pub(super) async fn monitor(db: &Database) -> anyhow::Result<()> {
    support::run(db, async |f| {
        library_scope(db, f).await?;
        sqlx::query("UPDATE users SET streaming_policy_id=NULL WHERE id=$1")
            .bind(f.base.actor.user)
            .execute(&db.pool)
            .await?;
        let id = Uuid::now_v7();
        let path = format!(
            "/api/v1/playback-commands/{id}/operations/{}",
            Uuid::now_v7()
        );
        let mut lock = db.pool.begin().await?;
        sqlx::query("SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE")
            .bind(f.base.actor.user)
            .execute(&mut *lock)
            .await?;
        let refused = f.response(Method::GET, &path, None, false).await?;
        lock.rollback().await?;
        assert_unavailable(refused).await?;

        f.start(id, false, false).await?;
        f.ready(id).await?;
        let before: chrono::DateTime<chrono::Utc> = sqlx::query_scalar(
            "SELECT deadline FROM playback_reservations WHERE id=$1 AND state='held'",
        )
        .bind(id)
        .fetch_one(&db.pool)
        .await?;
        let (code, value) = f.json(Method::GET, &path, None).await?;
        anyhow::ensure!(code == 200 && value["status"] == "unknown" && value["result"].is_null());
        let stale = f
            .client
            .get(format!("{}{path}", f.url))
            .header("cookie", format!("session={}", f.token))
            .header("x-session-context", format!("sc1.{}", "A".repeat(43)))
            .send()
            .await?;
        anyhow::ensure!(stale.status() == 409);
        let unchanged: bool = sqlx::query_scalar(
            "SELECT deadline=$2 AND state='held' FROM playback_reservations WHERE id=$1",
        )
        .bind(id)
        .bind(before)
        .fetch_one(&db.pool)
        .await?;
        anyhow::ensure!(unchanged);
        let config = format!("/api/v1/playback-commands/{id}/configuration");
        anyhow::ensure!(f.json(Method::GET, &config, None).await?.0 == 200);
        let viewer = f
            .base
            .state
            .vod_commands
            .get(id)
            .ok_or_else(|| anyhow::anyhow!("missing local viewer"))?;
        let mut block = db.pool.begin().await?;
        let holder =
            sqlx::query_scalar("SELECT pg_backend_pid() FROM media_files WHERE id=$1 FOR UPDATE")
                .bind(f.file)
                .fetch_one(&mut *block)
                .await?;
        let mut observer = db.pool.acquire().await?;
        let pid = waiter(
            &mut observer,
            holder,
            "SELECT id FROM media_files WHERE id=$1 AND media_item_id=$2 FOR SHARE",
        )
        .await?;
        let labeled: bool = sqlx::query_scalar(
            "SELECT application_name='vod.monitor' FROM pg_stat_activity WHERE pid=$1",
        )
        .bind(pid)
        .fetch_one(&mut *observer)
        .await?;
        drop(observer);
        anyhow::ensure!(labeled);
        tokio::time::timeout(Duration::from_secs(4), async {
            while viewer.group.active() {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        })
        .await?;
        block.rollback().await?;
        released(f, id).await?;
        let remaining_ms: i64 = sqlx::query_scalar(
            "SELECT (extract(epoch FROM (deadline - released_at))*1000)::bigint
             FROM playback_reservations WHERE id=$1 AND state='released' AND deadline=$2",
        )
        .bind(id)
        .bind(before)
        .fetch_one(&db.pool)
        .await?;
        anyhow::ensure!(remaining_ms > 0);
        let (status, problem) = f.json(Method::GET, &config, None).await?;
        anyhow::ensure!(status == 403 && problem["code"] == "VOD_COMMAND_003");
        tracing::debug!(target: "duskcue::retirement", remaining_ms, "released before deadline, configuration refused");
        let (code, value) = f.json(Method::GET, &path, None).await?;
        anyhow::ensure!(code == 200 && value["status"] == "unknown" && value["result"].is_null());
        Ok(())
    })
    .await
}
