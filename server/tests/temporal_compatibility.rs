// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

#[path = "support/household_database.rs"]
#[allow(dead_code)]
mod database;
#[path = "support/guarded_docker.rs"]
mod docker;

use anyhow::{Result, ensure};
use chrono::{DateTime, FixedOffset, NaiveDate, Utc};
use duskcue::{domains::system::service::list_scheduled_task_runs, services::scheduler::Scheduler};
use sqlx::PgPool;
use std::sync::Arc;
use uuid::Uuid;

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires the guarded local PostgreSQL 18 fixture"]
async fn temporal_compatibility() -> Result<()> {
    database::run(async |db| {
        let version: i32 = sqlx::query_scalar("SELECT current_setting('server_version_num')::int")
            .fetch_one(&db.pool)
            .await?;
        ensure!((180000..190000).contains(&version));
        offsets_and_precision(&db.pool).await?;
        task_history(db).await?;
        println!("PostgreSQL {version} temporal checks passed");
        Ok(())
    })
    .await
}

async fn offsets_and_precision(pool: &PgPool) -> Result<()> {
    let mut tx = pool.begin().await?;
    sqlx::query("SET LOCAL TIME ZONE 'America/New_York'")
        .execute(&mut *tx)
        .await?;
    for (input, expected, local) in [
        (
            "2026-03-08T01:59:59.999999999-05:00",
            "2026-03-08T06:59:59.999999Z",
            "01:59:59 -05",
        ),
        (
            "2026-03-08T03:00:00-04:00",
            "2026-03-08T07:00:00Z",
            "03:00:00 -04",
        ),
        (
            "2026-11-01T01:30:00-04:00",
            "2026-11-01T05:30:00Z",
            "01:30:00 -04",
        ),
        (
            "2026-11-01T01:30:00-05:00",
            "2026-11-01T06:30:00Z",
            "01:30:00 -05",
        ),
        (
            "2026-01-01T00:15:00.123456789+05:45",
            "2025-12-31T18:30:00.123456Z",
            "13:30:00 -05",
        ),
        (
            "1999-12-31T23:59:59.999999500Z",
            "2000-01-01T00:00:00Z",
            "19:00:00 -05",
        ),
        (
            "2000-01-01T00:00:00.000000999Z",
            "2000-01-01T00:00:00Z",
            "19:00:00 -05",
        ),
    ] {
        let (instant, display): (DateTime<Utc>, String) =
            sqlx::query_as("SELECT $1::timestamptz, to_char($1::timestamptz, 'HH24:MI:SS OF')")
                .bind(input.parse::<DateTime<FixedOffset>>()?)
                .fetch_one(&mut *tx)
                .await?;
        ensure!(
            instant == expected.parse::<DateTime<Utc>>()?,
            "binary bind of {input} returned {instant}"
        );
        ensure!(display == local, "local display of {input} was {display}");
    }
    let (gap, fold, day): (DateTime<Utc>, DateTime<Utc>, NaiveDate) = sqlx::query_as(
        "SELECT '2026-03-08 02:30'::timestamptz, '2026-11-01 01:30'::timestamptz, $1::date",
    )
    .bind("2024-02-29".parse::<NaiveDate>()?)
    .fetch_one(&mut *tx)
    .await?;
    ensure!(gap == "2026-03-08T07:30:00Z".parse::<DateTime<Utc>>()?);
    ensure!(fold == "2026-11-01T06:30:00Z".parse::<DateTime<Utc>>()?);
    ensure!(day.to_string() == "2024-02-29");
    tx.rollback().await?;
    Ok(())
}

async fn task_history(db: &database::Database) -> Result<()> {
    let task: Uuid = sqlx::query_scalar(
        "SELECT id FROM scheduled_tasks WHERE task_type = 'reindex_maintenance'",
    )
    .fetch_one(&db.pool)
    .await?;
    sqlx::query(
        "INSERT INTO scheduled_task_runs (scheduled_task_id, trigger_type, state, started_at, completed_at)
         VALUES ($1, 'scheduled', 'completed', $2, $3), ($1, 'manual', 'running', $3, NULL)"
    )
    .bind(task)
    .bind("2026-11-01T01:30:00.123400999-04:00".parse::<DateTime<Utc>>()?)
    .bind("2026-11-01T01:30:00.120-05:00".parse::<DateTime<Utc>>()?)
    .execute(&db.pool)
    .await?;
    let state = db.state();
    state.set_scheduler(Arc::new(Scheduler::new(db.pool.clone())));
    let page = list_scheduled_task_runs(&state, task, 1, 10).await?;
    ensure!(page.items.len() == 2);
    let runs = serde_json::to_value(page.items)?;
    ensure!(runs[0]["started_at"] == "2026-11-01T06:30:00.120Z");
    ensure!(runs[0].get("completed_at") == Some(&serde_json::Value::Null));
    ensure!(runs[1]["started_at"] == "2026-11-01T05:30:00.123400Z");
    ensure!(runs[1]["completed_at"] == runs[0]["started_at"]);
    Ok(())
}
