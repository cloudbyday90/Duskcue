// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{
    UpdateError,
    archive::{extract, extract_mmdb},
};
use flate2::{Compression, write::GzEncoder};
use tar::{Builder, EntryType, Header};

const NAME: &str = "GeoLite2-City_20261228/GeoLite2-City.mmdb";
const CITY: &[u8] = include_bytes!("../../../tests/fixtures/geoip/GeoLite2-City-Test.mmdb");

fn archive(entries: &[(&str, EntryType, &[u8])]) -> Vec<u8> {
    let mut tar = Builder::new(GzEncoder::new(Vec::new(), Compression::fast()));
    for &(path, kind, contents) in entries {
        let mut header = Header::new_gnu();
        assert!(path.len() < 100);
        header.as_mut_bytes()[..path.len()].copy_from_slice(path.as_bytes());
        header.set_entry_type(kind);
        header.set_size(contents.len() as u64);
        header.set_mode(0o644);
        header.set_cksum();
        tar.append(&header, contents).unwrap();
    }
    tar.into_inner().unwrap().finish().unwrap()
}

#[test]
fn regular_city_file_with_dated_directory_is_extracted() {
    let input = archive(&[
        ("GeoLite2-City_20261228/", EntryType::Directory, b""),
        (NAME, EntryType::Regular, CITY),
        (
            "GeoLite2-City_20261228/README.txt",
            EntryType::Regular,
            b"fixture",
        ),
    ]);
    assert_eq!(extract_mmdb(&input).unwrap(), CITY);
}

#[test]
fn requires_one_regular_city_member() {
    let member = (NAME, EntryType::Regular, CITY);
    let missing = archive(&[("README.txt", EntryType::Regular, b"fixture")]);
    assert!(matches!(extract_mmdb(&missing), Err(UpdateError::NoMmdb)));
    for bytes in [
        archive(&[member, member]),
        archive(&[member, ("other.mmdb", EntryType::Regular, CITY)]),
        archive(&[(NAME, EntryType::Symlink, b"")]),
        archive(&[(NAME, EntryType::Regular, b"")]),
        archive(&[("other.mmdb", EntryType::Regular, CITY)]),
    ] {
        assert!(extract_mmdb(&bytes).is_err());
    }
}

#[test]
fn invalid_paths_links_and_extended_headers_refuse_the_entire_archive() {
    let city = (NAME, EntryType::Regular, CITY);
    for member in [
        ("../notes", EntryType::Regular, b"ignored".as_slice()),
        ("/notes", EntryType::Regular, b"ignored"),
        ("notes", EntryType::Link, b""),
        ("metadata", EntryType::XHeader, b"14 path=notes\n"),
        ("metadata", EntryType::XGlobalHeader, b"14 path=notes\n"),
    ] {
        let input = archive(&[city, member]);
        assert!(matches!(extract_mmdb(&input), Err(UpdateError::Extract)));
    }
}

#[test]
fn limits_count_skipped_members_and_tar_padding() {
    let bytes = archive(&[
        ("other", EntryType::Regular, &[0; 512]),
        (NAME, EntryType::Regular, b"data"),
    ]);
    assert_eq!(extract(&bytes, 3072, 4).unwrap(), b"data");
    assert!(matches!(extract(&bytes, 3071, 4), Err(UpdateError::Limit)));
    assert!(matches!(extract(&bytes, 3072, 3), Err(UpdateError::Limit)));
    let mut many = vec![("a", EntryType::Regular, b"".as_slice()); 64];
    many.push((NAME, EntryType::Regular, CITY));
    assert!(matches!(
        extract_mmdb(&archive(&many)),
        Err(UpdateError::Limit)
    ));
}

#[test]
fn corrupt_or_trailing_data_after_city_is_rejected() {
    let good = archive(&[(NAME, EntryType::Regular, CITY)]);
    let mut bad_crc = good.clone();
    let crc = bad_crc.len() - 8;
    bad_crc[crc] ^= 1;
    for invalid in [
        b"garbage".as_slice(),
        &good[..good.len() - 1],
        &bad_crc,
        &[good.as_slice(), good.as_slice()].concat(),
        &[good.as_slice(), b"junk"].concat(),
    ] {
        assert!(extract_mmdb(invalid).is_err());
    }
}
