// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::AdmissionOwner;
use crate::services::playback_admission::{AdmissionError, database, observation};
use sqlx::PgConnection;
use std::{future::Future, pin::Pin, sync::Arc};

struct Completion {
    owner: Arc<AdmissionOwner>,
    done: bool,
}
impl Drop for Completion {
    fn drop(&mut self) {
        if !self.done {
            self.owner
                .failed
                .store(true, std::sync::atomic::Ordering::SeqCst);
        }
    }
}

pub(crate) type Work<'a, T> = Pin<Box<dyn Future<Output = Result<T, AdmissionError>> + Send + 'a>>;

enum Operation {
    Active,
    Cleanup,
    SettlementRead,
    Retirement(observation::Retirement),
}

impl AdmissionOwner {
    pub(crate) async fn active_sql<T, F>(
        self: &Arc<Self>,
        request: super::super::Request,
        action: F,
    ) -> Result<T, AdmissionError>
    where
        T: Send + 'static,
        F: for<'a> FnOnce(&'a mut PgConnection) -> Work<'a, T> + Send + 'static,
    {
        let _ = observation::source(observation::Source::Gate);
        let binding = {
            let gate = self.gate.lock().map_err(|_| AdmissionError::Closed)?;
            let Some(entry) = gate.entries.get(&request.id) else {
                let _ = observation::source(observation::Source::MissingViewer);
                return Err(AdmissionError::Retired);
            };
            if entry.request.encode()? != request.encode()? {
                let _ = observation::source(observation::Source::ChangedViewer);
                return Err(AdmissionError::Retired);
            }
            if entry.cancel.is_cancelled() {
                let _ = observation::source(observation::Source::CancelledViewer);
                return Err(AdmissionError::Retired);
            }
            entry.binding
        };
        let owner = self.clone();
        self.sql(false, move |conn| {
            Box::pin(async move {
                observation::phase(observation::Phase::Authority);
                owner.ledger.check_on(conn, request, false, binding).await?;
                observation::phase(observation::Phase::Snapshot);
                action(conn).await
            })
        })
        .await
    }
    pub(crate) async fn sql<T, F>(
        self: &Arc<Self>,
        cleanup: bool,
        action: F,
    ) -> Result<T, AdmissionError>
    where
        T: Send + 'static,
        F: for<'a> FnOnce(&'a mut PgConnection) -> Work<'a, T> + Send + 'static,
    {
        self.run_sql(
            if cleanup {
                Operation::Cleanup
            } else {
                Operation::Active
            },
            action,
            |_, _| Ok(()),
        )
        .await
    }

    pub(crate) async fn settlement_sql<T, F>(
        self: &Arc<Self>,
        action: F,
    ) -> Result<T, AdmissionError>
    where
        T: Send + 'static,
        F: for<'a> FnOnce(&'a mut PgConnection) -> Work<'a, T> + Send + 'static,
    {
        self.run_sql(Operation::SettlementRead, action, |_, _| Ok(()))
            .await
    }

    pub(crate) async fn retirement_sql<T, F>(
        self: &Arc<Self>,
        step: observation::Retirement,
        action: F,
    ) -> Result<T, AdmissionError>
    where
        T: Send + 'static,
        F: for<'a> FnOnce(&'a mut PgConnection) -> Work<'a, T> + Send + 'static,
    {
        self.run_sql(Operation::Retirement(step), action, |_, _| Ok(()))
            .await
    }

    pub(crate) async fn stop_sql<T, F>(
        self: &Arc<Self>,
        action: F,
        confirmed: impl FnOnce(&Self, &T) -> Result<(), AdmissionError> + Send + 'static,
    ) -> Result<T, AdmissionError>
    where
        T: Send + 'static,
        F: for<'a> FnOnce(&'a mut PgConnection) -> Work<'a, T> + Send + 'static,
    {
        self.run_sql(
            Operation::Retirement(observation::Retirement::Stop),
            action,
            confirmed,
        )
        .await
    }

    async fn run_sql<T, F>(
        self: &Arc<Self>,
        operation: Operation,
        action: F,
        confirmed: impl FnOnce(&Self, &T) -> Result<(), AdmissionError> + Send + 'static,
    ) -> Result<T, AdmissionError>
    where
        T: Send + 'static,
        F: for<'a> FnOnce(&'a mut PgConnection) -> Work<'a, T> + Send + 'static,
    {
        let stage = observation::source(observation::Source::Gate);
        let permit = self
            .commands
            .clone()
            .try_acquire_owned()
            .map_err(|_| AdmissionError::Capacity)?;
        let receive = {
            let gate = self.gate.lock().map_err(|_| AdmissionError::Closed)?;
            if gate.closed && matches!(operation, Operation::Active) {
                return Err(AdmissionError::Closed);
            }
            let (send, receive) = tokio::sync::oneshot::channel();
            let owner = self.clone();
            self.tracker.spawn(async move {
                let _permit = permit;
                let mut completion = Completion {
                    owner: owner.clone(),
                    done: false,
                };
                let work =
                    database::transaction(&owner.ledger.pool, async |conn| action(conn).await);
                let result = match (operation, stage) {
                    (Operation::SettlementRead, _) => {
                        observation::transaction(observation::Transaction::Settlement, work).await
                    }
                    (Operation::Active, Some(stage)) => {
                        observation::transaction(observation::Transaction::Readiness(stage), work)
                            .await
                    }
                    (Operation::Active, None)
                        if tracing::enabled!(target: "duskcue::readiness", tracing::Level::DEBUG) =>
                    {
                        observation::transaction(
                            observation::Transaction::Readiness(observation::Stage::Command),
                            work,
                        )
                        .await
                    }
                    (Operation::Retirement(step), _) => step.observe(work).await,
                    _ => work.await,
                };
                let result = result.and_then(|value| {
                    confirmed(&owner, &value)?;
                    Ok(value)
                });
                let _ = send.send(result);
                completion.done = true;
            });
            drop(gate);
            receive
        };
        let result = receive.await.unwrap_or(Err(AdmissionError::Storage));
        if stage.is_some() {
            let _ = observation::source(if result.is_err() {
                observation::Source::Transaction
            } else {
                observation::Source::Local
            });
        }
        result
    }
}
