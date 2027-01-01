// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::CredentialTransport;
use crate::domains::auth::AuthError;
use axum::http::HeaderMap;
use uuid::Uuid;

const EXPECTED: &str = "x-duskcue-session";

pub(crate) fn bound(headers: &HeaderMap) -> bool {
    headers.contains_key(EXPECTED)
}

pub(crate) fn expected(
    headers: &HeaderMap,
    transport: CredentialTransport,
) -> Result<Option<Uuid>, AuthError> {
    let mut values = headers.get_all(EXPECTED).iter();
    let Some(value) = values.next() else {
        return Ok(None);
    };
    let id = Uuid::try_parse_ascii(value.as_bytes()).map_err(|_| AuthError::SessionExpired)?;
    if transport != CredentialTransport::Cookie
        || values.next().is_some()
        || value.as_bytes()
            != id
                .hyphenated()
                .encode_lower(&mut Uuid::encode_buffer())
                .as_bytes()
    {
        return Err(AuthError::SessionExpired);
    }
    Ok(Some(id))
}

pub(super) fn check(
    headers: &HeaderMap,
    transport: CredentialTransport,
    session_id: Uuid,
) -> Result<(), AuthError> {
    if expected(headers, transport)?.is_some_and(|id| id != session_id) {
        return Err(AuthError::SessionExpired);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn only_the_exact_single_cookie_session_matches() {
        let id = Uuid::now_v7();
        let mut headers = HeaderMap::new();
        for transport in [CredentialTransport::Cookie, CredentialTransport::Bearer] {
            assert!(check(&headers, transport, id).is_ok());
        }
        let value = HeaderValue::from_str(&id.to_string()).unwrap();
        headers.insert(EXPECTED, value.clone());
        assert!(check(&headers, CredentialTransport::Cookie, id).is_ok());
        assert!(check(&headers, CredentialTransport::Bearer, id).is_err());
        assert!(check(&headers, CredentialTransport::Cookie, Uuid::now_v7()).is_err());
        headers.append(EXPECTED, value);
        assert!(check(&headers, CredentialTransport::Cookie, id).is_err());
        headers.insert(EXPECTED, HeaderValue::from_static(""));
        assert!(check(&headers, CredentialTransport::Cookie, id).is_err());
    }
}
