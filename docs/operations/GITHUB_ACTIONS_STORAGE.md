# GitHub Actions evidence storage

## Decision and baseline

The December 30, 2026 review keeps every test, existing retention window, execution condition, action pin and permission. Compress the two large Linux executables losslessly in a separate upload tree. Keep all other paths directly readable. Restore and verify the original files before the unchanged [browser caption gate](../../scripts/qualification/web-captions.mjs). See [Tonight CI](../ci/TONIGHT_WEB_CI.md), [test retention](../ci/CI_TESTING.md) and [release retention](../ci/RELEASE_ARTIFACT_RETENTION.md).

At main `79a36d7`, a paginated [artifact inventory](https://docs.github.com/en/rest/actions/artifacts) found 210 artifacts totaling 3,197,760,869 bytes (3,049.62 MiB). The earlier estimate was 195 artifacts and 2.53 GiB. The separate [cache inventory](https://docs.github.com/en/rest/actions/cache) found 403 entries totaling 2,706,399,696 bytes (2.52 GiB). [GitHub billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) lists 10 GB of included cache. The repository limit request returned 402, and [billing usage](https://docs.github.com/en/rest/billing/usage) required additional user scope. The supplied zero charge remains unconfirmed. A point-in-time byte inventory cannot establish a monthly bill.

| Producer and evidence | Count | MiB | Use and retention |
| --- | ---: | ---: | --- |
| Tonight Linux AMD64 | 30 | 993.02 | Same-run browser download by exact SHA plus independent verification, 14 days |
| Tonight Linux ARM64 | 30 | 1,963.67 | Independent native qualification, 14 days |
| Tonight Windows WebView2 | 30 | 44.16 | Real-window screenshots, installation, runtime, process and memory evidence, 14 days |
| Tonight browser | 11 | 40.27 | Playwright HTML and JSON, retry traces, screenshots and failure context, 14 days |
| Docker Validation | 109 | 8.51 | BuildKit diagnostics on 98 push and 11 PR runs, 90 days |
| Client CI and Smoke | 0 active | 0 | Android TV and Fire TV debug APK, tests and lint, 14 days. Manual smoke jobs rebuild |
| Docker Release | 0 active | 0 | Keep default build records and separate GHCR images, SBOM, maximum provenance, digest attestations and release policy |

Client Packaging Smoke and Copyright Compliance have no artifact uploads. Only the browser downloads a workflow artifact. It depends on shared checks and AMD64. The other uploads support diagnosis and independent review. Keep the [Docker build records](https://docs.docker.com/build/ci/github-actions/build-summary/) and both cache configurations. The [pinned Docker action](https://github.com/docker/build-push-action/blob/10e90e3645eae34f1e60eeb005ba3a3d33f178e8/README.md) supports `DOCKER_BUILD_RECORD_RETENTION_DAYS`, but a 14-day validation policy would have kept only 2.37 MiB of 8.51 MiB, losing older diagnostics for little benefit.

## Evidence and alternatives

Nine digest-checked downloads included both Linux architectures, browser and native evidence and a build record from successful run `52800391842`, AMD64 failures `52563566344` and `52330863616`, a failed browser run and a build record from a failed workflow. The successful AMD64 ZIP contained 125 files. The library and Stop contract tests occupied 45,051,280 and 38,462,022 compressed bytes of 84,292,187. ARM64 had 124 files and the same pair occupied 40,989,550 and 33,984,484 of 75,753,358 bytes. These are required ELF files. No large disposable Cargo tree was present.

Keep bootstrap and probe, compilation logs, result, source and runtime manifests, container ledger, exact-case logs, SQL and HTTP evidence and all producer media. Two identical Matroska files serve independent diagnostic and caption paths, saving only 0.13 MiB if one were omitted. The completed failure retained 93 files including the binaries. The compile failure retained four files and no pair. The browser samples had 34 PNGs and four ZIPs each, including report copies of trace evidence, no video files and hidden results. The native sample had 53 PNGs and 16 structured or log files. Preserve the full reports even on green runs with flaky tests. Docker records were already gzip-compressed.

| Option | Measured benefit | Cost or reason to reject |
| --- | --- | --- |
| Two days instead of 14 | 86% fewer artifact-days at constant volume for affected uploads | Removes physical evidence for later failures and reruns. Producer success cannot establish workflow success |
| Short-lived executables plus durable hashes | Large nominal reduction | Breaks physical verification once the binaries expire |
| Selective or failure-only reports | Little headroom outside the two binaries | Loses partial, retry and cancellation context |
| ZIP levels 0 / 1 / 6 / 9 | AMD64 271.38 / 114.03 / 81.04 / 78.31 MiB, ARM64 246.35 / 98.56 / 72.36 / 69.21 | Local raw DEFLATE comparisons exclude ZIP framing. Level 9 took 14.0 / 8.2 CPU seconds versus 5.2 / 3.5 at default 6 |
| Zstandard 12 | Binary pairs alone 61.74 / 55.68 MiB in 21.4 / 14.5 CPU seconds | Faster, larger |
| XZ preset 4 | Binary pairs 50.14 / 43.49 MiB in 72.6 / 64.1 CPU seconds | One extra serial operation per producer. Preset 6 saved another 3.79 / 3.37 MiB at 125.2 / 112.0 CPU seconds and higher memory |

Use the [pinned uploader](https://github.com/actions/upload-artifact/blob/ea165f8d65b6e75b540449e92b4886f43607fa02/action.yml) at level 0 for staged evidence to avoid deflating XZ again. This stores approximately 3 MiB of surrounding material per archive. Keep level 6 for raw evidence. Retain the [pinned named download](https://github.com/actions/download-artifact/blob/d3f86a106a0bac45b974a628896c90dbdf5c8093/action.yml). GitHub permits [reruns for 30 days](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs). The existing 14-day evidence window already limits dependent reruns. After expiry, run fresh qualification together. Do not substitute a different commit or an earlier producer.

## Packaging and recovery

Use the runner's [standard-library XZ streams](https://docs.python.org/3.12/library/lzma.html) with [single-threaded preset 4](https://tukaani.org/xz/man/xz.1.html), x86 filtering on AMD64 only. Stage only a complete, verified pair from the exact commit and architecture. Hard-link all other regular files, including hidden diagnostics, into an isolated sibling tree. Never execute downloaded binaries. Check bounded decompression and original SHA-256 before selecting the stage. A failed qualification remains failed. On cancellation, unavailable input, packaging failure or timeout, keep the original always-upload path. Never use incomplete staging.

Restore only the two fixed paths from their individual `.xz` streams. Require an unmixed pair, matching manifests and architecture, one complete stream per file, bounded sizes and no trailing bytes. Validate both before installing either. Raw artifacts continue through the same browser gate. Do not change the source inventory, SQL proof, caption verification, retry reporting or any platform limits.

For independent review, extract a copy of the named download into an empty directory and select the actual producer checkout. Run the following with its absolute directory, expected architecture and full workflow SHA. The command replaces verified XZ files only in that copy. A raw download still needs the same evidence checks.

```sh
python3 -I -B scripts/qualification/linux_evidence.py restore "$EVIDENCE_DIR" "$ARCH" "$GITHUB_SHA"
```

[GitHub retention settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository?algolia-query=fork) affect new objects. Leave existing remote artifacts to expire naturally. Older successful validation records outside active investigations are the smallest potential cleanup candidates. Exclude active runs, rerun dependencies, failures, investigations, releases and recovery evidence. No remote deletion, cache migration, storage budget change, service interruption or release is part of this work. Apply [local housekeeping](DEVELOPMENT_STORAGE.md) separately.

## Local replay and projection

The local comparison used the original GitHub ZIP and a stored ZIP of the staged tree. Timings are wall seconds on Windows. Each original and restored file was independently hashed against the original download. ZIP framing differs slightly by implementation.

| Sample | Files | Original MiB | Staged MiB | Saving | Stage including verification | Restore |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AMD64 pass | 125 | 80.39 | 53.22 | 33.80% | 111.56 | 5.44 |
| ARM64 pass | 124 | 72.24 | 46.66 | 35.41% | 94.48 | 4.68 |
| AMD64 qualification failure | 93 | 78.60 | 52.52 | 33.18% | 86.96 | 5.18 |
| AMD64 compile failure | 4 | 0.14 | Raw fallback | 0% | No complete pair | None |

The original AMD64 and restored evidence passed the unchanged nine-asset validator against clean `80038a7`. Both raw failures and the restored later failure were rejected. Local ZIP creation took 0.95–1.22 seconds and extraction 0.27–0.46 seconds. Hosted baseline uploads took 10 seconds on AMD64 and six on ARM64. Browser retrieval took three. Separate local API downloads took 14.91 and 20.32 seconds. Compression costs more CPU than transport saves in this sample. The staging step alone permits fallback, uses its actual outcome and has four minutes inside the existing job limit. Restoration has two minutes and fails closed.

Thirty Tonight runs in the preceding 14 days were clustered in four calendar days. Ten workflows succeeded and 20 failed. Of 60 Linux uploads, 13 AMD64 and 28 ARM64 were large, including 3 and 18 from failed workflows respectively. Applying the measured ratios only to these large uploads, using the ARM64 success ratio for large ARM64 failures, projects 659.7 MiB AMD64 and 1,268.5 MiB ARM64. Keep all other bytes unchanged. Eligibility on older failures is an estimate. More raw fallbacks mean less saving.

| Same outcome mix, constant non-Tonight records at 8.51 MiB | Previous MiB | Projected MiB |
| --- | ---: | ---: |
| One Tonight run per day, 14 days | 1,428 | 948 |
| Observed 30 runs per 14 days | 3,050 | 2,021 |
| Four-day burst sustained at 7.5 runs per day | 10,652 | 7,052 |

The middle estimate saves 33.7% after turnover. A healthier 30-run window with all builds successful would instead retain about 3,033 MiB using the ten successful runs as the sample. At the observed mix even 750 MiB fits only about eleven runs over 14 days. Keep frequency and evidence intact. Recheck actual stored bytes after one full window before considering further changes.

## Verification record

Actionlint 1.7.12 passed. A parsed comparison with `79a36d7` preserved all 41 original steps, job definitions, triggers and pins after accounting for five new steps and the two upload path and compression settings. Nine new tests and all 17 Linux helper tests passed in isolated Linux containers. Windows exercised eight new and 15 existing Linux helper cases, with the symlink privilege case and two Linux-only process tests covered on Linux. Four workflow/transport tests, 36 other qualification cases including six caption tests, 22 native helpers and three copyright tests passed. Client contracts, CI smoke, Android TV and Fire TV wiring checks passed.

### Hosted verification on December 30

Signed commit [`00fe576`](https://github.com/cloudbyday90/Duskcue/commit/00fe57632ec7c9c97e5c77d2e062f6b569a2a692) passed all five [Tonight jobs](https://github.com/cloudbyday90/Duskcue/actions/runs/52855533272) on the first run with no skipped steps. Compare with [the previous successful run](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842) at `80038a7`. All four names retained the full commit suffix. GitHub reported the expected 14-day expirations on January 13. Every download matched its recorded SHA-256.

| Artifact prefix | Baseline MiB | Hosted MiB | Files | Hosted evidence |
| --- | ---: | ---: | ---: | --- |
| `tonight-linux` | 80.39 | 53.22 | 125 | 96 exact cases, SQL and cleanup passed |
| `tonight-linux-arm64` | 72.24 | 46.67 | 124 | 95 exact cases, SQL and cleanup passed |
| `tonight-native` | 3.16 | 3.15 | 69 | 22 helpers, 18 checks, 53 screenshots and three memory logs |
| `tonight-browser` | 3.31 | 3.77 | 64 | 34 screenshots, four ZIP entries, hidden results, HTML and JSON |
| **All four** | **159.10** | **106.81** | **382** | **52.29 MiB saved, 32.9%** |

Both producers passed nine new packaging tests and 17 Linux helpers. AMD64 also passed all four transport and workflow helpers. Staging took 58 seconds on AMD64 and 55 on ARM64. Upload took two seconds each. The browser retrieved the exact AMD64 artifact in one second and restored it in three. Both Linux archives stored the verified XZ pair with outer ZIP level zero. The pair of uploads was 34.6% smaller than the baseline. Independently deflating the restored trees at level 6 with estimated ZIP framing gave 84,292,757 and 75,753,791 bytes, compared with 55,808,362 and 48,934,594 actual hosted bytes.

Local replay of the hosted downloads verified the source inventory, four ELF identities per architecture, hashes, nine producer files per lane, progressive HTTP evidence and exact ordered case lists. Only the [x86-64 file-operation alias test](../../server/src/services/sandbox/filter_tests.rs) differs by architecture. The unchanged caption validator passed again against the matching clean checkout.

Shared web passed 12 editor checks, 37 Node tests and 582 Vitest tests, matching the baseline. The browser completed 175 journeys with 173 first-attempt passes, two flaky passes and zero skips, plus one static fallback pass. Unlike the baseline, all required scopes passed without retries, including all three caption cases. The retries were the self-household save and target-change cases in `live-tv-management.spec.ts`. Keep both classified as flaky.

[Copyright](https://github.com/cloudbyday90/Duskcue/actions/runs/52855533269) passed. Two other workflows triggered by the CI documentation change reproduced prior failures.

- [Client CI](https://github.com/cloudbyday90/Duskcue/actions/runs/52855533288) matched [the previous SDK failure](https://github.com/cloudbyday90/Duskcue/actions/runs/52572399113). Both TV jobs lacked `sdkmanager`, so conformance and build steps could not run. Both evidence steps ran but had no files. Four dispatch-only jobs were ineligible on push.
- [Client Packaging](https://github.com/cloudbyday90/Duskcue/actions/runs/52855533207) matched [the previous mobile failures](https://github.com/cloudbyday90/Duskcue/actions/runs/52787501457). All three Tauri jobs passed. The iOS metadata check rejected the icon JSON. Android reported 169 passes and a connection reset in the late-pipelining relay test. The subsequent mobile validation and build steps were blocked. The two client workflows, icon JSON and relay test were unchanged.

The post-run inventory counted 214 artifacts and 3,309,762,382 bytes. All 210 previous artifacts remained. The new run added 112,001,513 bytes. The smaller per-run uploads have been measured. The full-window reduction remains a projection until the older artifacts expire. Recheck after January 13 using actual run volume, outcome mix and raw fallback frequency.
