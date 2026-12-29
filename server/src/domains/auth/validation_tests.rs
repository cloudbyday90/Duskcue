// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::types::{CreateInvitationRequest, DeviceTokenRequest};
use crate::{config::BootstrapConfig, services::encryption::EncryptionKey, state::AppState};
use axum::{
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use serde_json::{Value, json};
use tower::ServiceExt;
use uuid::Uuid;
use validator::Validate;

#[test]
fn invitation_checks_email_and_optional_display_name() {
    let invite = |value| serde_json::from_value::<CreateInvitationRequest>(value).unwrap();
    invite(json!({"email": "guest@example.org"}))
        .validate()
        .unwrap();
    invite(json!({"email": "guest@example.org", "display_name": "東京".repeat(100)}))
        .validate()
        .unwrap();
    let errors = invite(json!({"email": "invalid", "display_name": "x".repeat(201)}))
        .validate()
        .unwrap_err();
    let fields = errors.field_errors();
    assert_eq!(fields.len(), 2);
    assert_eq!(fields["email"][0].code, "email");
    assert_eq!(fields["display_name"][0].code, "length");
}

#[tokio::test]
async fn device_token_rejects_invalid_codes_without_echoing_them() -> anyhow::Result<()> {
    let pool = sqlx::PgPool::connect_lazy("postgres://127.0.0.1/duskcue")?;
    pool.close().await;
    let bootstrap = BootstrapConfig {
        database_url: None,
        bind_address: "127.0.0.1".into(),
        port: 0,
        data_dir: std::env::temp_dir(),
        cache_dir: std::env::temp_dir(),
        log_level: "error".into(),
        environment: "test".into(),
        encryption_key: None,
        geoip_license_key: None,
    };
    let recorder = metrics_exporter_prometheus::PrometheusBuilder::new().build_recorder();
    let state = AppState::new(
        pool,
        bootstrap,
        recorder.handle(),
        EncryptionKey::generate().0,
    );
    let app: axum::Router = super::router(state.clone()).with_state(state);
    let path = "/api/v1/device/token";
    for length in [1, 512] {
        DeviceTokenRequest {
            device_code: "a".repeat(length),
        }
        .validate()?;
    }
    for code in [String::new(), "s".repeat(513)] {
        let response = app
            .clone()
            .oneshot(
                Request::post(path)
                    .header("content-type", "application/json")
                    .body(Body::from(json!({"device_code":code}).to_string()))?,
            )
            .await?;
        assert_eq!(response.status(), StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(response.headers()["cache-control"], "no-store");
        assert_eq!(response.headers()["content-type"], "application/json");
        let mut body: Value = serde_json::from_slice(&to_bytes(response.into_body(), 4096).await?)?;
        let trace = body["trace_id"].take();
        assert_eq!(
            Uuid::parse_str(trace.as_str().unwrap())?.get_version_num(),
            7
        );
        assert_eq!(
            body,
            json!({
                "type": "/errors/valid_001", "title": "VALID_001", "status": 422,
                "detail": "One or more fields failed validation", "trace_id": null, "instance": path,
                "errors": [{"field":"device_code", "code":"length", "message":""}]
            })
        );
    }
    let malformed = app
        .oneshot(
            Request::post(path)
                .header("content-type", "application/json")
                .body(Body::from("{"))?,
        )
        .await?;
    assert_eq!(malformed.status(), StatusCode::BAD_REQUEST);
    assert_eq!(malformed.headers()["cache-control"], "no-store");
    Ok(())
}
