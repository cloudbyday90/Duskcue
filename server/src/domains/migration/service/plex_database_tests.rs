// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{MigrationError, extract_plex_users, open_plex_database, validate_plex_database_file};
use axum::{body::to_bytes, http::StatusCode, response::IntoResponse};
use rusqlite::{Connection, ErrorCode, config::DbConfig};
use std::{fs, path::PathBuf};
use uuid::Uuid;

struct Fixture(PathBuf);

impl Fixture {
    fn new() -> Self {
        let directory = std::env::temp_dir().join(format!("duskcue-plex-{}", Uuid::now_v7()));
        fs::create_dir(&directory).unwrap();
        Self(directory.join("com.plexapp.plugins.library.db"))
    }

    fn validate(&self) -> Result<(), MigrationError> {
        validate_plex_database_file(&self.0, self.0.metadata().unwrap().len())
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        for suffix in ["-wal", "-shm", "-journal", ""] {
            let mut path = self.0.clone().into_os_string();
            path.push(suffix);
            if let Err(error) = fs::remove_file(path) {
                assert_eq!(error.kind(), std::io::ErrorKind::NotFound);
            }
        }
        fs::remove_dir(self.0.parent().unwrap()).unwrap();
    }
}

fn populate(db: &Connection) {
    db.execute_batch(
        "CREATE TABLE accounts (id INTEGER, name TEXT);
         CREATE TABLE metadata_items (id INTEGER);
         CREATE TABLE metadata_item_settings (account_id INTEGER);
         INSERT INTO accounts VALUES (1, 'Viewer');",
    )
    .unwrap();
}

#[test]
fn plex_reader_uses_qualified_sqlite_and_refuses_writes() {
    let fixture = Fixture::new();
    populate(&Connection::open(&fixture.0).unwrap());
    let before = fs::read(&fixture.0).unwrap();
    fixture.validate().unwrap();
    let db = open_plex_database(&fixture.0).unwrap();
    let (version, source): (String, String) = db
        .query_row("SELECT sqlite_version(), sqlite_source_id()", [], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })
        .unwrap();
    assert_eq!(rusqlite::version_number(), 3_054_001);
    assert_eq!(version, "3.54.1");
    assert_eq!(
        source,
        "2026-10-16 14:45:20 555e07ef33f69a0957d24d8e555b702464a131d6f1607f4c3c1e4551e8e6ca76"
    );
    assert!(db.is_readonly("main").unwrap());
    assert!(db.db_config(DbConfig::SQLITE_DBCONFIG_DEFENSIVE).unwrap());
    assert!(
        !db.db_config(DbConfig::SQLITE_DBCONFIG_TRUSTED_SCHEMA)
            .unwrap()
    );
    assert!(
        db.pragma_query_value(None, "query_only", |row| row.get::<_, bool>(0))
            .unwrap()
    );
    let error = db.execute("DELETE FROM accounts", []).unwrap_err();
    assert_eq!(error.sqlite_error_code(), Some(ErrorCode::ReadOnly));
    drop(db);
    assert_eq!(before, fs::read(&fixture.0).unwrap());
}

#[test]
fn plex_reader_observes_committed_wal_without_dirty_reads() {
    let fixture = Fixture::new();
    let writer = Connection::open(&fixture.0).unwrap();
    let mode: String = writer
        .query_row("PRAGMA journal_mode=WAL", [], |row| row.get(0))
        .unwrap();
    assert_eq!(mode, "wal");
    writer.pragma_update(None, "wal_autocheckpoint", 0).unwrap();
    populate(&writer);
    writer
        .execute_batch("BEGIN; INSERT INTO accounts VALUES (2, 'Pending');")
        .unwrap();
    fixture.validate().unwrap();
    let users = extract_plex_users(&fixture.0).unwrap();
    assert_eq!(users.len(), 1);
    assert_eq!(users[0].source_user_name, "Viewer");
    writer.execute_batch("COMMIT").unwrap();
    assert_eq!(extract_plex_users(&fixture.0).unwrap().len(), 2);
}

#[test]
fn plex_reader_never_creates_missing_input() {
    let fixture = Fixture::new();
    assert!(matches!(
        extract_plex_users(&fixture.0),
        Err(MigrationError::InvalidPlexDatabase(_))
    ));
    assert!(!fixture.0.exists());
}

#[test]
fn plex_reader_rejects_incomplete_schema_and_invalid_account_columns() {
    let fixture = Fixture::new();
    let writer = Connection::open(&fixture.0).unwrap();
    writer
        .execute_batch(
            "CREATE TABLE accounts (id INTEGER);
        CREATE TABLE metadata_items (id INTEGER);
        CREATE VIEW metadata_item_settings AS SELECT id FROM accounts;",
        )
        .unwrap();
    assert!(matches!(
        fixture.validate(),
        Err(MigrationError::InvalidPlexDatabase(_))
    ));
    assert!(matches!(
        extract_plex_users(&fixture.0),
        Err(MigrationError::InvalidPlexDatabase(_))
    ));
}

#[tokio::test]
async fn plex_reader_rejects_truncated_database_as_migr_005() {
    let fixture = Fixture::new();
    populate(&Connection::open(&fixture.0).unwrap());
    fs::OpenOptions::new()
        .write(true)
        .open(&fixture.0)
        .unwrap()
        .set_len(100)
        .unwrap();
    let error = fixture.validate().unwrap_err();
    assert!(matches!(error, MigrationError::InvalidPlexDatabase(_)));
    let response = crate::error::AppError::from(error).into_response();
    assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
    let bytes = to_bytes(response.into_body(), 4096).await.unwrap();
    let problem: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(problem["title"], "MIGR_005");
    assert!(!problem.to_string().contains("com.plexapp"));
}
