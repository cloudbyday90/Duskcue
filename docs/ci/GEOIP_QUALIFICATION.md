# GeoIP qualification

## Scope and method

Exercise the [server GeoIP contract](../security/GEOIP_DEPENDENCY_SECURITY.md) on Windows and Linux. Keep signed-in activity, private feeds, production databases and licensed downloads out of the fixture. Use MaxMind's [public GeoLite2 City test database](https://github.com/maxmind/MaxMind-DB/blob/main/test-data/GeoLite2-City-Test.mmdb), Git blob `4fe36b8c918e9a7544ec3a9e3a1a8d0ec61d4b09`, under its [MIT option](../../server/tests/fixtures/geoip/LICENSE-MIT). The [source records](https://github.com/maxmind/MaxMind-DB/blob/main/source-data/GeoLite2-City-Test.json) give the expected Boxford and San Diego networks. Use a small standalone [MMDB layout](https://github.com/maxmind/MaxMind-DB/blob/main/MaxMind-DB-spec.md) with one inline name to check either side of the decoder budget.

Use `node scripts/testing-memory/run.mjs cargo-test --lib geoip` for Windows. The dedicated `geoip-linux --image <verified local runtime SHA256>` preset uses the managed Linux compiler and the existing optimized library-test executable. This reuses compiler receipts at the cost of building the existing qualification image. Do not attach the runtime to a network or pass credentials. Run a fixed GeoIP filter with one test thread as UID 65532 on a read-only filesystem with a bounded temporary mount. Cross-check the test summary, key test names, Docker exit and OOM status. Keep normal source identity, engine reserve, Docker ownership and cleanup checks active. This preset makes no claim about playback, PostgreSQL or a live MaxMind account.

## Windows results, December 28

The locked server check, 32 focused tests, guarded runner tests, formatting and copyright checks passed. The full library passed 1,030 tests with 18 ignored. The 2 MiB name decoded at the boundary. One additional byte produced the reader's resource-limit error after structural verification. The service returned no location for that record. The City tests confirmed both address families, no data, the known country and subdivision, coordinates, time zone or accuracy radius, and retention of an old snapshot across publication.

The failure tests covered missing, truncated, wrong-edition, oversized and structurally corrupt files, ambiguous members, links, exhausted byte and entry budgets, bad gzip checksums, trailing data, writer exclusion, abandoned preparation and a failed replacement. The downloader tests exercise chunk accounting and redirect policy offline. Strict Clippy exited 101 at the [Phase 2 baseline](../security/RUST_JSON_URL_TLS.md#windows-qualification). The warning comparison completed with the same 18 library, 22 library-test (18 duplicates), two Tonight and two manifest diagnostics.

## Linux build interruptions, December 28

Three managed builds used source manifest `5b993fb043b36e7f950a07896cd9197666a5d931f7d9e6b0ab5fbcf43374a593` and the pinned local base image `sha256:3bb308dc35122dd3217436864a683d1975437b945fe3fcc6b37c202a6d81f4ab`. Windows physical memory fell below the 1.5 GiB runtime reserve each time. The supervisor stopped the builds with exit 76 before Linux test execution. In the third run, Windows had about 1.03 GiB available at the stop and the managed Windows process tree peaked at 1.07 GiB private memory. That tree excludes the Linux VM. The [maintenance record](../operations/DEVELOPMENT_STORAGE.md#december-28-rust-phase-3-maintenance) documents cleanup. Preserve all resource controls on retry.

## Linux result, December 28

The fourth run completed the optimized builds. The image inherits Docker volumes at `/data` and `/cache`. The read-only isolation check rejected the unexpected mounts before starting the test process. The inner cleanup check also refused that configuration. The outer supervisor verified ownership and removed the created container. Docker events confirmed destruction. No tests ran in the refused container.

Runner `de46f0f` explicitly covers those paths with 16 MiB each and assigns 32 MiB to `/tmp`. All three mounts use tmpfs, `nosuid,nodev,noexec`, UID and GID 65532, and mode 1770. This preserves the 64 MiB total and avoids persistent writable volumes. All 17 guarded tooling tests passed, including the exact mount contract. The copyright checker passed 1,119 files.

Run `6f3228e3-f9ad-4e20-8027-9da735b2eb68` reused the verified compiler checkpoints and ran a fresh test process. Its source manifest was `ded01c6c0c429eee5b5cfde5db44a34dae2a361dfb11ea9dfdbb38be396adbbd` and the Linux amd64 runtime image was `sha256:babd537c121e686d894ccb2700113e3b80e40659b1da486e6018bd6e34457db0`. The read-only, network-isolated runtime retained the 4 GiB memory limit, no extra swap, two CPUs and 256 PID limit. All 32 focused tests passed, zero failed and zero were ignored. Docker reported exit zero and no OOM kill. Both compiler-probe and runtime cleanup passed.

## Hosted observations

GitHub copyright and Docker validation passed on `ef8c027`. Separate jobs failed during Android TV and Fire TV SDK installation (missing `sdkmanager`), iOS icon JSON validation with `plutil`, a Flutter relay test (loopback connection reset) and Windows WebView2 preparation. The Linux x86-64 playback job failed strict Clippy in unchanged server files. None of its listed diagnostics referenced GeoIP. The hosted checks do not replace the focused local Linux run.
