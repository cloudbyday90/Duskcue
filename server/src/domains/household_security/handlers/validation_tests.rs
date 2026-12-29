// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{PasskeyFinishRequest, body, problem_media_type};
use axum::{Json, body::to_bytes, http::StatusCode, response::IntoResponse};
use serde_json::{Value, json};
use uuid::Uuid;
use validator::Validate;

#[tokio::test]
async fn invalid_passkey_shape_preserves_the_private_error() -> anyhow::Result<()> {
    let request = |credential| PasskeyFinishRequest {
        challenge_id: Uuid::now_v7(),
        credential,
    };
    body(Ok(Json(request(json!({})))))?;
    let invalid = request(json!(["private-marker"]));
    let errors = invalid.validate().unwrap_err();
    assert_eq!(
        errors.field_errors()["credential"][0].code,
        "invalid_credential"
    );
    let Err(error) = body(Ok(Json(invalid))) else {
        panic!("expected passkey shape refusal");
    };
    let response = problem_media_type(error.into_response()).await;
    assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    assert_eq!(
        response.headers()["content-type"],
        "application/problem+json"
    );
    let bytes = to_bytes(response.into_body(), 4096).await?;
    let problem: Value = serde_json::from_slice(&bytes)?;
    assert_eq!(problem["title"], "OWNER_005");
    assert_eq!(problem["status"], 400);
    assert!(problem.get("debug_detail").is_none());
    assert!(!problem.to_string().contains("private-marker"));
    Ok(())
}
