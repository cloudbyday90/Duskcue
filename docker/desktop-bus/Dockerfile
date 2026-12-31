# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

FROM rust@sha256:996ea1f6b13cbc7c6af06cca5e109a178aadc9717bfcd58ca64240f9bbc15e7c AS base
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources && \
    apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    libayatana-appindicator3-dev libgtk-3-dev librsvg2-dev libssl-dev libwebkit2gtk-4.1-dev \
    libxdo-dev libdbus-1-dev pkg-config dbus-daemon gnome-keyring xvfb xauth weston python3-dbus python3-gi && \
    rm -rf /var/lib/apt/lists/* && groupadd -g 65532 desktop && useradd -M -d /tmp/home -g desktop -u 65532 desktop

FROM base AS build
WORKDIR /work
ENV CARGO_PROFILE_DEV_DEBUG=0 CARGO_PROFILE_TEST_DEBUG=0 CARGO_INCREMENTAL=0
COPY Cargo.toml Cargo.lock ./
COPY server server
COPY vendor vendor
COPY crates crates
COPY clients clients
COPY docker/desktop-bus/build /opt/checks
RUN --network=none python3 -B /opt/checks/test_check_graph.py
RUN --mount=type=cache,id=duskcue-desktop-registry-v1,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,id=duskcue-desktop-target-v1,target=/work/target,sharing=locked \
    cargo clean --locked -p duskcue-desktop -p duskcue-types -p plist && \
    cargo build --locked -j 2 -p duskcue-desktop --bin duskcue-desktop && \
    cp target/debug/duskcue-desktop /opt/secondary && \
    cargo test --locked -j 2 -p duskcue-desktop --lib --no-run --message-format=json-render-diagnostics > /tmp/cargo.jsonl && \
    python3 -B /opt/checks/check_graph.py && \
    python3 -c 'import json,shutil; (test,) = (r["executable"] for r in map(json.loads,open("/tmp/cargo.jsonl")) if r["reason"]=="compiler-artifact" and r["target"]["name"]=="duskcue_desktop" and r["profile"]["test"] and r["executable"]); shutil.copy(test,"/opt/check")'

FROM base AS runtime
COPY --from=build /opt/secondary /opt/check /opt/
COPY docker/desktop-bus/*.py /opt/
ARG SOURCE_SHA256
LABEL duskcue.desktop-bus.source=$SOURCE_SHA256
ENV HOME=/tmp/home XDG_RUNTIME_DIR=/tmp/runtime NO_AT_BRIDGE=1 GDK_BACKEND=x11
USER 65532:65532
CMD ["timeout","--kill-after=4s","105s","xvfb-run","-a","python3","-B","-u","/opt/session.py"]
