// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::*;
use std::io::Read;
use std::os::fd::AsFd;

fn acknowledgment(nonce: u64) -> [u8; 24] {
    let mut bytes = [0; 24];
    bytes[..8].copy_from_slice(b"DUSKACK1");
    bytes[8..16].copy_from_slice(&nonce.to_le_bytes());
    bytes[16..20].copy_from_slice(&wire::audit_arch().to_le_bytes());
    bytes[20..24].copy_from_slice(&1_u32.to_le_bytes());
    bytes
}

#[tokio::test]
async fn private_policy_is_cloexec_sealed_and_cannot_be_changed() {
    let filter = super::super::filter::build_ffmpeg_filter().unwrap();
    let mut prepared = PreparedDescriptors::new(&filter).unwrap();
    for end in [
        prepared.acknowledgment_read.as_raw_fd(),
        prepared.acknowledgment_fd(),
    ] {
        let descriptor = unsafe { libc::fcntl(end, libc::F_GETFD) };
        let status = unsafe { libc::fcntl(end, libc::F_GETFL) };
        assert!(descriptor >= 0 && status >= 0);
        assert_ne!(descriptor & libc::FD_CLOEXEC, 0);
        assert_ne!(status & libc::O_NONBLOCK, 0);
    }
    let fd = prepared.policy_fd();
    let flags = unsafe { libc::fcntl(fd, libc::F_GETFD) };
    assert!(flags >= 0);
    assert_ne!(flags & libc::FD_CLOEXEC, 0);
    let required = libc::F_SEAL_WRITE | libc::F_SEAL_GROW | libc::F_SEAL_SHRINK | libc::F_SEAL_SEAL;
    assert_eq!(
        unsafe { libc::fcntl(fd, libc::F_GET_SEALS) } & required,
        required
    );
    assert_eq!(
        prepared
            .policy
            .write_all(b"corrupt")
            .unwrap_err()
            .raw_os_error(),
        Some(libc::EPERM)
    );
    assert_eq!(unsafe { libc::ftruncate(fd, 0) }, -1);
    assert_eq!(io::Error::last_os_error().raw_os_error(), Some(libc::EPERM));
}

#[tokio::test]
async fn owned_pipe_acknowledges_both_stages_and_rejects_partial_eof() {
    let filter = super::super::filter::build_ffmpeg_filter().unwrap();
    let prepared = PreparedDescriptors::new(&filter).unwrap();
    let fd = prepared.acknowledgment_fd();
    write_filesystem_status(fd, 1).unwrap();
    File::from(prepared.acknowledgment_write.try_clone().unwrap())
        .write_all(&acknowledgment(prepared.nonce))
        .unwrap();
    assert_eq!(
        prepared.readiness().wait().await.unwrap(),
        FilesystemEnforcement::Partial
    );
    let prepared = PreparedDescriptors::new(&filter).unwrap();
    write_filesystem_status(prepared.acknowledgment_fd(), 1).unwrap();
    assert_eq!(
        prepared.readiness().wait().await.unwrap_err().kind(),
        io::ErrorKind::UnexpectedEof
    );
}

#[tokio::test]
async fn partial_acknowledgment_cancellation_closes_reader_and_fresh_pipe_completes() {
    let filter = super::super::filter::build_ffmpeg_filter().unwrap();
    for cancel in [true, false] {
        let prepared = PreparedDescriptors::new(&filter).unwrap();
        let mut writer = File::from(prepared.acknowledgment_write.try_clone().unwrap());
        let mut probe = File::from(
            prepared
                .acknowledgment_read
                .as_fd()
                .try_clone_to_owned()
                .unwrap(),
        );
        let ack = acknowledgment(prepared.nonce);
        write_filesystem_status(writer.as_raw_fd(), 2).unwrap();
        writer.write_all(&ack[..7]).unwrap();
        tokio::time::timeout(
            Duration::from_secs(5),
            prepared.acknowledgment_read.readable(),
        )
        .await
        .unwrap()
        .unwrap();
        let mut pending = Box::pin(prepared.readiness().wait());
        tokio::select! {
            biased;
            outcome = &mut pending => panic!("incomplete frame returned {outcome:?}"),
            () = std::future::ready(()) => {}
        }
        assert_eq!(
            probe.read(&mut [0]).unwrap_err().kind(),
            io::ErrorKind::WouldBlock
        );
        drop(probe);
        if cancel {
            drop(pending);
            assert_eq!(
                writer.write_all(&ack[7..]).unwrap_err().kind(),
                io::ErrorKind::BrokenPipe
            );
        } else {
            writer.write_all(&ack[7..]).unwrap();
            assert_eq!(pending.await.unwrap(), FilesystemEnforcement::Full);
        }
    }
}

#[tokio::test]
async fn complete_acknowledgment_with_wrong_nonce_is_refused() {
    let filter = super::super::filter::build_ffmpeg_filter().unwrap();
    let prepared = PreparedDescriptors::new(&filter).unwrap();
    write_filesystem_status(prepared.acknowledgment_fd(), 2).unwrap();
    File::from(prepared.acknowledgment_write.try_clone().unwrap())
        .write_all(&acknowledgment(prepared.nonce ^ 1))
        .unwrap();
    assert_eq!(
        prepared.readiness().wait().await.unwrap_err().kind(),
        io::ErrorKind::Other
    );
}

#[tokio::test]
async fn missing_acknowledgment_times_out_while_writer_stays_owned() {
    let filter = super::super::filter::build_ffmpeg_filter().unwrap();
    let prepared = PreparedDescriptors::new(&filter).unwrap();
    let mut writer = File::from(prepared.acknowledgment_write.try_clone().unwrap());
    let result = prepared.readiness().wait().await;
    assert_eq!(result.unwrap_err().kind(), io::ErrorKind::TimedOut);
    assert_eq!(
        writer.write_all(&[0]).unwrap_err().kind(),
        io::ErrorKind::BrokenPipe
    );
}
