// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::AdmissionError;
use sqlx::PgConnection;
use uuid::Uuid;

pub(super) async fn fence(conn: &mut PgConnection) -> Result<(), AdmissionError> {
    sqlx::query("LOCK TABLE streaming_policies IN SHARE MODE")
        .execute(conn)
        .await?;
    Ok(())
}

#[derive(sqlx::FromRow)]
struct Limits {
    user_total: Option<i32>,
    user_transcode: Option<i32>,
    policy_total: Option<i32>,
    policy_transcode: Option<i32>,
}

impl Limits {
    fn ceiling(&self) -> Result<Option<i32>, AdmissionError> {
        let limits = [
            self.user_total,
            self.user_transcode,
            self.policy_total,
            self.policy_transcode,
        ];
        if limits.into_iter().flatten().any(|n| n < 0) {
            return Err(AdmissionError::Policy);
        }
        Ok(self.user_total.or(self.policy_total))
    }
}

pub(super) async fn ceiling_under_fence(
    conn: &mut PgConnection,
    user: Uuid,
) -> Result<Option<i32>, AdmissionError> {
    let policies = sqlx::query_as::<_, Limits>(
        "SELECT u.max_streams AS user_total, u.max_transcode_streams AS user_transcode,
                p.max_streams AS policy_total, p.max_transcode_streams AS policy_transcode
         FROM users u JOIN streaming_policies p
           ON p.id=u.streaming_policy_id OR (u.streaming_policy_id IS NULL AND p.is_default)
         WHERE u.id=$1 ORDER BY p.id LIMIT 2 FOR SHARE OF p",
    )
    .bind(user)
    .fetch_all(conn)
    .await?;
    let [limits] = policies.as_slice() else {
        return Err(AdmissionError::Policy);
    };
    limits.ceiling()
}

pub(super) fn allows(ceiling: Option<i32>, count: i64) -> bool {
    ceiling.is_none_or(|limit| count < i64::from(limit))
}

#[cfg(test)]
mod tests {
    use super::Limits;

    #[test]
    fn overrides_preserve_zero_and_unlimited_but_never_mask_invalid_limits() {
        let mut limits = Limits {
            user_total: None,
            user_transcode: None,
            policy_total: None,
            policy_transcode: None,
        };
        assert_eq!(limits.ceiling().unwrap(), None);
        limits.policy_total = Some(3);
        assert_eq!(limits.ceiling().unwrap(), Some(3));
        limits.user_total = Some(0);
        assert_eq!(limits.ceiling().unwrap(), Some(0));
        limits.policy_total = Some(-1);
        assert!(limits.ceiling().is_err());
        limits.policy_total = Some(1);
        limits.user_transcode = Some(-1);
        assert!(limits.ceiling().is_err());
        limits.user_transcode = Some(2);
        limits.policy_transcode = Some(-1);
        assert!(limits.ceiling().is_err());
        limits.policy_transcode = None;
        limits.user_total = Some(-1);
        assert!(limits.ceiling().is_err());
    }
}
