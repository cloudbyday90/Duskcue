// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

mod authority;
mod database;
#[cfg(test)]
pub(crate) use database::qualification as lease_qualification;
mod error;
mod ledger;
pub(crate) mod observation;
pub mod operator;
mod owner;
mod policy;
mod retention;
mod types;
pub(crate) mod vod;

pub use error::AdmissionError;
pub use owner::AdmissionOwner;
pub use retention::MaintenanceReceipt;
pub use types::{Receipt, Request, ReservationState, Subject};
