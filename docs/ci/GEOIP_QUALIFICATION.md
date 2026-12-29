# GeoIP qualification

## Scope and method

Exercise the [server GeoIP contract](../security/GEOIP_DEPENDENCY_SECURITY.md) on Windows and Linux. Keep signed-in activity, private feeds, production databases and licensed downloads out of the fixture. Use MaxMind's [public GeoLite2 City test database](https://github.com/maxmind/MaxMind-DB/blob/main/test-data/GeoLite2-City-Test.mmdb), Git blob `4fe36b8c918e9a7544ec3a9e3a1a8d0ec61d4b09`, under its [MIT option](../../server/tests/fixtures/geoip/LICENSE-MIT). The [source records](https://github.com/maxmind/MaxMind-DB/blob/main/source-data/GeoLite2-City-Test.json) give the expected Boxford and San Diego networks. Use a small standalone [MMDB layout](https://github.com/maxmind/MaxMind-DB/blob/main/MaxMind-DB-spec.md) with one inline name to check either side of the decoder budget.

Use `node scripts/testing-memory/run.mjs cargo-test --lib geoip` for Windows. The dedicated `geoip-linux --image <verified local runtime SHA256>` preset uses the managed Linux compiler and the existing optimized library-test executable. This reuses compiler receipts at the cost of building the existing qualification image. Do not attach the runtime to a network or pass credentials. Run a fixed GeoIP filter with one test thread as UID 65532 on a read-only filesystem with a bounded temporary mount. Cross-check the test summary, key test names, Docker exit and OOM status. Keep normal source identity, engine reserve, Docker ownership and cleanup checks active. This preset makes no claim about playback, PostgreSQL or a live MaxMind account.

## Windows results, December 28

The locked server check, 32 focused tests, guarded runner tests, formatting and copyright checks passed. The full library passed 1,030 tests with 18 ignored. The 2 MiB name decoded at the boundary. One additional byte produced the reader's resource-limit error after structural verification. The service returned no location for that record. The City tests confirmed both address families, no data, the known country and subdivision, coordinates, time zone or accuracy radius, and retention of an old snapshot across publication.

The failure tests covered missing, truncated, wrong-edition, oversized and structurally corrupt files, ambiguous members, links, exhausted byte and entry budgets, bad gzip checksums, trailing data, writer exclusion, abandoned preparation and a failed replacement. The downloader tests exercise chunk accounting and redirect policy offline. Strict Clippy exited 101 at the [Phase 2 baseline](../security/RUST_JSON_URL_TLS.md#windows-qualification). The warning comparison completed with the same 18 library, 22 library-test (18 duplicates), two Tonight and two manifest diagnostics.

## Linux build interruptions, December 28

Three managed builds used source manifest `5b993fb043b36e7f950a07896cd9197666a5d931f7d9e6b0ab5fbcf43374a593` and the pinned local base image `sha256:3bb308dc35122dd3217436864a683d1975437b945fe3fcc6b37c202a6d81f4ab`. Windows physical memory fell below the 1.5 GiB runtime reserve each time. The supervisor stopped the builds with exit 76 before Linux test execution. In the third run, Windows had about 1.03 GiB available at the stop and the managed Windows process tree peaked at 1.07 GiB private memory. That tree excludes the Linux VM. The [maintenance record](../operations/DEVELOPMENT_STORAGE.md#december-28-rust-phase-3-maintenance) documents cleanup. Preserve all resource controls on retry.

## Hosted observations

GitHub copyright checks passed on `ef8c027`. Separate jobs failed during Android TV and Fire TV SDK installation (missing `sdkmanager`), iOS icon JSON validation with `plutil`, a Flutter relay test (loopback connection reset) and Windows WebView2 preparation. The GeoIP update changes no client code. These jobs provide no evidence about the Linux GeoIP runtime.
