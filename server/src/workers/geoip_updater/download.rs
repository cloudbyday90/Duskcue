// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::UpdateError;
use reqwest::{Client, StatusCode, redirect::Policy};
use std::time::Duration;
use url::Url;

const DOWNLOAD: &str = "https://download.maxmind.com/app/geoip_download";
const STORAGE_HOST: &str =
    "mm-prod-geoip-databases.a2649acb697e2c09b632799562c076f2.r2.cloudflarestorage.com";
const MAX_DOWNLOAD: usize = 128 * 1024 * 1024;

fn allowed_redirect(url: &Url, hops: usize) -> bool {
    hops == 1
        && url.scheme() == "https"
        && url.host_str() == Some(STORAGE_HOST)
        && url.port_or_known_default() == Some(443)
        && url.username().is_empty()
        && url.password().is_none()
        && url.fragment().is_none()
}

fn append(body: &mut Vec<u8>, chunk: &[u8], limit: usize) -> Result<(), UpdateError> {
    let size = body
        .len()
        .checked_add(chunk.len())
        .ok_or(UpdateError::Limit)?;
    if size > limit {
        return Err(UpdateError::Limit);
    }
    if size > body.capacity() {
        let capacity = body.capacity().saturating_mul(2).max(size).min(limit);
        body.try_reserve_exact(capacity - body.len())
            .map_err(|_| UpdateError::Limit)?;
    }
    body.extend_from_slice(chunk);
    Ok(())
}

pub(super) async fn fetch(key: &str) -> Result<Vec<u8>, UpdateError> {
    let client = Client::builder()
        .timeout(Duration::from_secs(300))
        .https_only(true)
        .referer(false)
        .redirect(Policy::custom(|attempt| {
            if allowed_redirect(attempt.url(), attempt.previous().len()) {
                attempt.follow()
            } else {
                attempt.stop()
            }
        }))
        .no_gzip()
        .no_brotli()
        .no_deflate()
        .no_zstd()
        .build()
        .map_err(|_| UpdateError::Download)?;
    let mut response = client
        .get(DOWNLOAD)
        .query(&[
            ("edition_id", "GeoLite2-City"),
            ("license_key", key),
            ("suffix", "tar.gz"),
        ])
        .send()
        .await
        .map_err(|_| UpdateError::Download)?;
    if response.status() != StatusCode::OK {
        return Err(UpdateError::HttpStatus(response.status()));
    }
    if response
        .content_length()
        .is_some_and(|n| n > MAX_DOWNLOAD as u64)
    {
        return Err(UpdateError::Limit);
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| UpdateError::Download)? {
        append(&mut body, &chunk, MAX_DOWNLOAD)?;
    }
    Ok(body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn body_limit_includes_every_chunk() {
        let mut body = Vec::new();
        append(&mut body, &[1, 2], 3).unwrap();
        append(&mut body, &[3], 3).unwrap();
        assert!(matches!(
            append(&mut body, &[4], 3),
            Err(UpdateError::Limit)
        ));
        assert_eq!(body, [1, 2, 3]);
    }

    #[test]
    fn only_one_https_storage_redirect_is_allowed() {
        let destination =
            Url::parse(&format!("https://{STORAGE_HOST}/object?signature=fixture")).unwrap();
        assert!(allowed_redirect(&destination, 1));
        assert!(!allowed_redirect(&destination, 2));
        for raw in [
            format!("http://{STORAGE_HOST}/object"),
            format!("https://user@{STORAGE_HOST}/object"),
            format!("https://{STORAGE_HOST}:9443/object"),
            format!("https://{STORAGE_HOST}.invalid/object"),
            "https://127.0.0.1/".into(),
        ] {
            assert!(!allowed_redirect(&Url::parse(&raw).unwrap(), 1));
        }
    }
}
