// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use async_executor::{Executor, Task};
use std::{
    pin::{Pin, pin},
    sync::{
        OnceLock,
        atomic::{AtomicUsize, Ordering},
    },
    task::{Context, Poll, Waker},
};

#[derive(Default)]
struct Probe {
    polls: AtomicUsize,
    drops: AtomicUsize,
    waker: OnceLock<Waker>,
}

struct Waiting<'a>(&'a Probe);

impl Future for Waiting<'_> {
    type Output = ();

    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        self.0.polls.fetch_add(1, Ordering::SeqCst);
        self.0.waker.get_or_init(|| cx.waker().clone());
        Poll::Pending
    }
}

impl Drop for Waiting<'_> {
    fn drop(&mut self) {
        self.0.drops.fetch_add(1, Ordering::SeqCst);
        if let Some(waker) = self.0.waker.get() {
            waker.wake_by_ref();
        }
    }
}

impl Probe {
    fn start<'a>(&'a self, executor: &Executor<'a>) -> Task<()> {
        let task = executor.spawn(Waiting(self));
        assert!(executor.try_tick());
        assert_eq!(self.polls.load(Ordering::SeqCst), 1);
        assert_eq!(self.drops.load(Ordering::SeqCst), 0);
        assert!(self.waker.get().is_some());
        assert!(!executor.is_empty());
        assert!(!executor.try_tick());
        task
    }

    fn assert_destroyed(&self) {
        assert_eq!(self.drops.load(Ordering::SeqCst), 1);
        assert_eq!(self.polls.load(Ordering::SeqCst), 1);
    }
}

fn cancel_pending() {
    let probe = Probe::default();
    let executor = Executor::new();
    let task = probe.start(&executor);
    let mut cx = Context::from_waker(Waker::noop());
    let mut cancel = pin!(task.cancel());
    assert!(cancel.as_mut().poll(&mut cx).is_pending());
    assert!(executor.try_tick());
    assert_eq!(cancel.as_mut().poll(&mut cx), Poll::Ready(None));
    probe.assert_destroyed();
    probe.waker.get().unwrap().wake_by_ref();
    assert!(executor.is_empty());
    assert!(!executor.try_tick());

    let mut next = executor.spawn(async { 42 });
    assert!(executor.try_tick());
    assert_eq!(Pin::new(&mut next).poll(&mut cx), Poll::Ready(42));
    assert!(executor.is_empty());
    assert!(!executor.try_tick());
    drop(executor);
    probe.assert_destroyed();
}

fn destroy_with_live_handle() {
    let probe = Probe::default();
    let executor = Executor::new();
    let task = probe.start(&executor);
    drop(executor);
    probe.assert_destroyed();
    probe.waker.get().unwrap().wake_by_ref();
    let mut handle = pin!(task.fallible());
    let mut cx = Context::from_waker(Waker::noop());
    assert_eq!(handle.as_mut().poll(&mut cx), Poll::Ready(None));
    probe.assert_destroyed();
}

pub(super) fn verify() {
    cancel_pending();
    destroy_with_live_handle();
}
