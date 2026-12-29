// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::*;
use maxminddb::MaxMindDbError;
use std::fs;
use uuid::Uuid;

const CITY: &[u8] = include_bytes!("../../../tests/fixtures/geoip/GeoLite2-City-Test.mmdb");
const BOXFORD: &str = "2.125.160.216";

struct Fixture(PathBuf);

impl Fixture {
    fn new() -> Self {
        let dir = std::env::temp_dir().join(format!("duskcue-geoip-{}", Uuid::now_v7()));
        fs::create_dir(&dir).unwrap();
        fs::create_dir(dir.join(GEOIP_SUBDIR)).unwrap();
        fs::write(dir.join(GEOIP_SUBDIR).join(GEOIP_DB_FILENAME), CITY).unwrap();
        Self(dir)
    }

    fn service(&self) -> Arc<GeoIpService> {
        Arc::new(GeoIpService::new(&self.0))
    }

    fn assert_clean(&self) {
        let files = fs::read_dir(self.0.join(GEOIP_SUBDIR))
            .unwrap()
            .map(|entry| entry.unwrap().file_name())
            .collect::<Vec<_>>();
        assert_eq!(files, [GEOIP_DB_FILENAME]);
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap();
    }
}

fn replace(bytes: &mut [u8], from: &[u8], to: &[u8]) {
    let index = bytes
        .windows(from.len())
        .position(|value| value == from)
        .unwrap();
    bytes[index..index + from.len()].copy_from_slice(to);
}

fn assert_boxford(service: &GeoIpService) {
    let city = service.lookup(BOXFORD.parse().unwrap()).unwrap();
    assert_eq!(city.city.as_deref(), Some("Boxford"));
    assert_eq!(city.country_iso.as_deref(), Some("GB"));
    assert_eq!(city.region_code.as_deref(), Some("ENG"));
    assert_eq!(city.accuracy_radius_km, Some(100));
    assert_eq!(city.latitude, Some(51.75));
    assert_eq!(city.longitude, Some(-1.25));
}

#[test]
fn city_lookup_preserves_ipv4_ipv6_and_absence() {
    let fixture = Fixture::new();
    let service = fixture.service();
    assert_boxford(&service);
    let city = service.lookup("2001:480::1".parse().unwrap()).unwrap();
    assert_eq!(city.city.as_deref(), Some("San Diego"));
    assert_eq!(city.country_iso.as_deref(), Some("US"));
    assert_eq!(city.region_code.as_deref(), Some("CA"));
    assert_eq!(city.time_zone.as_deref(), Some("America/Los_Angeles"));
    assert_eq!(city.latitude, Some(32.7203));
    assert_eq!(city.longitude, Some(-117.1552));
    assert!(service.lookup("127.0.0.1".parse().unwrap()).is_none());
}

#[test]
fn publication_keeps_in_flight_readers_and_survives_restart() {
    let fixture = Fixture::new();
    let service = fixture.service();
    let old = service.reader.load_full();
    let mut new = CITY.to_vec();
    replace(&mut new, b"Boxford", b"Bedford");
    let prepared = service
        .begin_update()
        .unwrap()
        .prepare(new.clone())
        .unwrap();
    assert_boxford(&service);
    assert!(matches!(service.reload(), Err(GeoIpError::Busy)));
    assert!(matches!(service.begin_update(), Err(GeoIpError::Busy)));
    prepared.publish().unwrap();
    assert_eq!(fs::read(service.db_path()).unwrap(), new);
    let ip = BOXFORD.parse().unwrap();
    let prior = old.as_ref().as_ref().unwrap().lookup(ip).unwrap();
    assert_eq!(
        prior
            .decode::<geoip2::City>()
            .unwrap()
            .unwrap()
            .city
            .names
            .english,
        Some("Boxford")
    );
    for current in [service, fixture.service()] {
        assert_eq!(current.lookup(ip).unwrap().city.as_deref(), Some("Bedford"));
    }
    fixture.assert_clean();
}

fn corrupt_separator() -> Vec<u8> {
    let mut bytes = CITY.to_vec();
    let reader = Reader::from_source(CITY).unwrap();
    let metadata = reader.metadata();
    let separator = metadata.node_count as usize * metadata.record_size as usize / 4;
    bytes[separator] = 1;
    assert!(Reader::from_source(&bytes).is_ok());
    bytes
}

#[test]
fn invalid_candidates_preserve_disk_and_active_reader() {
    let fixture = Fixture::new();
    let service = fixture.service();
    let mut wrong = CITY.to_vec();
    replace(&mut wrong, b"GeoLite2-City", b"GeoLite2-Test");
    for invalid in [
        vec![],
        b"invalid".to_vec(),
        CITY[..100].to_vec(),
        wrong,
        corrupt_separator(),
    ] {
        assert!(service.begin_update().unwrap().prepare(invalid).is_err());
        assert_eq!(fs::read(service.db_path()).unwrap(), CITY);
        assert_boxford(&service);
        fixture.assert_clean();
    }
}

#[test]
fn abandoned_work_and_failed_rename_leave_previous_generation_intact() {
    let fixture = Fixture::new();
    let service = fixture.service();
    let staged = || {
        service
            .begin_update()
            .unwrap()
            .prepare(CITY.to_vec())
            .unwrap()
    };
    drop(staged());
    fixture.assert_clean();
    let prepared = staged();
    let temp = fs::read_dir(service.db_path().parent().unwrap())
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .find(|file| file.extension().is_some_and(|ext| ext == "tmp"))
        .unwrap();
    fs::remove_file(temp).unwrap();
    assert!(prepared.publish().is_err());
    assert_eq!(fs::read(service.db_path()).unwrap(), CITY);
    assert_boxford(&service);
    fixture.assert_clean();
    service.reload().unwrap();
}

#[test]
fn invalid_manual_reload_retains_memory_and_invalid_startup_is_disabled() {
    let fixture = Fixture::new();
    let service = fixture.service();
    fs::write(service.db_path(), corrupt_separator()).unwrap();
    assert!(service.reload().is_err());
    assert_boxford(&service);
    assert!(!fixture.service().is_available());
    let oversized = fs::File::create(service.db_path()).unwrap();
    oversized.set_len(MAX_DATABASE_BYTES + 1).unwrap();
    drop(oversized);
    assert!(matches!(service.reload(), Err(GeoIpError::InvalidDatabase)));
    assert_boxford(&service);
}

fn city_with_name(size: u32) -> Vec<u8> {
    let marker = b"\xab\xcd\xefMaxMind.com";
    let start = CITY
        .windows(marker.len())
        .rposition(|s| s == marker)
        .unwrap();
    let mut metadata = CITY[start..].to_vec();
    replace(
        &mut metadata,
        b"node_count\xc2\x03\x60",
        b"node_count\xc2\x00\x01",
    );
    let mut bytes = vec![0, 0, 17, 0, 0, 0, 17];
    bytes.extend([0; 16]);
    bytes.extend(b"\xe1\x44city\xe1\x45names\xe1\x42en\x5f");
    bytes.extend_from_slice(&(size - 65_821).to_be_bytes()[1..]);
    bytes.resize(bytes.len() + size as usize, b'a');
    bytes.extend(metadata);
    bytes
}

#[test]
fn city_decoder_observes_string_budget_after_structural_verification() {
    let fixture = Fixture::new();
    let service = fixture.service();
    let ip = BOXFORD.parse().unwrap();
    let limit = 2 * 1024 * 1024;
    let within = Reader::from_source(city_with_name(limit)).unwrap();
    within.verify().unwrap();
    let city = within
        .lookup(ip)
        .unwrap()
        .decode::<geoip2::City>()
        .unwrap()
        .unwrap();
    assert_eq!(city.city.names.english.unwrap().len(), limit as usize);
    let over = city_with_name(limit + 1);
    let reader = Reader::from_source(&over).unwrap();
    reader.verify().unwrap();
    assert!(matches!(
        reader.lookup(ip).unwrap().decode::<geoip2::City>(),
        Err(MaxMindDbError::ResourceLimit { .. })
    ));
    fs::write(service.db_path(), &over).unwrap();
    service.reload().unwrap();
    assert!(service.lookup(ip).is_none());
}
