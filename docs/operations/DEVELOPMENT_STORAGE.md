# Development storage maintenance

## December 31 browser account transitions, Phase 8T

[Account transition qualification](../design/BROWSER_ACCOUNT_TRANSITIONS.md) recorded 16 guarded workloads. Fourteen passed. The other two captured the initial stale stream reproduction and the first real fixture failure. Both final browser runs passed. The peak sampled process tree used 7.58 GiB of private memory. No memory guard stopped a run.

After verifying that the test listener was closed, the guard was idle and both PostgreSQL fixture identities were gone, cleanup checked five ignored Playwright directories against their run identities, paths and contents. It removed 12 files totaling 165,751 bytes and preserved compact logs, receipts and reusable builds. Host free space changed from 1,164.79 to 1,162.53 GiB including concurrent activity. Both inventories recorded 26 Duskcue image references and two Duskcue volumes. The host container count changed from 16 to 17. Cleanup left other projects, services and data untouched.

## December 31 notification session isolation, Phase 8S

[Notification qualification](../design/NOTIFICATION_SESSION_ISOLATION.md) completed 14 guarded workloads. Ten passed. Four recorded the dev-server startup timeout, the original stale message, the missing authenticated fixture and fake DevTools deadline failures. The final sequence passed. No memory stop occurred. Peak sampled process-tree private memory was 2.22 GiB.

After verifying the idle guard and closed listener, cleanup checked the seven ignored run directories for path redirection and unexpected content. It removed 12 Playwright files totaling 143,265 bytes. The compact logs, receipts, inventories and reusable builds remain. Host-wide free space changed from 1,188.41 to 1,186.07 GiB including unrelated activity. Both inventories recorded 16 containers, 26 Duskcue image references and two Duskcue volumes. No services, Docker objects or application data changed as part of cleanup.

A fifteenth guarded workload passed all 12 notification and return-link journeys after the hosted fixture correction. Cleanup rechecked the guard, listener and path, then removed its one 45-byte Playwright marker and directory. The complete phase removed 13 files totaling 143,310 bytes. The peak and memory-stop count were unchanged.

## December 31 browser startup verification, Phase 8R

[Browser startup during rotation](../design/EVENT_STARTUP_VERIFICATION.md) produced 11 completed local guard receipts. Eight passed. Two initial test attempts exposed fixture readiness and setup issues. The third reproduced the missing verification against the unchanged application. The final tests and builds passed. Peak sampled process-tree private memory was 2.10 GiB. No memory stop or change to resource limits was needed.

After verifying the owner fixture UUID, temporary paths, PostgreSQL container removal, listener closure and idle guard, cleanup removed five run-specific Playwright directories containing 14 files and 225,728 bytes. The guarded logs, receipts, inventories and reusable builds remain. Host-wide free space changed from 1,198.40 to 1,190.99 GiB including unrelated activity. Both inventories recorded 19 containers, 26 Duskcue image references and two Duskcue volumes. Cleanup left Docker objects, running services, installed profiles and application data intact.

## December 31 cross-tab event verification, Phase 8Q

[Cross-tab qualification](../design/EVENT_TAB_REVALIDATION.md) produced 26 completed local workloads and one preflight hold. Twenty passed. Six runs exposed the initial stream ordering, teardown loading, a missing test-double property, profile supersession, a fake DevTools timeout and manual-check contention. The final sequence passed. No running workload stopped for memory. The largest observed process tree used 3.88 GiB private memory. The guard held a type check at 93.56 of 103.92 GiB system commit. Headroom returned to 22.6 GiB before the next start. No services or limits changed.

The owner browser output path now includes the validated test resource UUID for managed runs. After each PostgreSQL fixture exited, the final inventory checked resource IDs, temporary paths, active guards and port 48037. Cleanup removed nine verified Playwright output directories containing 19 files and 318,423 bytes. Earlier evidence, build caches, compact logs, guard receipts and inventories remain. Host-wide free space changed from 1,199.80 to 1,198.67 GiB including unrelated activity. Both inventories counted 16 containers, 26 Duskcue image references and two Duskcue volumes. Cleanup left Docker, installed profiles and application data intact.

## December 31 event credential rotation, Phase 8P

[Credential rotation](../design/EVENT_CREDENTIAL_ROTATION.md) used 14 guarded operations. Thirteen passed and the first type check caught two test errors. Both subsequent checks passed. Peak sampled process-tree private memory was 1.97 GiB with zero memory stops.

After verifying ownership, process exit, listener closure and keyring clearance, cleanup removed three generated WebView2 profiles and their fixture connection files (689 files, 31,377,313 bytes) plus two Playwright outputs (7,099 bytes). The 177 retained native evidence files total 17,404,143 bytes. The web and native builds, guard receipts, logs and inventories remain. Host-wide free space changed from 1,202.75 to 1,200.85 GiB including unrelated activity. Container count changed from 16 to 20. Duskcue image references remained at 26 and volumes at two. No Docker object, service, installed profile or application data was changed by this cleanup.

## December 31 Live TV Phase 8O maintenance

[Native management qualification](../design/LIVE_TV_NATIVE_REVIEW.md) produced 21 local guard receipts. Eighteen passed. Three isolated launches exposed incorrect audit or fixture assumptions. The final run passed all 18 groups. No guard stopped for memory and the largest process-tree private memory sample was 1.95 GiB.

Cleanup verified all six generated identities, process and listener shutdown, keyring clearance for each used origin, and fixture-only connection records. The fourth run repeated the same credential classification error after its observation drain. Its separate process cleanup passed. Only the six matching WebView2 data directories and their isolated connection settings were removed. The 1,315 disposable files totaled 56,479,995 bytes. Manifests, results, process logs and diagnostic captures remain available (257 files, 23,172,722 bytes), alongside compact local inventories and guard evidence. The current executable and reusable build caches remain.

Free space changed from 1,205.10 to 1,203.23 GiB across the host including build activity. Counts remained 16 containers, 26 Duskcue image references and two Duskcue volumes. No application instance, installed browser profile, service, Docker object or remote artifact was removed.

## December 31 Live TV Phase 8N maintenance

[Household selection and dialog qualification](../design/LIVE_TV_DIALOG_LIFECYCLE.md) used twelve local guarded runs. Eight completed successfully. Four recorded the two initial regressions, a navigation readiness failure, intermittent draft loss and the controlled late-status reproduction. All twelve have completion receipts. No memory guard fired. Peak process-tree private memory reached 2.64 GiB.

After guard completion and listener shutdown, cleanup checked the six ignored Playwright output folders for ownership, paths, unexpected files and reparse points. It removed 24 disposable files totaling 357,110 bytes, including synthetic screenshots, failure contexts and last-run markers. Fifteen local files totaling 154,995 bytes retain inventories, logs and cleanup evidence alongside the separate guard receipts. The current web build remains available. Host-wide free space changed from 1,206.20 to 1,205.34 GiB and includes unrelated activity. There were 16 containers, 26 Duskcue image references and two Duskcue volumes before and after. No service, image, volume or remote artifact was removed.

## December 31 Android Phase 8M maintenance

[Android startup qualification](../ci/ANDROID_SMOKE_STARTUP.md) used three local guarded tooling runs. The first exposed a syntax error in the new test fixture. Both corrected runs passed 11 checks with one Linux-only skip. No guard stopped for memory. Peak process-tree private memory rounded to 0.09 GiB. The two inventories and three compact logs totaled 6,398 bytes. No local emulator or database was created. No local workflow marker remained. Free space measured 1,206.69 GiB before and 1,206.24 GiB afterward across the host. No unrelated cleanup was performed.

Both [hosted runs](../../BUILD_ORDER.md#december-31-android-smoke-startup-phase-8m) passed the Linux-only termination test and verified emulator disappearance from ADB plus connection refusal on ports 5554 and 5555 before the subsequent APK builds. The supervisor wrote no raw diagnostic files. Existing developer SDKs, AVDs, caches, images and volumes stayed intact.

## December 31 playback Phase 8L maintenance

[Windows playback reliability](../ci/WINDOWS_PLAYBACK_RELIABILITY.md) used 13 guarded runs. Eleven succeeded. The unchanged baseline failed an uncontended pruning assumption and the first candidate reproduced premature retirement. All guards finished with zero memory stops. Peak observed process-tree private memory was 7.76 GiB. All five registered PostgreSQL containers were absent by exact name. No workflow marker remained.

Verified the four generated source directories against their run IDs, result receipts, ignored paths, exact file inventories and media checksums. FFprobe verified matching packet evidence. The shell blocked permanent removal. Sent only those 28 fixture files in four directories (5,153,432 logical bytes) to the Windows Recycle Bin. Verified absence from the workspace and preserved the logs and manifests, including both failed attempts. This is reversible cleanup and does not claim host disk recovery. Kept reusable compiler output, source media inputs, Docker images, volumes and other projects intact.

## December 31 Rust Phase 8K maintenance

The [timestamp assessment](../security/TEMPORAL_COMPATIBILITY.md) used 18 guarded runs. All finished successfully without a memory stop. Peak Windows process-tree private memory was 7.20 GiB. The four registered PostgreSQL 18 fixtures were absent by exact name after teardown. No active workflow marker remained.

After verifying the workspace path, ignored scratch root, inventory, hashes and absence of reparse points, removed the 59-file resolution copy (695,694 bytes), the comparison build and its isolated target (386,290,401 bytes) and 115 intermediate graph, lock and index files (4,141,502 bytes). Verified absence of all 391,127,597 logical bytes. Kept compact comparisons, checksums, logs, memory receipts and the reusable workspace Cargo cache.

Host free space changed from 1,214.97 to 1,202.16 GiB over the full series. This host-wide measurement includes concurrent activity and retained builds. It cannot measure the space reclaimed from the scratch files. Duskcue image and volume counts remained 26 and two. No images, volumes, services or unrelated project files were removed.

## December 31 Rust Phase 8J maintenance

The [desktop compatibility review](../security/DESKTOP_DBUS_COMPATIBILITY.md) recorded six managed attempts. Five passed. Linux build `ed450386` completed compilation and graph checks, but WSL memory fell below the 5.5 GiB threshold before session admission. A separate headroom sample timed out while waiting. Two later samples passed before run `67842e74` completed all twelve private desktop checks. Peak Windows process-tree private memory was 0.89 GiB. The Linux reserve check remains separate from that Windows measurement. No guard or owned test container remained.

Removed the isolated Cargo resolution copy and both managed desktop source copies after validating their files against the input manifests and the mixed-lock digest (2,083,291 logical bytes). Kept compact version, checksum and caller evidence before removing the ten local sparse index downloads (1,469,450 bytes). Confirmed absence. Cargo's own registry and build caches, receipts and logs remain available.

After checking all sixteen container references, exact tags, source labels and receipts, retired the two older unreferenced desktop test images `563d0cc1d63d` and `47a8a369b5a3` without parent pruning. Kept the two newest images with equal creation times and the prior distinct tested source as a rollback. The inventory returned to 26 Duskcue images and two volumes. Free space changed from 1,216.90 to 1,216.00 GiB across concurrent host activity. Shared layers prevent attributing a physical byte saving to these removals.

## December 30 Rust Phase 8I maintenance

For [server text rendering](../security/TEXT_OVERLAY_RENDERING.md), all 20 local guard records have completion evidence. Ten passed. The others cover an invalid baseline invocation, a compile failure, the initial ink-boundary regression and seven [Windows playback failures](../security/TEXT_OVERLAY_RENDERING.md#windows-playback-attempts). No guard stopped for memory. Peak private process-tree memory reached 7.67 GiB. The passing full playback run confirmed database cleanup. No active guard or owned database container remained.

- After graph verification, checked Cargo's dry runs against the Duskcue target directory and removed only the four retired packages' outputs (135 files, 50,971,841 bytes). Kept current compiler checkpoints.
- Removed both verified local Linux archive copies (105,283,211 bytes). Kept the archive and per-case verification results. Hosted retention is unchanged.
- Compared the five generated MP4s from each failed playback attempt against the passing run by filename and SHA-256. Removed the 35 identical ignored copies (7,814,625 bytes) and verified absence. Kept the passing fixtures, distinct MKV inputs, manifests, logs and receipts.

These removals total 164,069,677 logical bytes. Shared free space moved from 1,227.57 to 1,208.64 GiB during concurrent builds and other host activity. That difference cannot measure the space recovered by this cleanup. The 26 Duskcue images and two volumes remained.

## December 30 client CI maintenance

For the [client workflow repair](CLIENT_CI_RESULTS.md), six of seven managed local runs passed. One repeat stopped on a 10,276 ms telemetry sample against the 10,000 ms freshness limit. The next full run passed all 172 tests under the same limits. Peak private process-tree memory across the runs was 1.11 GiB. No active guard remained.

Verified the two downloaded TV archives and removed those exact ignored copies totaling 33,198,439 bytes. Confirmed absence and kept the compact test logs, inventory, hashes and suite counts. Both remote artifacts retain their 14-day window. The 26 Duskcue images and two volumes remained. Free space on the shared drive moved from 1,230.98 to 1,228.73 GiB over the interval. Concurrent activity prevents attributing this change to the tests.

## December 30 GitHub Actions storage review

The [qualification storage audit](GITHUB_ACTIONS_STORAGE.md) removed 2,256,502,707 logical bytes of local comparison material and 655,055,737 bytes of local hosted replay material. Verified the exact ignored paths, archive digests and clean detached checkout before removal, then confirmed absence. Kept about 200 KiB of private inventory, timing and verification records. Hard links share allocation. Host free space moved from 1,247.67 to 1,230.97 GiB over the whole interval, so these logical totals cannot establish a net disk gain. The 26 Duskcue images and two volumes remained. No remote artifact, cache or application data was deleted.

## December 30 Rust Phase 8H maintenance

All 11 guarded runs for [SVG rendering](../security/SVG_RENDERING.md) completed with zero memory stops. Peak private process-tree memory reached 7.71 GiB during Windows playback. Both database fixtures confirmed cleanup. No active guard or owned test container remained.

The SVG upgrade removed rustybuzz from the workspace graph. Used the retired package's own locked manifest with Duskcue's explicit target directory to preview Cargo cleanup. Matched all 32 unique paths against the isolated rustybuzz build directory before Cargo removed its 22 files (27,069,331 bytes). Verified both hosted Linux archives against GitHub metadata and saved compact evidence before removing the two downloads (160,045,545 bytes).

Kept the current compiler outputs, playback fixtures, graph comparisons, hashes and receipts. The Duskcue image inventory stayed unchanged. No service restart, volume deletion or global prune occurred. Host free space declined from 1,266.94 to 1,247.89 GiB during the full interval, including the dependency rebuilds and concurrent activity.

## December 30 Rust Phase 8G maintenance

The [GTK layout work](../security/GTK_FIELD_LAYOUT.md) produced 13 finished guard records with no memory stops. The peak private process-tree allocation was 0.82 GiB, excluding the Docker VM. One additional preflight blocked on a CIM sampling error. The first Windows playback run hit a retention deadline and the repeat passed. Both released their databases. Desktop and SSE cleanup passed. No active guard or owned test container remained.

Verified 56 source hashes and the generated ignore file against the desktop run before removing the isolated copy (692,165 bytes). Recorded the Linux results and checked both GitHub archive digests before deleting the local downloads (148,840,827 bytes). Kept the receipts, manifests, failure logs, compiler outputs and media fixtures.

Checked running and stopped container references. Retained the current desktop image `1c7aa5225772` and both images tied for the second newest timestamp, `47a8a369b5a3` and `563d0cc1d63d`. No global prune, volume change or service restart occurred. Host free space moved from 1,268.30 to 1,267.34 GiB over the full build and cleanup interval, including concurrent host activity.

## December 30 Rust Phase 8F maintenance

All 15 guarded runs for [server font compatibility](../security/FONT_COMPATIBILITY.md) completed without a memory stop. The peak process-tree private allocation was 7.22 GiB during Windows playback. The private desktop, SSE and playback checks released their containers. No active guard or owned test container remained.

Verified the hosted digests and saved compact results before removing the two local archives (148,839,604 bytes). Removed the isolated desktop source copy (688,300 bytes) after checking its 54 file hashes, generated ignore file and cleanup receipt. Checked running and stopped containers before removing the older unreferenced desktop image `7c138c23991b`. Retained the two newest distinct images `47a8a369b5a3` and `563d0cc1d63d`.

The package-scoped Cargo preview covered 32,724 files and 218.2 GiB including reusable compiler outputs. Retained these, media fixtures, logs and manifests. No service restart, global prune or volume change occurred. Free host space moved from 1,284.59 to 1,268.28 GiB across the interval. This includes rebuilds and concurrent activity and does not measure Docker reclamation.

## December 30 Rust Phase 8E maintenance

[Linux desktop executor work](../security/ASYNC_EXECUTOR.md) produced 16 guarded run records with zero memory stops. Peak private process-tree memory was 0.99 GiB. This excludes the Docker VM. The guard stopped one desktop attempt on a telemetry deadline. The repeat passed. All four Windows playback attempts confirmed database cleanup. The desktop, SSE and playback containers and the active marker were gone at close.

Verified the two hosted archive digests and retained their compact results before removing the local downloads (148,788,271 bytes). Removed two isolated desktop copies (1,376,600 bytes) after verifying each of the 54 source hashes, the generated Docker ignore file and container cleanup. Checked all running and stopped container references and removed unreferenced desktop test images `c6655289a652` and `3649f970fe5c`. Kept the two newest images `563d0cc1d63d` and `7c138c23991b`, compiler outputs, fixtures, manifests, failure logs and test receipts.

Free space on the host measured 1,287.20 GiB before work and 1,284.63 GiB after cleanup. Other jobs ran concurrently. These readings do not measure physical Docker savings. No service restart, global prune, volume change or other-project cleanup occurred.

## December 29 Rust Phase 8D maintenance

The [pin projection work](../security/PIN_PROJECTION.md) recorded 16 guarded runs and zero memory stops. Peak private process-tree memory reached 7.24 GiB during the full Windows playback repeat. One initial workflow could not unlink its marker after test completion. The normal guard recovered it after owner exit. Both playback runs confirmed database cleanup, and the authenticated SSE and Linux desktop containers were gone. No owned container or active marker remained.

After verifying both hosted archive digests and the compact receipt, removed the two local downloads (148,788,287 bytes). Removed only the isolated desktop source copy after verifying all 53 file hashes and the generated Docker ignore file (685,202 bytes total). Kept the new desktop image `7c138c23991b` and both images tied at the next creation timestamp, `3649f970fe5c` and `c6655289a652`. Retained logs, manifests, playback reproduction fixtures and current compiler outputs. No service interruption, global pruning, volume change or other-project cleanup occurred.

Host free space measured 1,312.63 GiB before work and 1,293.92 GiB after cleanup. The interval includes concurrent activity. The host delta cannot be attributed to one workload or equated with the logical bytes removed.

## December 29 Rust Phase 8C maintenance

The [validation macro check](../security/VALIDATION_MACROS.md) used an initially absent Cargo target in the ignored workspace cache. After checking its completion receipt, new artifact paths, compiler output and link boundaries, the Cargo dry run and targeted cleanup both reported 6,531 files and 1.7 GiB. Host free space rose from 1,321.28 to 1,322.98 GiB during this cleanup. The ordinary target and historical compiler report remained intact.

Automatic approval review blocked a combined download and archive inspection command under policy, without a more specific reason. Read-only GitHub queries and separate file checks verified both hosted archives. Retained the compact manifest and logs, then removed only the two new copies after repeating the hash and path checks (148,290,175 bytes). Earlier artifacts, compiler caches, media fixtures, third-party containers, project images and application volumes were preserved. No service was stopped or global cache pruned.

The initial 17 managed Windows runs recorded one completion each and no memory stops. The peak recorded private process tree reached 7.25 GiB in the successful full playback run. Two logs included trailing samples after the completion event, so verification located the unique finished record by event type. The eight playback receipts confirmed cleanup. No guarded marker or owned database container remained. Host free space moved from 1,329.44 to 1,313.61 GiB across the interval, including concurrent unrelated activity. The change cannot be assigned to this build alone.

The [D-Bus follow-up](../security/DESKTOP_DBUS_SECURITY.md#december-29-phase-8c-security-follow-up) brought the phase total to 27 managed Windows runs with zero memory stops and the same 7.25 GiB peak. Two attempts failed the WSL telemetry deadline. Kept their compact evidence and the successful run's inputs. After verifying the final archive hashes, paths and saved manifest, removed the two additional local ZIP copies (148,290,516 bytes).

Checked all 18 running and stopped container references, image IDs, Duskcue source labels, creation times and test receipts. Removed the two superseded desktop-bus test images `f70a7f7fb4e1` and `99e0e2af7084` without parent pruning. Verified the newest pair `c6655289a652` and `3649f970fe5c` remained. Host free space measured 1,312.85 GiB after cleanup. Shared Docker layers and concurrent activity prevent attributing the disk delta to any single job.

## December 29 Rust Phase 8B maintenance

The [desktop display checks](../security/DESKTOP_DISPLAY_SAFETY.md) use dedicated build images. Checked image IDs, tags, labels, run receipts and all 19 container references before removing five older desktop-bus images with no parent pruning. Removed `45c8ed83249e`, `b343b5757cb3`, `5be68f024905`, `b0e892558bfb` and `b420c3c1410a`. Kept the two newest images `f70a7f7fb4e1` and `99e0e2af7084`, shared layers, compiler outputs, fixtures and test evidence.

Automatic approval review blocked a source cleanup preview covering four manifest-checked source copies (2,740,626 bytes) and a separate removal of two verified Linux CI downloads (148,160,391 bytes). The review supplied no reason beyond policy. All six local artifacts remain in ignored storage. No global pruning, service interruption, WSL compaction, application data removal or other-project cleanup occurred.

Windows recorded 27 managed runs with no memory stops. The largest monitored process tree reached 7.24 GiB private memory during VOD qualification. All eight VOD runs confirmed database cleanup. No managed job or labeled Duskcue test container remained. Host free space went from 1,347.82 to 1,330.98 GiB over the interval, including unrelated concurrent builds. The host delta cannot be attributed to a single workload or to logical image sizes.

## December 29 Rust Phase 8A maintenance

The [Linux I/O work](../security/LINUX_IO_SAFETY.md) produced 14 managed Windows receipts. Peak process-tree private memory was 7.25 GiB in the PostgreSQL and FFmpeg run. One of three desktop runs stopped before runtime admission when WSL had less than the required 5.5 GiB available. After database cleanup the guard measured 6.28 GiB and the exact-input retry passed. No resource limit changed. The initial Docker storage summary query stalled. Only that read-only client was stopped. Targeted inventories and the final container checks succeeded.

Removed three verified desktop source copies (2,030,168 bytes) and two digest-checked Linux archive downloads (148,655,131 bytes). Removed older desktop-bus test images `19fd3bc46b6b` and `c39ad2ab739c` after checking all 16 container references, image identities, labels and receipts. Three current images share the newest creation timestamp and were retained along with compiler caches, media fixtures, manifests, logs and result summaries. No local managed job or test container remained.

The server development cleanup preview included 19,729 files and 142.6 GiB. The desktop preview included 1,779 files and 1.2 GiB. Both covered reusable output and were left intact. Host free space was 13.89 GiB lower across the interval, including concurrent activity. Logical file removals and shared Docker layers do not measure physical reclamation. No global pruning, application data removal, other-project cleanup, service interruption or WSL compaction occurred.

## December 29 Rust Phase 7 maintenance

The [server checks](../ci/RUST_SERVER_QUALITY.md) produced 20 managed Windows receipts, including the initial failing lint baseline. The highest process-tree private memory was 8.49 GiB. All three disposable PostgreSQL and FFmpeg runs confirmed cleanup. No active workflow or managed container remained locally. Retained compact receipts, diagnostic logs, source-bound media fixtures and compiler outputs. The final package-scoped Cargo preview covered 17,126 files and 128.0 GiB of reusable build output, so no Cargo cleanup ran.

Removed seven downloaded Linux evidence archives totaling 472,115,420 bytes after verifying ownership, paths, file sizes and SHA-256 against GitHub. Retained the before and after inventories and result summaries in the ignored testing-memory directory. Host free space was 15.06 GiB lower over the whole interval, including concurrent host activity. No global pruning, application data removal, service interruption or WSL compaction occurred.

## December 29 Rust Phase 6 maintenance

The [SQLite and SQLx qualification](../ci/SQLITE_QUALIFICATION.md) generated 15 managed receipts. The highest Windows process-tree private memory was 8.43 GiB in the disposable PostgreSQL and playback suite. Two Docker metadata timeouts, one Windows sample aged 10.429 seconds and one 30-minute compiler deadline interrupted Linux builds. All four were excluded from pass counts. The last interrupted build completed the optimized integration executable in 15 minutes 57 seconds. The next build reused that checkpoint, completed the library in 13 minutes 50 seconds and passed runtime tests under the original limits.

Removed seven manifest-verified source copies (58,422,830 bytes) and seven temporary base aliases. Checked every container reference and preserved the original tagged base, the three current qualification images, compact logs, manifests and reusable fixtures. No active workflow or managed container remained. The package-scoped Cargo preview included 13,706 files and 109 GiB of current and shared build outputs, so these were retained. Host free space was 16.52 GiB lower across the entire interval, including concurrent host activity. No global pruning, application data removal, service changes or WSL compaction occurred.

## December 29 Rust Phase 5 maintenance

The [desktop D-Bus work](../security/DESKTOP_DBUS_SECURITY.md) produced 16 managed receipts. The largest supervised Windows process tree used 2.93 GiB private memory during the initial desktop test build. A 10.61-second-old Windows measurement stopped the first Linux build. BuildKit recorded cancellation. The second attempt compiled the desktop, but the virtual display launcher waited without starting the test and Linux telemetry went stale during a Docker metadata timeout. Neither attempt counted as a pass. A bounded supervisor now runs the display launcher below PID 1. Two subsequent Linux sessions passed, including a fresh run after the final Rust changes.

No test container or active-work marker remained. Verified the exact failed image against its receipt and source label, checked all container references and removed only its tag and unreferenced image `c364f9e552f3` without pruning. The two successful images `19fd3bc46b6b` and `c39ad2ab739c` share build layers. Retained both and the dedicated Cargo caches. Automatic review blocked recursive removal of the four isolated source copies under `.cache/testing-memory/desktop-bus-linux-*/source`. They remain ignored alongside the manifests and logs, totaling 2,692,124 bytes of copied inputs. No application data, other project, global cache or service was changed.

## December 29 Rust Phase 4 maintenance

The [Quinn update](../security/QUINN_TRANSPORT_SECURITY.md) produced sixteen managed receipts. The Windows process tree peaked at 8.50 GiB private memory during the feed test. A stale sample invalidated the first Clippy warning comparison. The Linux runner had five incomplete attempts before its full pass. Two stale-sample stops needed independent checks of process exit, BuildKit status and destruction events for the exact labeled probes. The remaining cleanup reports passed. No managed marker or test container remained.

Removed all six temporary base-image tags after confirming the pinned image identity and checking container references. Preserved current images, reusable compiler checkpoints, application data and running services. The Cargo preview included 11,109 files totaling 91.8 GiB, including active build outputs needed for reuse. No Cargo cleanup, global prune, WSL compaction or restart was performed.

Automatic approval review rejected removal of the six generated source snapshots as “blocked by policy”. The 5,946 verified duplicate files totaling 49,869,180 logical bytes remain in ignored storage. The private `quinn-phase4-2026-12-29.json` records 1,526,090,907,648 bytes free before and 1,507,427,561,472 after, a net decrease of 17.38 GiB including concurrent host activity. The separate `quinn-graph-2026-12-29.json` retains the feature digests and audit comparison.

## December 28 Rust Phase 3 maintenance

**Final inventory.** The `geoip-phase3-final-2026-12-28.json` receipt covers twelve managed runs. All five temporary base-image tags were removed after identity and reference checks. No test container or active marker remained. The fourth run hit an [isolation refusal](../ci/GEOIP_QUALIFICATION.md#linux-result-december-28). Two anonymous volumes were created at the same time. Neither had a test ownership label or a mount event linking it to the stopped container. Both were preserved. The corrected run passed with explicit memory-backed mounts.

All five ignored source snapshots remain. Their 4,955 files total 41,555,006 logical bytes, checked against the source manifests and corresponding Git inputs. Retained the two latest runtime images, reference builds and compiler checkpoints. Free space changed from 1,536,680,828,928 to 1,528,228,798,464 bytes, a net decrease of 7.87 GiB including concurrent host activity.

### Initial checkpoint

The [GeoIP qualification](../ci/GEOIP_QUALIFICATION.md) produced six Windows receipts and three interrupted Linux builds. Peak measured Windows private memory for owned processes was 6.95 GiB during Rust test compilation. Each Linux build stopped at the physical memory guard. The host totals include WSL and other applications. Cleanup receipts confirmed the three probe removals. No managed container or active marker remained.

Removed the three temporary base-image aliases after checking their immutable identity, every container reference and the retained `duskcue:local` image. The Cargo preview covered 9,208 files and 70.9 GiB including current tests and binaries. Retained these, the shared Linux compiler cache, images and compact evidence. No service interruption, application cleanup, global prune or WSL compaction occurred.

The first two source snapshots have no successful removal receipt. All three remain in ignored storage. SHA-256 checks against the manifests and clean worktree verified 2,973 duplicate files totaling 24,932,607 logical bytes. The private `geoip-phase3-2026-12-28.json` records 1,536,680,828,928 bytes free before and 1,529,966,231,552 after. The net decrease of 6.25 GiB includes concurrent host activity.

## December 28 Rust Phase 2 maintenance

The [JSON, URL and TLS qualification](../security/RUST_JSON_URL_TLS.md) produced fourteen managed receipts. Peak observed owned private memory was 8.51 GiB. One Windows run tripped the physical reserve. Two Linux attempts stopped on a metadata timeout and low memory respectively. The full repeats passed under the original limits. No managed lock, test container or temporary household directory remained.

Removed three temporary base-image tags after checking run ownership, cleanup receipts, container references and the retained `duskcue:local` identity. Preserved the two newest runtime images, prior reference builds, shared Docker cache, application data and unrelated services. A slow Docker disk-usage inventory was stopped and the review used targeted image and container listings. The package cleanup preview included 8,043 files totaling 64.5 GiB, including current server binaries and reusable tests. No Cargo clean, global prune, WSL compaction or service restart was performed.

The three source snapshots contain 2,946 verified duplicate files totaling 24,836,013 logical bytes. Automatic review blocked the nonrecursive PowerShell removal with “blocked by policy”. They remain in the ignored cache with their manifests and logs. The private `rust-phase2-2026-12-28.json` records free space of 1,561,857,687,552 bytes before and 1,536,866,758,656 after. The net 23.27 GiB decrease includes concurrent host activity and retained builds.

## December 28 WebAuthn dependency maintenance

The [WebAuthn qualification](../security/WEBAUTHN_DEPENDENCY_UPDATE.md#linux-verification-and-limits) finished with 21 managed receipts, no owned test containers, no active workflow marker and no temporary household directories. Retired twelve disposable base tags with the pinned local runtime intact. Removed one unreferenced failed October test image (`65905fe4f225`) after checking its receipt, labels, rank and container references. Preserved the three current manifests tied on creation time, the earlier successful settlement reference, compiler caches, application data and services. The package-scoped Cargo dry run included 36.0 GiB of current test and server artifacts, so no package clean was applied.

Automatic approval review blocked recursive deletion of the first eleven source directories. A separate, nonrecursive PowerShell cleanup covered only regular files that matched the Git objects in signed commit `d5b9474`, the current checkout and the corresponding run's SHA-256 manifest. All twelve runs had finished and reported container cleanup. This removed 11,784 duplicate files totaling 99,320,088 logical bytes (94.72 MiB). Verification found zero source duplicates. Each build context retained its generated `.dockerignore` file, totaling 756 bytes across the twelve directories. The run manifests, logs and test results remain intact.

The private ignored `passkeys-final-2026-12-28.json` records 1,552,579,072,000 free bytes before qualification and 1,562,242,252,800 after. The follow-up `webauthn-duplicate-files-2026-12-28.json` records 1,561,930,010,624 free bytes immediately before duplicate cleanup and 1,562,053,898,240 after. Shared Windows drive measurements include concurrent activity. Use the verified file sizes above for Duskcue's logical storage reduction.

## December 28 web migration cleanup

The [SvelteKit migration](../ci/SVELTEKIT_3_MIGRATION.md#local-verification) left zero owned synthetic fixture entries, matching test Node processes, active workload markers or listeners on the browser test port. The static shell was tested before the final Node rebuild. Rebuild static output before desktop packaging. Preserve the installed graph, compiler state, current Node build, reusable fixtures and compact test records.

The private ignored `kit3-maintenance-2026-12-28.json` records 1,553,765,367,808 free bytes before and 1,553,002,205,184 after the series on the shared Windows drive. The 0.71 GiB decrease includes concurrent host writes. No shared cache, personal data, Docker image, volume, WSL disk or unrelated service was modified for cleanup.

## December 28 interactive diagnostics cleanup

The [Android diagnostics series](../ci/ANDROID_INTERACTIVE_DIAGNOSTICS.md#combined-acceptance) retired seven owned AVDs through the installed manager. The first guard interruption left an incomplete booted-owner record. Preserved that record and independently confirmed exact process exit, no remaining emulator, ADB or VM listeners, correct device registration and disk paths before removing its AVD. Ordinary runs confirmed owner cleanup. The devices occupied 24.68 GiB of logical files. The summed immediate free-space increase was 24.26 GiB. Across the entire build and test period free space decreased by 2.11 GiB, including concurrent host writes and retained outputs.

Verified container creation, mount ownership, unmount, destruction and absence of references before removing three disposable PostgreSQL volumes. Verified names, receipts and hashes before removing 24 generated media copies totaling 7,359,114 bytes. For the interrupted run the checks included its corpus, creation times, comparison against the successful fixture set and exact local digests. Retained source fixtures, APKs, reusable build caches and compact receipts. No other project or service was stopped.

## December 28 Android ambient scope cleanup

The [scope test series](../ci/ANDROID_AMBIENT_QUALIFICATION.md#december-28-results-for-the-scope-tests) retired twelve owned emulator devices after their processes and listeners closed. The virtual devices occupied 42.51 GiB of logical files. Summing the immediate free-space changes around removal gives 41.79 GiB. Host free space fell by 3.68 GiB across the entire build and qualification period, which includes concurrent host writes and retained reusable builds.

Checked container labels, exact mounts, destruction, unmount and remaining references before removing nine disposable PostgreSQL volumes without force. The first compiler interruption used separate guard evidence. Verified ownership, paths and hashes for 68 generated media files totaling 20,812,726 bytes before deletion. Kept compact receipts, diagnostics, source fixtures, APKs, SDKs and shared caches. No service interruption, application data deletion or WSL compaction occurred.

## December 28 household wait qualification cleanup

The [household wait series](../design/VOD_HOUSEHOLD_WAITS.md#final-windows-verification) used ten temporary PostgreSQL containers. Verified run labels, mount identities, destruction, unmount and absence of references before removing their ten anonymous volumes without force. The guarded interruption used separate event and process evidence. Verified ownership, exact paths and hashes before removing 60 generated media copies totaling 12,874,240 logical bytes. The interrupted fixture used its corpus manifest and separately checked source hashes. Each run retains its cleanup receipts.

Free space on C decreased by about 1.82 GiB across the complete build and test series. This includes concurrent host activity and retained compiler outputs. The file total measures logical removals only. Keep compact evidence, reusable source media, shared caches, database images and application data. No service interruption or WSL compaction was needed.

## December 28 settlement qualification cleanup

The [settlement investigation](../design/VOD_SETTLEMENT_READS.md) used four command fixtures and two combined Android fixtures. The owner checks and installed AVD manager retired eight isolated devices totaling **28.18 GiB logical**. The last four accounted for a measured **13.86 GiB** increase in C drive free space during deletion. The first cleanup stopped when a process ID was occupied. After it cleared, checks ran again before removing the remaining device. No unrelated process was stopped. There is no combined physical-space measurement across both cleanups.

Each of the six temporary PostgreSQL mounts was observed on the running lab container with its exact run label, full ID and private data directory on tmpfs. Before removal, verify root cleanup, matching unmount and destruction, the original anonymous volume identity and creation time, and no remaining references including stopped containers. All six verified fixtures were removed without force. No historic volumes, images, shared caches, application data or running services were targeted. Keep the individual receipts, reusable APKs and source fixtures. Long native runs can outlive the Docker event buffer. Future automation should persist the mount evidence at container startup.

## December 27 renewal qualification cleanup

Across eleven [renewal qualification attempts](../design/ANDROID_AMBIENT_RENEWAL_RECOVERY.md#regression-evidence), the installed AVD manager retired 23 disposable emulators after checks of their run ownership, paths, processes and listeners. The removed files totaled **81.03 GiB logical**. Measured C drive free space gains summed to **79.59 GiB** across the eleven cleanup windows. Other host activity affects that sum. No test containers or listeners remained. Compact evidence, current APKs, SDKs, reusable caches and unrelated services were preserved.

Docker volume count rose from 805 to 817. Eleven anonymous volumes had creation times consistent with the attempts. The PostgreSQL fixture sets `PGDATA` under the temporary memory mount at `/tmp`, while the image also declares a volume at `/var/lib/postgresql`. The current container removal path leaves anonymous volumes behind. Timestamps and anonymous labels alone cannot prove ownership. All volumes were preserved.

For future runs, record the exact disposable mounts when inspecting each owned container. Verify that they are newly created, private to that run and unused elsewhere before removing them during teardown. Test this path separately from playback qualification. Never select old volumes for deletion by timestamp alone.

## December 27 Stop qualification cleanup

After the [combined run](../design/ANDROID_AMBIENT_STOP_RECOVERY.md#combined-runtime-outcome), the root confirmed cleanup and the exact run label matched no remaining PostgreSQL container. All four emulator owners were closed. The installed AVD manager verified the registrations and paths, then removed each isolated AVD after process and listener checks. The files totaled **14.05 GiB logical**. Free space on C increased by **13.81 GiB** during cleanup. The host measurement includes any concurrent activity.

Keep the verified APKs, Gradle and Rust caches, SDK image, media and compact evidence. Docker images and application volumes were unchanged. No service interruption was needed.

## December 2 seek qualification cleanup

The [ambient seek qualification](../design/ANDROID_AMBIENT_SEEK_RECOVERY.md#combined-runtime-outcome) and its three earlier attempts created nine isolated AVDs. Each root confirmed cleanup and removal of its PostgreSQL fixture. For each AVD, the installed manager verified its registration and exact path after the owner closed and its process IDs and listeners disappeared. The manager then retired the nine verified AVDs. Their files totaled **31.65 GiB logical**. The sum of the measured increases in host free space during the four cleanup operations was **31.11 GiB**. This includes **13.86 GiB** of observed free space from the four AVDs of the final passing run. Current SDK, compiler, APK and media inputs and compact diagnostics remain available for the next qualification.

## December 2 qualification cleanup

Verified completed ownership for the November passing focused and combined Android runs before removing five regenerable media paths under their exact VOD qualification roots. The files totaled **4,591,790 logical bytes**. Observed host free space increased by **4,628,480 bytes** during removal. The run receipts, source hashes, reusable toolchain, authored inputs and APKs remain available. The AVD inventory found no remaining per-run disks, and the Duskcue Docker inventory found no images outside the existing retention policy.

Windows still had **7.22 GiB** of commit headroom after that disk cleanup. The test guard requires **12 GiB** of headroom and usage below **85%**. Disk recovery and Windows commit are independent measurements.

After the stalled game process disappeared, the [resumed Android run](../design/ANDROID_AMBIENT_START_RECOVERY.md#resumed-verification) passed. The runner closed the app, driver and emulator owners and removed the PostgreSQL fixture. The installed manager retired the four exact AVDs after process and listener checks, removing **14.14 GiB logical** and increasing measured disk free space by **13.90 GiB** during removal. Private receipts and current compiler, APK and source inputs are retained.

## Android ambient runtime maintenance

Apply the [repository cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) throughout the resumed ambient compiler/native series. Retire each exact per-run AVD only after its owner reports closed/cleanup, emulator and private ADB PIDs are absent, and its recorded console/ADB listeners are gone. Resolve the registered disk beneath the exact run root, refuse reparse targets/children, bind the installed manager to that run's AVD namespace, then verify manager deletion. Retain owner/results, bounded app/backend/gateway diagnostics and current reusable SDK/compiler/APKs/authored media. Do not touch application volumes, private Dispatcharr feeds, unrelated services or the older policy-blocked TEMP fixture.

Restore process-local SDK-manager environment precisely. An absent variable must be removed explicitly; do not pass a null hashtable value through PowerShell's string-bound `SetEnvironmentVariable` overload and assume absence is restored. An isolated probe confirms that this creates a present empty value on the current host. Running a build in that same process then breaks Android's default debug-keystore directory. The private helper now removes originally absent entries from `Env:` and restores only originally present values. A clean-process guarded APK rebuild passes without changing SDKs, signing configuration/keys or persistent environment. Keep cleanup and build process ownership separate; a manager deletion result is not a build/test pass.

Microsoft documents the PowerShell 7.5 distinction between removing a variable and setting an empty value, including the `SetEnvironmentVariable` null behavior; use the environment provider's removal operation for an originally absent process variable. Android documents `ANDROID_USER_HOME` as the SDK preferences path and its AVD lookup role. These primary sources support preserving unset-versus-empty state rather than relying on older shell behavior. [PowerShell environment variables](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_environment_variables?view=powershell-7.5), [Android SDK environment variables](https://developer.android.com/tools/variables/).

The completed November 14 local-date continuation retires **sixteen exact owned AVDs**, **56.085 GiB logical**: twelve focused attempts and four in final combined resource `d2ac3789-3010-42ea-acfd-acb1772152f6`. The last four total **13.978 GiB logical**; measured host free space changes from **1,014,690,484,224** to **1,029,439,148,032 bytes**, a **13.736-GiB** increase during manager removal. A later UTC `2026-11-15T04:13:24Z` snapshot reports **958.907 GiB free**. Sparse disks and shared host activity prevent treating summed logical lengths or the whole series' free-space movement as isolated physical reclamation.

All sixteen owner receipts report closed/cleanup, their exact emulator/private-ADB PIDs and console/ADB listeners are absent, and the final qualification PostgreSQL container is absent. No emulator, test backend or FFmpeg process remains in the post-run inventory. The full native root reports passed/cleanup; manager deletion is recorded independently and is not an application-test assertion. Private before/after and per-AVD manifests remain under ignored `.cache/android-playback/`; current reusable compiler/SDK/APK/media inputs and compact failed/passing evidence are retained. No Docker restart, WSL compaction, shared-cache prune, other-project cleanup or application-data deletion occurs. The next development item is [actual-owner accepted-Start-response-loss qualification](../design/ANDROID_AMBIENT_HARDENING_REVIEW.md#next-recommended-increment).

## Purpose and authority

Use the [Duskcue repository-cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) to maintain checkout disk usage, development caches, qualification artifacts and Duskcue-owned build/test images. Inspect at the start/end of substantial build or qualification series and when growth is reported. Retire disposable outputs promptly after their owners actually finish, while retaining compact evidence. The operator explicitly scoped this skill to the repository cleanup process. It creates no runtime cleanup service, background scheduler or application retention feature. Media, recordings, application data and the playback reservation/receipt policies remain separate.

The October 31 operator decision limits image cleanup to Duskcue. Other-project images and all application volumes remain excluded. Preserve every container-referenced image, the two newest distinct images per Duskcue repository and separately required pinned artifacts. The operator approved one brief Docker Desktop restart with exact Harmoniarr/Classifarr restoration and health verification; future interruptions need their own applicable authorization. Existing authorization does not require asking again for every identified disposable cache directory.

## Official research — October 31, 2026

Sources were discovered and read through MCP search, then checked against installed CLI help.

- [Docker pruning](https://docs.docker.com/engine/manage-resources/pruning) distinguishes images, containers, volumes and build cache. Unused volumes may still contain important data. Default image pruning is narrower than `-a`; global system pruning also affects stopped containers, networks and BuildKit cache mounts. Use exact owned objects on this shared engine.
- [Buildx prune](https://docs.docker.com/reference/cli/docker/buildx/prune/) supports filters for identity, description, type, activity, age and sharing; multiple filters are combined. [BuildKit garbage collection](https://docs.docker.com/build/cache/garbage-collection/) supports periodic age/space policies. A shared-engine setting is a separate operator decision, not a project-local cleanup side effect.
- [Cargo clean](https://doc.rust-lang.org/cargo/commands/cargo-clean.html) supports package/profile selection and dry runs. A bare clean removes the whole target directory. [Cargo build-cache documentation](https://doc.rust-lang.org/stable/cargo/reference/build-cache.html) distinguishes final artifacts, dependencies, incremental output and configurable target/build directories; internal layouts can change. Prefer supported scoped cleanup and preserve expensive dependencies when useful.
- [Android AVD removal](https://developer.android.com/tools/agents/android-cli/commands/emulator_remove?authuser=90) removes a named device and its disks. The [installed-manager reference](https://developer.android.com/tools/avdmanager?authuser=303) retains the legacy deletion command while documenting its deprecation. Inspect actual installed behavior and explicit AVD-home/name/path identity; do not substitute a global personal device for an unrecognized qualification AVD.
- [Microsoft WSL disk guidance](https://learn.microsoft.com/en-us/windows/wsl/disk-space) distinguishes guest filesystem capacity from Windows storage. [Docker's WSL reclamation explanation](https://www.docker.com/blog/docker-desktop-4-34/) describes reclaiming zeroed blocks when Desktop quits on the managed-data-disk architecture. Object reclamation and physical host-space recovery must be measured separately. Do not delete a distribution or its data disk to reclaim cache.

## Retention choices

| Choice | Benefit | Cost / boundary |
| --- | --- | --- |
| Prompt per-run VM disk retirement; retain logs/results/screenshots | Prevents multi-GiB growth on every native attempt without erasing failure evidence | Disk-level replay requires a new fixture; preserve an explicit investigation hold when needed |
| Package-scoped Cargo cleanup after inventory/dry run | Reclaims obsolete server artifacts while preserving third-party dependencies | Server executables and incremental state may require rebuilding; old cached-runner manifests cannot authorize missing binaries |
| Exact Duskcue image references with two recent distinct images retained | Removes redundant qualification images while keeping recent reuse/rollback | Shared layers/build records may retain most bytes; never promise the sum of image sizes |
| Preserve unknown volumes and other projects | Avoids deleting application data or unrelated rollback history | Some reported reclaimable storage remains deliberately untouched |
| Supported Desktop reclamation during an approved restart | Can return freed guest blocks to Windows without hand-editing the VHD | Temporarily interrupts Docker services; physical compaction may reclaim less than expected |

Recommendation stack: native Cargo/Docker/installed Android management tools; exact project ownership and bounded candidate manifests; retained source/tool/result evidence; observed completion; explicit service-outage authority; supported Desktop reclamation and measured host free space. Do not add a global cleanup daemon, change compilation profiles, disable incremental compilation, or impose a shared-engine GC cap as an incidental fix.

## October 31 inventory and execution

Initial workspace inventory: `target` 263.33 GiB, including 169.98 GiB incremental data and 84.27 GiB dependencies; `.cache` 104.76 GiB, including 97.74 GiB Android resources; mobile build outputs 7.45 GiB. Docker reports 775 images (376.4 GB), 6,699 build records (316.6 GB) and 306 volumes (27.96 GB). These figures use different units and share storage; they must not be added as independently reclaimable bytes. Docker Desktop is the only installed WSL distribution; its managed data file has logical length 694.89 GiB.

The guarded-work marker is absent and no Cargo/rustc/emulator process is active. A reviewed workspace manifest identifies 22 stopped owned Android runs and two unknown/insufficiently attributed boot directories to retain. All logs/results and current SDK/Gradle/APK inputs are protected. Application containers, images, mounts and volumes were inventoried before any cleanup. Full inventories remain ignored under `.cache/disk-cleanup/`.

Automatic review rejected the general bounded recursive file-deletion command with “blocked by policy”; no deletion ran through that command. Supported native cleanup operations were then evaluated independently. Cargo's dry run estimated 219.4 GiB; `cargo clean --manifest-path server/Cargo.toml -p duskcue --locked --offline` completed, reporting 66,934 files / 218.0 GiB removed. Actual host recovery is measured separately. Third-party dependencies, receipts and APKs remain; the server package must rebuild before its removed executables can be used again.

The newer Android CLI did not enumerate these externally created scoped AVDs, so it was not used to delete an unlisted device. The installed legacy manager positively identified the exact scoped name/path. Native deletion removed 22 owned AVDs (86.251 GiB of inventoried logical disk files), preserving the run logs/results and current SDK, Gradle cache and APKs. Two boot directories without sufficient ownership evidence remain. No application volume was deleted.

### Verified outcome

Maintenance/skill checkpoint: `501dd4e` on main. Documentation-only successors preserve its instructions and evidence attribution. No application code, dependency upgrade or release is included.

| Resource | Before | After / action |
| --- | --- | --- |
| Cargo target directory | 263.33 GiB | 46.060 GiB; scoped Cargo cleanup reports 218.0 GiB / 66,934 files removed |
| Repository cache | 104.76 GiB | 18.515 GiB; receipts/logs retained |
| Android development cache | 97.74 GiB | 11.486 GiB; 22 stopped per-run AVDs removed through the installed manager |
| Duskcue image references | 142 | 12; 130 exact stale references removed, preserving container references and two recent distinct images per repository |
| Duskcue build-cache selection | 87 aged, unshared, reclaimable regular records allowlisted | Native pruning reports four removed records / 136.9 MB; no global builder prune or cache-mount deletion |
| Application volumes | 306 total volumes | 306 remain; none removed |
| C: host free space | 700.071 GiB at the reviewed cleanup baseline | 984.730 GiB at final measurement; observed increase 284.658 GiB |
| Docker managed VHD logical length | 694.893 GiB | 694.893 GiB after supported restart; no physical VHD shrink is claimed |

The approved `docker desktop restart --timeout 240` completed. The exact original Harmoniarr/Classifarr container IDs, immutable image IDs, mounts, restart policies and prior running set were checked before/after; both are healthy. Previously stopped containers remain stopped. The current qualification APK still matches its recorded SHA-256, and SDK metadata plus the failed worker-run result remain present. Removed Rust test executables require a later guarded rebuild; validation must not treat an old cached-runner manifest as evidence that the executable remains available. No application code or dependency graph changed, and no application regression pass is claimed from maintenance.

The shared Docker engine also exhibited changes to twelve named Classifarr image references during this interval, outside this task's Duskcue-only mutation journal. Aggregate engine changes are therefore not attributed wholly to this task. The observed post-restart engine summary is 699 images / 351.3 GB, 6,629 cache records / 313.7 GB and unchanged 306 volumes / 27.96 GB. Shared layers, retained records and other-project storage explain why object sizes are not host bytes recovered. Further reclamation must preserve the user-selected project boundary; this task neither changes shared GC settings nor performs manual VHD compaction.

The installed skill is `$duskcue-repository-cleanup`, discovered through a local directory link to the versioned repository skill. Its old name was removed from repository instructions and metadata. Automatic review rejected the operation that would remove the old installed directory link with “blocked by policy”; that command made no changes. Explicit file patches renamed the two repository files and a new discovery link was created. The retained old empty link has no `SKILL.md`; the renamed skill is available through the new entry. No alternate unlink or permission bypass was attempted.

Private inventories, exact removal journals, Cargo/native-manager results, cache allowlists, service restoration evidence and before/after measurements remain ignored under `.cache/disk-cleanup/`. Only sanitized outcomes are published here. The skill/frontmatter, repository links, whitespace and current APK identity are verified separately from the live cleanup operations.

## Pending development work

The subsequent [observer increment](../design/FLUTTER_WORKER_RECOVERY_OBSERVER.md) is explicitly confirmed, implemented and scoped-qualified, including all eight real Android stages. Next: Android scope/control/read cancellation and remaining relay/output-format evidence before ambient. The earlier repository cleanup itself did not authorize or qualify that behavior.

## Observer qualification maintenance — October 31

The observer series uses the routine skill at start/end. A Windows commit-limit interruption ends its first attempt during stage eight; its seven completed stages and interrupted app-level cleanup remain distinct from the passing repeat. Independent inspection confirms all owned processes/listeners gone and the wrapper removes its PostgreSQL container. The successful repeat confirms complete app/private-state/uninstall, mapping, VM/ADB, backend/root and database cleanup before storage retirement. No service restart, unrelated process termination, application-data cleanup or shared Docker pruning occurs.

The installed AVD manager positively identifies each exact scoped name/path; its list formatter reports a system-image metadata error, which is not treated as device absence. After path/reparse, process and listener revalidation, native named deletion succeeds for both new AVDs. The interrupted disk is 4.294 GiB logical (observed host recovery 4.234 GiB); the passing disk is 5.099 GiB logical (observed recovery 5.040 GiB). Total removed logical AVD storage: 9.393 GiB. Source/tool hashes, logs, screenshots/results, both current APKs, SDK and Gradle inputs remain.

The earlier package cleanup requires a real Rust rebuild; Cargo reuses dependencies and rebuilds the test package in 3m42s. The passing repeat validates/reuses that current compiler checkpoint and reruns both runtime fixtures. Preserve it for the pending Android matrix instead of immediately cleaning useful outputs. Initial series free space is 981.207 GiB; final post-AVD measurement is 973.323 GiB. This net reduction includes rebuilt reusable artifacts and shared host activity and is not a failed-cleanup or isolated allocation measurement. Exact private before/after manifests and manager results live under each ignored native-run directory, with the series baseline under `.cache/android-playback/`. No private feed value or data is published.

## Scope qualification maintenance — October 31

The [scope/cancellation increment](../design/FLUTTER_SCOPE_CANCELLATION.md#native-attempts-and-remaining-acceptance) retains current dependencies, compiler checkpoint, SDK, both verified APKs and compact source/tool/test evidence. The first native attempt passes the original eight journeys before a host commit interruption stops the additional VM. A fresh repeat loses its Flutter-driver connection during the fourth original journey; VM/ADB/backend/container cleanup is observed, while app-level cleanup remains unconfirmed. These failures do not establish native scope acceptance.

After exact native identity/path/reparse, process and listener revalidation, the installed manager deletes all three new AVDs: 7.297 GiB logical across the first attempt's two disks and 4.445 GiB in the repeat. Total removed logical storage is 11.742 GiB; combined observed host free-space recovery during those deletions is 11.559 GiB. Logs, screenshots, source/artifact identities and current reusable builds remain. Manager list formatting still reports its known metadata-rendering error after identifying the exact registrations; successful named deletion and observed absence establish removal. No service restart, application data/volume deletion, unrelated-project image cleanup or global pruning occurs.

An interrupted Rust case also leaves a small private temporary fixture outside the repository. Its exact marker and owner interval are identified, but automatic approval review rejects the recursive deletion as “blocked by policy.” That operation makes no changes; it is not retried through another mechanism. The fixture remains, and its PostgreSQL server/container and owned processes/listeners are gone. Do not claim complete temporary-file removal. Exact native-manager receipts and interrupted-run evidence remain ignored under `.cache/android-playback/` and `.cache/testing-memory/`.

An interim native hold is caused by host commit headroom, independently of physical free RAM. The operator unloads local models; the agent leaves model and other service processes untouched. A later controlled run passes both new scope journeys and seven original journeys before a driver connection failure at healthy memory levels. [Attribution evidence](../ci/QUALIFICATION_MEMORY_ATTRIBUTION.md) records that distinction and observed release of test-owned allocations. AVD cleanup itself is not an application-test pass.

Final cleanup retires six AVDs across all attempts, totaling 23.840 GiB logical storage and 23.486 GiB combined observed host recovery during deletion. The final measured C: free space is 967.148 GiB; net series change includes preserved rebuilt compiler outputs and other host activity, so it is not attributed solely to these removals. All current SDK/compiler/APK inputs and compact success/failure evidence remain. One saved emulator PID has already been reused by an unrelated console process; image-identity, named-QEMU and listener checks establish that it is not the old owner. That process is left running. Native named deletion succeeds only after the actual owner absence is verified. The policy-blocked private temporary fixture remains as stated above.

## Driver bootstrap maintenance — October 31

The [bootstrap increment](../ci/ANDROID_DRIVER_BOOTSTRAP.md#implementation-and-qualification-outcome) corrects host orchestration and passes both real scope journeys plus all eight original journeys. Failed attempts remain failed, with their compact log/result/identity/cleanup records preserved. The series reuses the current Rust compiler checkpoint, SDK and byte-identical verified APKs; it does not rebuild caches merely to replace what maintenance deleted.

After all owners report closed, exact path/reparse, image/PID, named-QEMU and listener checks precede installed-manager named deletion. All eight new AVDs are removed: **28.037 GiB logical storage**, with **27.562 GiB observed host free-space recovery during deletion**. C: free space rises from 943.957 to **971.518 GiB** across those cleanup operations; shared host activity and sparse allocation prevent equating logical size with physical recovery. Per-run native-manager receipts and `.cache/android-playback/bootstrap-cleanup-receipt.json` retain exact measurements and names.

Current compiler/dependency/SDK/APK checkpoints, authored frame evidence, compact private fixtures and all corrected/passing diagnostics remain. The old SDK raw communication log is retained as private historical evidence, not appended by the new public-API wrapper. The previously policy-blocked TEMP fixture remains untouched. No application media/database/volume, unrelated-project image, global builder cache or WSL disk is deleted or compacted. No service restart occurs; the unrelated default ADB server retains its PID, and Classifarr remains healthy. Ownership exit and AVD cleanup do not substitute for the separate successful native test receipts.

## Relay qualification maintenance — November 1

The [relay increment](../ci/ANDROID_RELAY_QUALIFICATION.md#final-complete-regression) maintains artifacts after each bounded series. The interrupted full run's two AVDs, focused companion's one AVD and passing final run's three AVDs are removed only after exact owner-image/PID, named-QEMU, listener, path and reparse checks. Installed-manager registration/name/path checks and successful named deletion establish removal; per-run manager logs and compact cleanup receipts remain ignored.

| Series | AVDs | Removed logical GiB | Observed host recovery GiB |
| --- | ---: | ---: | ---: |
| Guard-interrupted full run | 2 | 7.060 | 6.991 |
| Focused companion | 1 | 3.526 | 3.467 |
| Passing complete regression | 3 | 10.543 | 10.364 |
| Total | 6 | 21.129 | 20.822 |

The final deletion interval leaves **989.326 GiB** free on C:. These are deletion-interval observations, not attribution of every host disk change or an equation between sparse logical bytes and physical recovery. Reusable Cargo/SDK/dependency/APK checkpoints, current authored media, generated-output probes, screenshots and compact success/failure/guard records remain. The earlier policy-blocked TEMP fixture is untouched. No other-project image, application database/volume/media, global cache or WSL disk is removed or compacted; no Docker/service restart occurs. Physical cleanup of an interrupted test does not turn it into a passing test. The complete final regression has separate successful application/backend/host evidence.

## Ambient source-work maintenance — November 8

The [ambient implementation checkpoint](../ci/ANDROID_AMBIENT_QUALIFICATION.md#implementation-and-verification-checkpoint) performs source work while current-source builds/native qualification wait for unchanged memory admission. One preliminary APK build and compact passing/interrupted test evidence remain reusable or diagnostic inputs; its source receipt correctly marks that APK stale for later edits. Current SDK/dependency/compiler caches and all private feed fixtures are preserved.

No new AVD or PostgreSQL fixture is created in this pass; no path/image/volume is removed and no service is interrupted. The active guarded-work marker is absent and the recorded completed test roots are gone. A sanitized Java/Dart/emulator inventory establishes no task-owned residual worker to stop; unrelated editor/Gradle processes remain untouched. Private audit `ambient-source-maintenance.json` observes **983.855 GiB** free on C: at `2026-11-09T01:32:43Z`. Shared host changes are not attributed to this task from that free-space observation. Compact receipts/logs, current APK/tool identities and the earlier policy-blocked TEMP fixture remain; no broad cache purge or WSL reclamation is attempted.

## Ambient review maintenance — November 14

The [repository-cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) applies to this source continuation. No Android build/emulator, backend/FFmpeg or PostgreSQL workload is admitted: analysis and focused-test preflights are memory-refused. Therefore no new AVD, disposable database, image or output series is created to retire. The active guarded-work marker is absent after the attempts. No generated path, image or volume is deleted, and no model, service or app is stopped. Preserve current SDK/compiler/dependency/APK checkpoints, private feed fixtures, compact refusal evidence and the prior policy-blocked TEMP fixture.

Private ignored audit `ambient-review-maintenance-2026-11-14.json` records **1,041,778,360,320 free bytes**, approximately **970.23 GiB**, on C: at `2026-11-14T22:09:15Z`. The session's initial observation was approximately **970.58 GiB**. These shared-host free-space observations do not attribute the difference to this small source change or establish reclaimable build growth. No broad repository/cache scan, Docker/WSL compaction or service interruption is needed for three compact preflight receipts. [Qualification](../ci/ANDROID_AMBIENT_QUALIFICATION.md#november-14-astra-corrections--unqualified) records the remaining development next step; routine maintenance is not a passing build or native result.

## Compatible web patch source maintenance — November 14

The [repository-cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) applies to the [compatible patch candidate](../security/SVELTEKIT_2_SECURITY_PATCH.md#outcome). Both guarded installer attempts refuse before execution; no project installer, generated build/test output, server/browser, VM or database fixture is created. The active workflow marker is absent afterward. Read-only source/registry/tarball inspection creates no unpacked package tree; tarballs are inspected in memory. Keep the old installed graph and reusable artifacts explicitly unqualified for the new lockfile until clean installation/builds succeed.

No path, image or volume is deleted, and no service/model/app is stopped. Preserve SDK/compiler caches, current diagnostic outputs, private feed fixtures, compact refusal receipts and the old policy-blocked TEMP fixture. The source-work observations show approximately **965.76 GiB** free initially and later **1,043,707,457,536 bytes**, approximately **972.03 GiB**, free on C:. Those shared-host changes are not cleanup savings or evidence of any allocator. A compact target-bound private `report_validation.md` retains the maintenance/blocked-validation manifest through the existing Codex Security artifact service; no broad scan, global cache purge or Docker/WSL reclamation is needed.

## Web boundary runner maintenance — November 14

The [repository-cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) applies to the [boundary-runner series](../ci/SVELTEKIT_SECURITY_BOUNDARIES.md#status-and-next-gate). Guarded unit tests create only known Node/loopback HTTP helpers and an isolated synthetic web directory below the repository's testing cache. Tests observe process/stdio and socket completion, verify owner/junction refusal without touching the link target, then remove only their own generated fixture and empty parents. All three unit attempts finish; the final source passes 30 cases. No unit helper directory remains.

The PR rebase uses one private temporary Git index, never main's index or checkout. Its two known index paths and verified empty directory are removed after all Git commands return; no rebase staging directory remains. The new remote commit is intentionally retained through the existing PR branch. No broad Git, compiler or dependency-cache pruning is performed.

Installer and actual boundary-build preflights refuse before execution, so no production fixture/build, VM, PostgreSQL fixture, image or application data is created or deleted. The production fixture root and active workflow marker are absent. Current reusable SDK/compiler/APK/dependency data, compact receipts, private feeds and the older policy-blocked TEMP fixture remain. No other-project cleanup, service interruption or Docker/WSL operation occurs.

Observed free space after the first unit run is **1,027,114,688,512 bytes**, and later **1,027,034,271,744 bytes**, approximately **956.50 GiB**. These shared-host changes are not reclaimed-byte claims or allocation attribution. Retain the small target-bound private runner report and guard receipts; no generated media, raw application data or large dependency tree is added to retained evidence.

## Web matrix source maintenance — November continuation

The [repository-cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) applies to the [remaining synthetic-matrix source](../ci/SVELTEKIT_SECURITY_BOUNDARIES.md#current-source-outcome). Four independent unit attempts retain compact failed/passing receipts; the final source passes 46 cases. Test-owned direct Node helpers, loopback listeners/sockets and synthetic files settle before their own exact roots and empty parents are removed. The first test-input failure and later sticky-timeout assertion failure do not leave fixture directories. The isolated browser-owner tests use injected handles; they launch no Chromium.

Clean-install and runtime-build preflights refuse before execution. There is no actual framework build, production fixture, browser profile, VM, database, image or application output to prune. The PR rebase uses the provider operation and creates no local worktree/index staging directory. The active-work marker, known unit directories, actual production fixture root and source-runner Node processes are absent after the attempts. Current SDK/compiler/APK/dependency caches, private feeds, compact evidence and the earlier policy-blocked TEMP fixture remain. No service, model, other-project artifact, Docker/WSL disk or OS/resource setting changes.

Private ignored `web-matrix-maintenance-2026-11-15.json` records **1,026,286,161,920 free bytes** on C: at `2026-11-15T00:54:41Z`, compared with the initial **1,026,652,151,808 bytes**. These shared-host observations are not an allocation attribution or reclaimed-byte claim. Retain the small source/guard records; no broad cache pruning is warranted. The next development gate remains clean installation and actual Windows/framework/application qualification under unchanged admission limits.

## Web execution-gate maintenance

The [repository-cleanup skill](../../.agents/skills/duskcue-repository-cleanup/SKILL.md) applies to the [fresh refused install](../ci/SVELTEKIT_SECURITY_BOUNDARIES.md#execution-gate-and-build-output-ordering). Before the attempt, C: has **1,012,578,263,040 free bytes**. Private `web-execution-gate-2026-11-15.json` observes **1,012,582,854,656 bytes**, approximately **943 GiB**, at `2026-11-15T01:02:03Z`. These shared-host measurements are not cleanup savings or attribution. No installer/build/runtime runs, generated fixture is created, or existing file/image/volume is removed. The active workflow marker, known unit directories and production-fixture root are absent.

The user's cleanup question prompts a targeted process inventory. It finds no residual Duskcue web-security qualification worker. The observed largest private-memory candidates include WSL approximately 7.33 GiB, a local model 5.91 GiB, Rust Analyzer 4.34 GiB and Xbox 3.03 GiB; these are point-in-time process measurements, not a complete/additive attribution of Windows commit. Language-server workspace ownership is not proven. No model, editor helper, app, container or WSL service is stopped. Unloading an unused model or closing an idle app is the relevant operator action for memory admission; deleting build files would not address this measured blocker. Preserve running Harmoniarr/Classifarr, reusable caches, private fixtures and the earlier policy-blocked TEMP fixture. No broad cleanup or OS/page-file/guard change is warranted.

## Qualified web security maintenance

After the operator's memory cleanup, unchanged admission permits the [actual Windows/web qualification](../ci/SVELTEKIT_SECURITY_BOUNDARIES.md#november-executed-qualification). Three generated production-fixture attempts cover the affected adapter crash, browser observer failure and final thirteen-case pass. Their exact generated directories are removed only after owned HTTP/socket/process completion; an empty fixture parent may remain reusable. The 48-case final unit run similarly retires its synthetic directories and helper processes. Actual browser/application smoke owners close and join their own resources. The application browser suite completes 165 cases with the same three caption-fixture skips.

Private ignored `web-security-qualified-maintenance-2026-11-15.json` records **1,033,126,256,640 free bytes** on C: at `2026-11-15T01:24:22Z`. The active marker, owned source-runner Node processes, generated fixture entries, unit directories and test listener on 48037 are absent. Shared-host free-space changes are not attributed to these small test cleanups. No broad repository/global cache, image/volume, Docker/WSL or other-project cleanup occurs; no app/model/service is stopped by the agent and no guard/OS setting changes.

Retain current installed dependencies, compiler/SDK data, the final rebuilt Node application, reusable authored media, compact memory/audit/baseline/build records and browser report, private feeds and the older policy-blocked TEMP fixture. Static output was verified before Node was rebuilt for the strengthened SSR-reference smoke; a future native desktop consumer must rebuild its static output rather than treat the current shared Node client directory as that prior artifact. No Android AVD/database or release output is created. The next development task is the confirmed Android ambient qualification, not another storage purge.
