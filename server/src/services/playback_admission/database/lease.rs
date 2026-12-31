// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::AdmissionError;
use sqlx::{PgConnection, Postgres, pool::PoolConnection};
use tokio::time::{Instant, timeout_at};

pub(super) struct Lease(Option<PoolConnection<Postgres>>);

impl Lease {
    pub(super) fn new(connection: PoolConnection<Postgres>) -> Self {
        Self(Some(connection))
    }

    pub(super) fn connection(&mut self) -> Result<&mut PgConnection, AdmissionError> {
        self.0.as_deref_mut().ok_or(AdmissionError::Storage)
    }

    pub(super) fn committed(mut self) {
        drop(self.0.take());
    }

    pub(super) async fn discard(mut self, end: Instant) {
        if let Some(connection) = self.0.take() {
            let _ = timeout_at(end, connection.close()).await;
        }
    }
}

impl Drop for Lease {
    fn drop(&mut self) {
        if let Some(connection) = self.0.as_mut() {
            connection.close_on_drop();
        }
    }
}
