// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{Scheduler, TaskRunOutcome};
use sqlx::postgres::PgPoolOptions;
use std::{
    future::poll_fn,
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
    time::Duration,
};
use tokio::sync::{Notify, Semaphore};
use tokio_util::sync::CancellationToken;
use uuid::Uuid;

struct DropCounter(Arc<AtomicUsize>);

impl Drop for DropCounter {
    fn drop(&mut self) {
        self.0.fetch_add(1, Ordering::SeqCst);
    }
}

#[tokio::test]
async fn cancellation_after_pending_timer_releases_handler_once() {
    let pool = PgPoolOptions::new()
        .connect_lazy("postgres://localhost/duskcue")
        .unwrap();
    let permit = Arc::new(Semaphore::new(1));
    let pending = Arc::new(Notify::new());
    let drops = Arc::new(AtomicUsize::new(0));
    let scheduler = Scheduler::new(pool.clone()).register_fallible_executor("timer", {
        let permit = permit.clone();
        let pending = pending.clone();
        let drops = drops.clone();
        move |_, _, _| {
            let permit = permit.clone();
            let pending = pending.clone();
            let drops = drops.clone();
            async move {
                let _permit = permit.try_acquire().unwrap();
                let _counter = DropCounter(drops);
                let mut timer = std::pin::pin!(tokio::time::sleep(Duration::from_secs(60)));
                poll_fn(|cx| {
                    let state = timer.as_mut().poll(cx);
                    if state.is_pending() {
                        pending.notify_one();
                    }
                    state
                })
                .await;
                Ok::<_, &'static str>(())
            }
        }
    });
    let cancel = CancellationToken::new();
    let task = scheduler.executors[0].1(
        pool,
        Uuid::nil(),
        serde_json::json!({}),
        Duration::from_secs(120),
        cancel.clone(),
    );
    tokio::time::timeout(Duration::from_secs(2), async {
        pending.notified().await;
        assert!(permit.try_acquire().is_err());
        assert_eq!(drops.load(Ordering::SeqCst), 0);
        cancel.cancel();
        assert!(matches!(task.await.unwrap(), TaskRunOutcome::Cancelled));
    })
    .await
    .unwrap();
    assert_eq!(drops.load(Ordering::SeqCst), 1);
    assert!(permit.try_acquire().is_ok());
}
