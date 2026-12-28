// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::AdmissionError;
use std::{
    cell::{Cell, RefCell},
    future::Future,
    time::Instant,
};

#[derive(Clone, Copy, Debug)]
pub(crate) enum Stage {
    Lookup,
    Current,
    Delivery,
    Projection,
}

pub(super) enum Read {
    Settlement,
    Readiness(Stage),
}

#[derive(Clone, Copy, Debug)]
pub(super) enum Source {
    Local,
    Gate,
    Transaction,
}

tokio::task_local! {
    static READINESS: Cell<(Stage, Source)>;
}

pub(crate) fn stage(next: Stage) {
    let _ = READINESS.try_with(|state| state.set((next, Source::Local)));
}

pub(super) fn source(next: Source) -> Option<Stage> {
    READINESS
        .try_with(|state| {
            let (stage, _) = state.get();
            state.set((stage, next));
            stage
        })
        .ok()
}

pub(crate) async fn readiness<T>(
    future: impl Future<Output = Result<T, AdmissionError>>,
) -> Result<T, AdmissionError> {
    if !tracing::enabled!(target: "duskcue::readiness", tracing::Level::DEBUG) {
        return future.await;
    }
    READINESS.scope(Cell::new((Stage::Lookup, Source::Local)), async {
        let result = future.await;
        if let Err(error) = &result {
            READINESS.with(|state| {
                let (stage, source) = state.get();
                tracing::debug!(target: "duskcue::readiness", ?stage, ?source, ?error, "readiness refused");
            });
        }
        result
    }).await
}

#[derive(Clone, Copy, Debug)]
pub(crate) enum Phase {
    Acquire,
    Begin,
    Authentication,
    Instance,
    Authority,
    Compatibility,
    Snapshot,
    Commit,
}

struct Trace {
    current: Phase,
    started: Instant,
    cleanup_started: Option<Instant>,
    elapsed_ms: [u32; Phase::Commit as usize + 1],
    cause: Option<&'static str>,
}

impl Trace {
    fn record(&mut self) {
        let end = self.cleanup_started.unwrap_or_else(Instant::now);
        self.elapsed_ms[self.current as usize] = end
            .duration_since(self.started)
            .as_millis()
            .min(u32::MAX as u128) as u32;
    }
}

tokio::task_local! {
    static TRACE: RefCell<Trace>;
}

pub(crate) fn phase(next: Phase) {
    let _ = TRACE.try_with(|trace| {
        let mut trace = trace.borrow_mut();
        trace.record();
        trace.current = next;
        trace.started = Instant::now();
    });
}

fn category(error: &sqlx::Error) -> &'static str {
    match error {
        sqlx::Error::PoolTimedOut => "pool_timeout",
        sqlx::Error::PoolClosed => "pool_closed",
        sqlx::Error::Io(_) => "io",
        sqlx::Error::Protocol(_) => "protocol",
        sqlx::Error::RowNotFound => "row_missing",
        sqlx::Error::Database(error) => match error.code().as_deref() {
            Some("55P03") => "lock_unavailable",
            Some("57014") => "query_cancelled",
            Some("40P01") => "deadlock",
            Some("40001") => "serialization",
            Some("53300") => "connections_full",
            _ => "database",
        },
        _ => "driver",
    }
}

pub(super) fn failure(error: &sqlx::Error) {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().cause = Some(category(error)));
}

pub(super) fn deadline() {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().cause = Some("outer_deadline"));
}

pub(super) fn cleanup() {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().cleanup_started = Some(Instant::now()));
}

pub(super) async fn transaction<T>(
    read: Read,
    future: impl Future<Output = Result<T, AdmissionError>>,
) -> Result<T, AdmissionError> {
    if matches!(read, Read::Settlement)
        && !tracing::enabled!(target: "duskcue::settlement", tracing::Level::DEBUG)
    {
        return future.await;
    }
    let trace = RefCell::new(Trace {
        current: Phase::Acquire,
        started: Instant::now(),
        cleanup_started: None,
        elapsed_ms: [0; Phase::Commit as usize + 1],
        cause: None,
    });
    TRACE
        .scope(trace, async {
            let result = future.await;
            TRACE.with(|trace| {
                let mut trace = trace.borrow_mut();
                trace.record();
                let [
                    acquire_ms,
                    begin_ms,
                    authentication_ms,
                    instance_ms,
                    authority_ms,
                    compatibility_ms,
                    snapshot_ms,
                    commit_ms,
                ] = trace.elapsed_ms;
                let cleanup_ms = trace
                    .cleanup_started
                    .map_or(0, |start| start.elapsed().as_millis() as u64);
                let cause = trace.cause.unwrap_or("none");
                let error = result.as_ref().err();
                if let Read::Readiness(stage) = read {
                    tracing::debug!(target: "duskcue::readiness", ?stage, phase = ?trace.current,
                        cause, ?error, acquire_ms, begin_ms, authority_ms, snapshot_ms,
                        commit_ms, cleanup_ms, "readiness transaction");
                } else {
                    tracing::debug!(target: "duskcue::settlement", phase = ?trace.current,
                        cause, ?error, acquire_ms, begin_ms, authentication_ms, instance_ms, authority_ms,
                        compatibility_ms, snapshot_ms, commit_ms, cleanup_ms, "settlement read");
                }
            });
            result
        })
        .await
}
