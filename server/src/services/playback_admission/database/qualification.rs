// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{AdmissionError, transaction};
use crate::services::playback_admission::observation::Retirement;
use anyhow::{Result, ensure};
use sqlx::PgPool;
use tokio::sync::oneshot;

async fn settings(pool: &PgPool) -> Result<(i32, String, String, String, String)> {
    Ok(sqlx::query_as(
        "SELECT pg_backend_pid(),current_setting('lock_timeout'),current_setting('statement_timeout'),
                current_setting('transaction_timeout'),current_setting('application_name')",
    )
    .fetch_one(pool)
    .await?)
}

pub(crate) async fn verify(pool: &PgPool) -> Result<()> {
    let mut held = Vec::new();
    for _ in 1..pool.options().get_max_connections() {
        held.push(pool.acquire().await?);
    }
    let original = settings(pool).await?;
    for _ in 0..2 {
        let (pid, bounded): (i32, bool) = Retirement::MonitorCheck
            .observe(transaction(pool, async |conn| {
                Ok(sqlx::query_as(
                    "SELECT pg_backend_pid(),
                     current_setting('lock_timeout')::interval = interval '500 milliseconds'
                     AND current_setting('statement_timeout')::interval = interval '1500 milliseconds'
                     AND current_setting('transaction_timeout')::interval = interval '3 seconds'
                     AND current_setting('application_name')='vod.monitor'
                     AND current_setting('transaction_isolation')='read committed'",
                )
                .fetch_one(conn)
                .await?)
            }))
            .await?;
        ensure!(bounded && pid == original.0);
        ensure!(settings(pool).await? == original);
    }

    let refused = transaction(pool, async |conn| {
        sqlx::query("SELECT 1").execute(conn).await?;
        Err::<(), _>(AdmissionError::Policy)
    })
    .await;
    ensure!(matches!(refused, Err(AdmissionError::Policy)));
    let replacement = settings(pool).await?;
    ensure!(replacement.0 != original.0);

    let (started, observed) = oneshot::channel();
    let interrupted = transaction(pool, async move |conn| {
        let pid: i32 = sqlx::query_scalar("SELECT pg_backend_pid()")
            .fetch_one(conn)
            .await?;
        started.send(pid).map_err(|_| AdmissionError::Closed)?;
        std::future::pending::<Result<(), AdmissionError>>().await
    });
    tokio::select! {
        _ = interrupted => anyhow::bail!("interruption probe ended before cancellation"),
        pid = observed => ensure!(pid? == replacement.0),
    }
    let after_cancel = settings(pool).await?;
    ensure!(after_cancel.0 != replacement.0);

    let last = pool.acquire().await?;
    let exhausted = Retirement::Use
        .observe(transaction(pool, async |_| Ok(())))
        .await;
    ensure!(matches!(exhausted, Err(AdmissionError::Storage)));
    drop(last);
    ensure!(settings(pool).await? == after_cancel);
    Ok(())
}
