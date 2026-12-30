// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{HttpServer, ShutdownError};
use std::{
    cell::Cell,
    marker::PhantomPinned,
    pin::Pin,
    task::{Context, Poll},
    time::Duration,
};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio_util::sync::CancellationToken;
use tracing::Instrument;

struct PinnedWork<'a> {
    address: Cell<Option<usize>>,
    drops: &'a Cell<usize>,
    ready: bool,
    _pinned: PhantomPinned,
}

impl<'a> PinnedWork<'a> {
    fn new(drops: &'a Cell<usize>, ready: bool) -> Self {
        Self {
            address: Cell::new(None),
            drops,
            ready,
            _pinned: PhantomPinned,
        }
    }
}

impl Future for PinnedWork<'_> {
    type Output = Result<u32, ShutdownError>;

    fn poll(self: Pin<&mut Self>, _: &mut Context<'_>) -> Poll<Self::Output> {
        let address = std::ptr::from_ref(self.as_ref().get_ref()).addr();
        assert_eq!(self.address.get().unwrap_or(address), address);
        self.address.set(Some(address));
        if self.ready {
            Poll::Ready(Ok(42))
        } else {
            Poll::Pending
        }
    }
}

impl Drop for PinnedWork<'_> {
    fn drop(&mut self) {
        assert_eq!(self.address.get(), Some(std::ptr::from_ref(self).addr()));
        self.drops.set(self.drops.get() + 1);
    }
}

#[tokio::test]
async fn joined_result_survives_in_place_destruction() {
    let drops = Cell::new(0);
    let work = PinnedWork::new(&drops, true).instrument(tracing::info_span!("ready"));
    let result = tokio::try_join!(biased; work, async {
        assert_eq!(drops.get(), 1);
        tokio::task::yield_now().await;
        Ok::<_, ShutdownError>(7)
    });
    assert_eq!(result.unwrap(), (42, 7));
    assert_eq!(drops.get(), 1);
}

#[tokio::test]
async fn failed_join_drops_pending_work_and_preserves_http_and_io_ownership() {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let stop = CancellationToken::new();
    let mut http = HttpServer::start(listener, axum::Router::new(), stop.clone());
    let (mut reader, mut writer) = tokio::io::duplex(1);
    let mut byte = [0];
    let drops = Cell::new(0);
    let work = PinnedWork::new(&drops, false).instrument(tracing::info_span!("pending"));
    let result = tokio::try_join!(
        biased;
        work,
        http.wait(),
        async { reader.read(&mut byte).await.map_err(|_| ShutdownError) },
        async { Err::<(), _>(ShutdownError) }
    );
    assert!(result.is_err());
    assert_eq!(drops.get(), 1);
    assert!(!stop.is_cancelled());
    assert!(!http.finished());
    http.close();
    tokio::time::timeout(Duration::from_secs(2), async {
        http.wait().await.unwrap();
        assert!(http.finished());
        writer.write_all(b"x").await.unwrap();
        assert_eq!(reader.read(&mut byte).await.unwrap(), 1);
        assert_eq!(byte, *b"x");
    })
    .await
    .unwrap();
}
