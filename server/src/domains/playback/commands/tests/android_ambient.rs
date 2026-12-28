// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{database, support};
use serde_json::{Value, json};
use std::path::Path;
use std::time::Duration;
use tokio::io::AsyncReadExt;
use uuid::Uuid;

async fn read_witness<T: serde::de::DeserializeOwned>(path: &Path) -> anyhow::Result<T> {
    let mut bytes = Vec::new();
    tokio::fs::File::open(path)
        .await?
        .take(256)
        .read_to_end(&mut bytes)
        .await?;
    anyhow::ensure!(bytes.len() < 256, "oversized Android ambient witness");
    Ok(serde_json::from_slice(&bytes)?)
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct ViewerWitness {
    start: Uuid,
    output: Uuid,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct SeekWitness {
    start: Uuid,
    operation: Uuid,
    previous: Uuid,
    output: Uuid,
}

async fn released_seek(
    pool: &sqlx::PgPool,
    channel: Uuid,
    witness: SeekWitness,
) -> anyhow::Result<i64> {
    anyhow::ensure!(
        [
            witness.start,
            witness.operation,
            witness.previous,
            witness.output
        ]
        .into_iter()
        .all(|id| id.get_version_num() == 7)
            && witness.previous != witness.output,
        "Android ambient seek witness identities differ"
    );
    let count = sqlx::query_scalar(
        "SELECT count(*) FROM playback_start_intents i
         JOIN playback_reservations r ON r.id=i.id
         JOIN playback_vod_commands c ON c.reservation_id=r.id
         JOIN play_sessions p ON (p.id,p.started_at)=(c.history_id,c.history_started_at)
         JOIN playback_vod_operations a ON a.reservation_id=i.id AND a.id=$3
         JOIN playback_vod_outputs old ON old.reservation_id=i.id AND old.id=a.expected_output
         JOIN playback_vod_outputs replacement ON replacement.reservation_id=i.id
              AND replacement.id=a.candidate_output AND replacement.operation_id=a.id
         WHERE i.id=$1 AND i.promoted AND i.admission_fenced AND i.preparation_complete
           AND i.settled_at IS NOT NULL AND r.state='released'
           AND c.protocol=2 AND c.ambient_channel_id=$2 AND c.resources_completed AND NOT c.cleanup_uncertain
           AND p.playback_mode='ambient' AND p.stopped_at IS NOT NULL AND p.metadata->>'vod_command_protocol'='2'
           AND a.action='seek' AND a.state='completed' AND a.terminal_at IS NOT NULL AND a.cleanup_at IS NOT NULL
           AND old.id=$4 AND old.state='complete' AND old.resources_completed AND NOT old.cleanup_uncertain
           AND replacement.id=$5 AND replacement.state='complete'
           AND replacement.resources_completed AND NOT replacement.cleanup_uncertain
           AND (SELECT count(*) FROM playback_vod_outputs o WHERE o.reservation_id=i.id)=2")
        .bind(witness.start).bind(channel).bind(witness.operation).bind(witness.previous)
        .bind(witness.output).fetch_one(pool).await?;
    Ok(count)
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
#[ignore = "requires managed isolated Android emulator, PostgreSQL18 and actual FFmpeg media"]
async fn real_android_ambient_ownership() -> anyhow::Result<()> {
    let _ = tracing_subscriber::fmt()
        .with_env_filter(
            "duskcue::domains::playback::commands::control=debug,duskcue::settlement=debug,duskcue::readiness=debug,duskcue::retirement=debug",
        )
        .with_ansi(false)
        .try_init();
    database::run(async |db| {
        let mut f = support::Fixture::browser(db).await?;
        let result = async {
            let input = std::path::PathBuf::from(std::env::var("DUSKCUE_TEST_WINDOWS_PACED_SOURCE")?).canonicalize()?;
            let source = tokio::fs::symlink_metadata(&input).await?;
            anyhow::ensure!(source.is_file() && !source.file_type().is_symlink() && source.len() > 0 && source.len() <= 16 * 1024 * 1024);
            tokio::fs::copy(input, &f.source).await?;
            let metadata = tokio::fs::metadata(&f.source).await?;
            let modified: chrono::DateTime<chrono::Utc> = metadata.modified()?.into();
            let probe = crate::workers::library_scanner::probe_qualification_source(&f.source).await?;
            anyhow::ensure!(probe.additional_streams["format"]["duration_seconds"].as_f64()
                .is_some_and(|seconds| seconds.is_finite() && seconds > 5.0 && seconds <= 1800.0),
                "ambient fixture requires actual bounded duration covering its seek");
            let updated = sqlx::query("UPDATE media_files SET container_format=$2,video_codec=$3,video_resolution=$4,video_bitrate=$5,video_dynamic_range=$6,audio_codec=$7,audio_channels=$8,audio_bitrate=$9,runtime_seconds=$10,additional_streams=$11,file_size=$12,file_modified_at=$13,updated_at=clock_timestamp() WHERE id=$1")
                .bind(f.file).bind(probe.container_format).bind(probe.video_codec).bind(probe.video_resolution).bind(probe.video_bitrate)
                .bind(probe.video_dynamic_range).bind(probe.audio_codec).bind(probe.audio_channels).bind(probe.audio_bitrate)
                .bind(probe.runtime_seconds).bind(probe.additional_streams).bind(i64::try_from(metadata.len())?).bind(modified).execute(&db.pool).await?;
            anyhow::ensure!(updated.rows_affected() == 1, "ambient fixture metadata target changed");
            let (first, _) = super::client_media::subtitled(db, &f).await?;
            let (second, _) = super::client_media::subtitled(db, &f).await?;
            let (interactive, _) = super::client_media::subtitled(db, &f).await?;
            let channel = Uuid::now_v7();
            let next_channel = Uuid::now_v7();
            for (id, items) in [(channel, vec![f.item]), (next_channel, vec![first, second])] {
                sqlx::query("INSERT INTO ambient_channels(id,owner_user_id,name,audience,is_enabled) VALUES ($1,$2,'Native qualification','standard',true)")
                    .bind(id).bind(f.base.actor.user).execute(&db.pool).await?;
                for (position, item) in items.iter().enumerate() {
                    sqlx::query("INSERT INTO ambient_channel_items(channel_id,media_item_id,position) VALUES ($1,$2,$3)")
                        .bind(id).bind(item).bind(i32::try_from(position)?).execute(&db.pool).await?;
                }
            }
            let profile = Uuid::now_v7();
            sqlx::query("INSERT INTO user_profiles(id,owner_user_id,name) VALUES ($1,$2,'Ambient peer')")
                .bind(profile).bind(f.base.actor.user).execute(&db.pool).await?;
            let session = Uuid::now_v7();
            let peer_token = crate::domains::auth::service::generate_session_token();
            let hash = ring::digest::digest(&ring::digest::SHA256, peer_token.as_bytes())
                .as_ref().iter().map(|byte| format!("{byte:02x}")).collect::<String>();
            sqlx::query("INSERT INTO user_sessions(id,user_id,active_profile_id,token_hash,expires_at) VALUES ($1,$2,$3,$4,clock_timestamp()+interval '1 hour')")
                .bind(session).bind(f.base.actor.user).bind(f.base.actor.profile).bind(hash).execute(&db.pool).await?;
            let sentinel = Uuid::now_v7();
            sqlx::query("INSERT INTO user_item_data(id,user_id,profile_id,media_item_id,is_watched,play_count,resume_position_ms) VALUES ($1,$2,$3,$4,true,11,1234)")
                .bind(sentinel).bind(f.base.actor.user).bind(f.base.actor.profile).bind(f.item).execute(&db.pool).await?;
            let before: Value = sqlx::query_scalar("SELECT to_jsonb(d) FROM user_item_data d WHERE id=$1")
                .bind(sentinel).fetch_one(&db.pool).await?;
            let private = f.base.state.bootstrap.data_dir.join("android-ambient.json");
            tokio::fs::write(&private, serde_json::to_vec(&json!({
                "suite":"ambient", "origin":f.url, "token":f.token, "peer_token":peer_token,
                "user":f.base.actor.user, "profile":f.base.actor.profile, "peer_profile":profile,
                "channel":channel, "next_channel":next_channel, "item":interactive
            }))?).await?;
            let repo = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap();
            let mut command = tokio::process::Command::new("node");
            command.current_dir(repo).arg("scripts/testing-memory/android-runtime.mjs")
                .env("DUSKCUE_VOD_CLIENT_FIXTURE", &private)
                .stdin(std::process::Stdio::null()).kill_on_drop(true).creation_flags(0x08000000);
            let mut child = command.spawn()?;
            let status = tokio::time::timeout(Duration::from_secs(1800), child.wait()).await;
            if status.is_err() { child.start_kill()?; child.wait().await?; }
            anyhow::ensure!(status??.success(), "actual Android ambient companion qualification failed");
            let run_id = std::env::var("DUSKCUE_TEST_RESOURCE_ID")?.parse::<Uuid>()?;
            let witness_root = repo.join(".cache/android-playback").join(format!("native-{run_id}-ambient"));
            let witness: ViewerWitness = read_witness(&witness_root.join("ambient-start-loss.json")).await?;
            let stop: ViewerWitness = read_witness(&witness_root.join("ambient-stop-loss.json")).await?;
            let renewal: ViewerWitness = read_witness(&witness_root.join("ambient-renewal-loss.json")).await?;
            let seek: SeekWitness = read_witness(&witness_root.join("ambient-seek-loss.json")).await?;
            let storage: ViewerWitness = read_witness(&witness_root.join("ambient-storage.json")).await?;
            let distinct = std::collections::HashSet::from([witness.start, seek.start, stop.start, renewal.start, storage.start]);
            anyhow::ensure!(distinct.len() == 5,
                "Android ambient fault stages must own separate viewers");
            tokio::time::timeout(Duration::from_secs(15), async {
                loop {
                    let active: i64 = sqlx::query_scalar("SELECT count(*) FROM playback_reservations WHERE state!='released'").fetch_one(&db.pool).await?;
                    if active == 0 { return Ok::<_, anyhow::Error>(()); }
                    tokio::time::sleep(Duration::from_millis(50)).await;
                }
            }).await??;
            let (commands, released, diagnostic, unsettled): (i64,i64,i64,i64) = sqlx::query_as("SELECT (SELECT count(*) FROM playback_vod_commands WHERE protocol=2),(SELECT count(*) FROM playback_reservations WHERE state='released'),(SELECT count(*) FROM play_sessions WHERE metadata->>'vod_command_protocol'='2'),(SELECT count(*) FROM playback_start_intents WHERE settled_at IS NULL)").fetch_one(&db.pool).await?;
            let loss = released_viewer(&db.pool, channel, witness).await?;
            anyhow::ensure!(loss == 1, "Android ambient Start loss must settle the exact single viewer and output");
            let stop_loss = released_viewer(&db.pool, channel, stop).await?;
            anyhow::ensure!(stop_loss == 1, "Android ambient Stop loss must settle the exact single viewer and output");
            let seek_loss = released_seek(&db.pool, channel, seek).await?;
            anyhow::ensure!(seek_loss == 1, "Android ambient seek loss must settle its exact viewer, operation and outputs");
            let renewal_loss = released_viewer(&db.pool, channel, renewal).await?;
            anyhow::ensure!(renewal_loss == 1, "Android ambient renewal loss must settle the exact single viewer and output");
            let stored = released_viewer(&db.pool, channel, storage).await?;
            anyhow::ensure!(stored == 1, "Android storage race must settle its one admitted viewer and output");
            let fault_viewers = loss + seek_loss + stop_loss + renewal_loss + stored;
            anyhow::ensure!(commands-fault_viewers == 10 && released-fault_viewers == 10 && diagnostic-fault_viewers == 10 && unsettled == 0, "ambient companion exact viewer/diagnostic/settlement attribution differs");
            let ambient: i64 = sqlx::query_scalar("SELECT count(*) FROM play_sessions WHERE playback_mode='ambient'").fetch_one(&db.pool).await?;
            anyhow::ensure!(ambient-fault_viewers == 9, "ambient and interactive viewer attribution differs");
            let after: Value = sqlx::query_scalar("SELECT to_jsonb(d) FROM user_item_data d WHERE id=$1")
                .bind(sentinel).fetch_one(&db.pool).await?;
            anyhow::ensure!(before == after, "ambient changed the personal-history sentinel");
            let personal: i64 = sqlx::query_scalar("SELECT count(*) FROM user_item_data WHERE id!=$1").bind(sentinel).fetch_one(&db.pool).await?;
            let attributed: i64 = sqlx::query_scalar("SELECT count(*) FROM user_item_data WHERE media_item_id=$1 AND profile_id=$2")
                .bind(interactive).bind(f.base.actor.profile).fetch_one(&db.pool).await?;
            anyhow::ensure!(personal == 1 && attributed == 1, "ambient mutated personal history outside the independently attributed interactive viewer");
            let changes: i64 = sqlx::query_scalar("SELECT count(*) FROM playback_vod_operations WHERE action='seek' AND state='completed'").fetch_one(&db.pool).await?;
            anyhow::ensure!(changes-seek_loss == 1, "ambient must preserve both exact same-viewer seeks");
            println!("VOD_ANDROID_AMBIENT_RESULT real_postgres=true real_native=true core_viewers=10 core_ambient=9 lost_start_viewers=1 lost_seek_viewers=1 lost_stop_viewers=1 lost_renewal_viewers=1 storage_viewers=1 completed_seeks=2 personal_interactive=1 sentinel_unchanged=true unsettled=0 resources_released=true");
            Ok(())
        }.await;
        let cleanup = f.close().await;
        result?;
        cleanup
    }).await
}

async fn released_viewer(
    pool: &sqlx::PgPool,
    channel: Uuid,
    witness: ViewerWitness,
) -> anyhow::Result<i64> {
    anyhow::ensure!(
        witness.start.get_version_num() == 7 && witness.output.get_version_num() == 7,
        "Android ambient Start and output witnesses must use UUIDv7"
    );
    let count = sqlx::query_scalar(
        "SELECT count(*) FROM playback_start_intents i
         JOIN playback_reservations r ON r.id=i.id
         JOIN playback_vod_commands c ON c.reservation_id=r.id
         JOIN play_sessions p ON (p.id,p.started_at)=(c.history_id,c.history_started_at)
         WHERE i.id=$1 AND i.promoted AND i.admission_fenced AND i.preparation_complete
           AND i.settled_at IS NOT NULL AND r.state='released'
           AND c.protocol=2 AND c.ambient_channel_id=$2 AND c.resources_completed
           AND NOT c.cleanup_uncertain AND p.playback_mode='ambient' AND p.stopped_at IS NOT NULL
           AND p.metadata->>'vod_command_protocol'='2'
           AND (SELECT count(*) FROM playback_vod_outputs o WHERE o.reservation_id=i.id)=1
           AND EXISTS (SELECT 1 FROM playback_vod_outputs o WHERE o.reservation_id=i.id AND o.id=$3
               AND o.state='complete' AND o.resources_completed AND NOT o.cleanup_uncertain)",
    )
    .bind(witness.start)
    .bind(channel)
    .bind(witness.output)
    .fetch_one(pool)
    .await?;
    Ok(count)
}
