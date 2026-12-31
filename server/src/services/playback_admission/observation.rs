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
    Setup,
    Publish,
    OperationLookup,
    OperationActive,
    OperationPrivate,
    Command,
}

pub(super) enum Transaction {
    Settlement,
    Readiness(Stage),
    Retirement(Retirement),
}

impl Transaction {
    fn label(&self) -> &'static str {
        match self {
            Self::Settlement => "vod.settlement",
            Self::Readiness(stage) => match stage {
                Stage::Command => "vod.command",
                Stage::Setup => "vod.setup",
                Stage::Publish => "vod.publish",
                Stage::OperationLookup => "vod.operation_lookup",
                Stage::OperationActive => "vod.operation_active",
                Stage::OperationPrivate => "vod.operation_private",
                Stage::Lookup => "vod.lookup",
                Stage::Current => "vod.current",
                Stage::Delivery => "vod.delivery",
                Stage::Projection => "vod.projection",
            },
            Self::Retirement(step) => match step {
                Retirement::Renewal => "vod.renewal",
                Retirement::Use => "vod.use",
                Retirement::MonitorCheck => "vod.monitor",
                Retirement::History => "vod.history",
                Retirement::Stop => "vod.stop",
                Retirement::Status | Retirement::OperationStatus => "vod.retirement",
                Retirement::Authentication => "vod.authentication",
                Retirement::MonitorMark | Retirement::ResourceMark => "vod.mark",
                Retirement::MonitorRelease
                | Retirement::ResourceRelease
                | Retirement::DrainRelease => "vod.release",
            },
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub(crate) enum Retirement {
    Authentication,
    Stop,
    Status,
    OperationStatus,
    MonitorCheck,
    Renewal,
    Use,
    MonitorMark,
    MonitorRelease,
    ResourceMark,
    ResourceRelease,
    DrainRelease,
    History,
}

impl Retirement {
    pub(super) async fn observe<T>(
        self,
        future: impl Future<Output = Result<T, AdmissionError>>,
    ) -> Result<T, AdmissionError> {
        transaction(Transaction::Retirement(self), future).await
    }
}

#[derive(Clone, Copy, Debug)]
pub(super) enum Source {
    Local,
    Gate,
    MissingViewer,
    CancelledViewer,
    ChangedViewer,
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

pub(crate) async fn observe<T>(
    initial: Stage,
    future: impl Future<Output = Result<T, AdmissionError>>,
) -> Result<T, AdmissionError> {
    if !tracing::enabled!(target: "duskcue::readiness", tracing::Level::DEBUG) {
        return future.await;
    }
    READINESS.scope(Cell::new((initial, Source::Local)), async {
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
    Transition,
    Commit,
}

struct Trace {
    label: &'static str,
    backend_pid: Option<i32>,
    lease_ms: Option<i64>,
    current: Phase,
    started: Instant,
    cleanup_started: Option<Instant>,
    household_started: Option<Instant>,
    household_acquired: Option<Instant>,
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

pub(crate) fn failure(error: &sqlx::Error) {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().cause = Some(category(error)));
}

pub(super) fn backend(pid: i32) {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().backend_pid = Some(pid));
}

pub(super) fn lease(remaining_ms: i64) {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().lease_ms = Some(remaining_ms));
}

pub(super) fn deadline() {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().cause = Some("outer_deadline"));
}

pub(super) fn cleanup() {
    let _ = TRACE.try_with(|trace| trace.borrow_mut().cleanup_started = Some(Instant::now()));
}

pub(super) fn household_started() {
    let _ = TRACE.try_with(|trace| {
        trace
            .borrow_mut()
            .household_started
            .get_or_insert_with(Instant::now);
    });
}

pub(super) fn household_acquired() {
    let _ = TRACE.try_with(|trace| {
        trace
            .borrow_mut()
            .household_acquired
            .get_or_insert_with(Instant::now);
    });
}

pub(super) fn label() -> Option<&'static str> {
    TRACE.try_with(|trace| trace.borrow().label).ok()
}

pub(super) async fn transaction<T>(
    operation: Transaction,
    future: impl Future<Output = Result<T, AdmissionError>>,
) -> Result<T, AdmissionError> {
    let enabled = match operation {
        Transaction::Settlement => {
            tracing::enabled!(target: "duskcue::settlement", tracing::Level::DEBUG)
        }
        Transaction::Retirement(_) => {
            tracing::enabled!(target: "duskcue::retirement", tracing::Level::DEBUG)
        }
        Transaction::Readiness(_) => true,
    };
    if !enabled {
        return future.await;
    }
    let trace = RefCell::new(Trace {
        label: operation.label(),
        backend_pid: None,
        lease_ms: None,
        current: Phase::Acquire,
        started: Instant::now(),
        cleanup_started: None,
        household_started: None,
        household_acquired: None,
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
                    transition_ms,
                    commit_ms,
                ] = trace.elapsed_ms;
                let cleanup_ms = trace
                    .cleanup_started
                    .map_or(0, |start| start.elapsed().as_millis() as u64);
                let backend_pid = trace.backend_pid;
                let lease_ms = trace.lease_ms;
                let cause = trace.cause.unwrap_or("none");
                let error = result.as_ref().err();
                let end = trace.cleanup_started.unwrap_or_else(Instant::now);
                let household_ms = trace.household_started.map(|start| trace.household_acquired.unwrap_or(end).duration_since(start).as_millis() as u64);
                let after_lock_ms = trace.household_acquired.map(|start| end.duration_since(start).as_millis() as u64);
                if let Transaction::Retirement(step) = operation {
                    tracing::debug!(target: "duskcue::retirement", ?step, phase = ?trace.current, cause, ?error, backend_pid, lease_ms,
                        acquire_ms, begin_ms, authentication_ms, instance_ms, authority_ms, household_ms, after_lock_ms,
                        snapshot_ms, transition_ms, commit_ms, cleanup_ms, "retirement transaction");
                } else if let Transaction::Readiness(stage) = operation {
                    tracing::debug!(target: "duskcue::readiness", ?stage, phase = ?trace.current,
                        cause, ?error, backend_pid, lease_ms, acquire_ms, begin_ms, authority_ms, household_ms, after_lock_ms, snapshot_ms,
                        commit_ms, cleanup_ms, "readiness transaction");
                } else {
                    tracing::debug!(target: "duskcue::settlement", phase = ?trace.current,
                        cause, ?error, backend_pid, lease_ms, acquire_ms, begin_ms, authentication_ms, instance_ms, authority_ms,
                        compatibility_ms, snapshot_ms, commit_ms, cleanup_ms, "settlement read");
                }
            });
            result
        })
        .await
}
