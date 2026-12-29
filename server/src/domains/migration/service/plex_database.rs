// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{MigrationError, validate_plex_upload_size};
use rusqlite::{Connection, OpenFlags, config::DbConfig};
use std::{fs::File, io::Read, path::Path};

fn invalid(reason: &str) -> MigrationError {
    MigrationError::InvalidPlexDatabase(reason.to_owned())
}

pub fn validate_plex_database_file(
    path: &Path,
    file_size_bytes: u64,
) -> Result<(), MigrationError> {
    validate_plex_upload_size(file_size_bytes)?;
    let mut header = [0u8; 16];
    File::open(path)
        .and_then(|mut file| file.read_exact(&mut header))
        .map_err(|_| invalid("unable to read database header"))?;
    if &header != b"SQLite format 3\0" {
        return Err(invalid("file is not a SQLite 3 database"));
    }

    let conn = open_plex_database(path)?;
    for table in ["accounts", "metadata_items", "metadata_item_settings"] {
        if !sqlite_table_exists(&conn, table)? {
            return Err(invalid(&format!("required table missing: {table}")));
        }
    }
    Ok(())
}

pub(super) fn open_plex_database(path: &Path) -> Result<Connection, MigrationError> {
    let conn = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|_| invalid("unable to open database for reading"))?;
    protect_reader(&conn).map_err(|_| invalid("unable to enforce read-only database settings"))?;
    Ok(conn)
}

fn protect_reader(conn: &Connection) -> rusqlite::Result<()> {
    let trusted = conn.set_db_config(DbConfig::SQLITE_DBCONFIG_TRUSTED_SCHEMA, false)?;
    let defensive = conn.set_db_config(DbConfig::SQLITE_DBCONFIG_DEFENSIVE, true)?;
    conn.pragma_update(None, "query_only", true)?;
    let query_only: bool = conn.pragma_query_value(None, "query_only", |row| row.get(0))?;
    if trusted || !defensive || !query_only || !conn.is_readonly("main")? {
        return Err(rusqlite::Error::InvalidQuery);
    }
    Ok(())
}

pub(super) fn sqlite_table_exists(conn: &Connection, name: &str) -> Result<bool, MigrationError> {
    conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1)",
        [name],
        |row| row.get(0),
    )
    .map_err(|_| invalid("unable to read database schema"))
}
