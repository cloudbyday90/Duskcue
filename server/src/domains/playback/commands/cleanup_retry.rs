// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use arc_swap::ArcSwap;
use std::{future::Future, sync::Arc};
use tokio::sync::Notify;

pub(super) struct CleanupRetry {
    target: ArcSwap<Notify>,
}

impl CleanupRetry {
    pub(super) fn new() -> Self {
        Self {
            target: ArcSwap::from_pointee(Notify::new()),
        }
    }

    pub(super) fn target(&self) -> Arc<Notify> {
        self.target.load_full()
    }

    pub(super) fn park(&self) -> impl Future<Output = ()> + Send + 'static {
        let next = Arc::new(Notify::new());
        let wait = next.clone().notified_owned();
        self.target.store(next);
        wait
    }
}

#[cfg(test)]
mod tests {
    use super::CleanupRetry;

    #[tokio::test]
    async fn only_the_captured_failure_can_be_woken_even_before_the_first_poll() {
        let retry = CleanupRetry::new();
        let initial = retry.target();
        let first = retry.park();
        tokio::pin!(first);
        initial.notify_waiters();
        tokio::select! {
            biased;
            _ = &mut first => panic!("initial Stop reached a later failure"),
            _ = std::future::ready(()) => {}
        }
        let first_target = retry.target();
        first_target.notify_waiters();
        tokio::select! {
            biased;
            _ = &mut first => {}
            _ = std::future::ready(()) => panic!("pending retry lost"),
        }
        let second = retry.park();
        tokio::pin!(second);
        first_target.notify_waiters();
        tokio::select! {
            biased;
            _ = &mut second => panic!("stale callback reached the next failure"),
            _ = std::future::ready(()) => {}
        }
        retry.target().notify_waiters();
        tokio::select! {
            biased;
            _ = &mut second => {}
            _ = std::future::ready(()) => panic!("unpolled retry lost"),
        }
    }
}
