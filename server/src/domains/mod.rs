// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

pub mod analytics;
pub mod auth;
pub mod backup;
pub mod collections;
pub mod downloads;
pub mod household_security;
pub mod libraries;
pub mod live_tv;
pub mod media;
pub mod migration;
pub mod notifications;
pub mod overlays;
pub mod playback;
pub mod posters;
pub mod profiles;
pub mod quality;
pub mod search;
pub mod segments;
pub mod storyboards;
pub mod subtitles;
pub mod system;
pub mod trakt;
pub mod tv;
pub mod users;

#[cfg(test)]
mod temporal_tests;
