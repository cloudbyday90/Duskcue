# Phase 8M · Android smoke startup

## Incident

The [first Android job](https://github.com/cloudbyday90/Duskcue/actions/runs/52968750535/job/163999262020) built the production debug APK in 320.4 seconds. Installation progress ended at 13:07:48 UTC on December 31. The job stopped at 13:57:58 under its original 60-minute limit. The [same-commit rerun](https://github.com/cloudbyday90/Duskcue/actions/runs/52968750535/job/164028043761) built in 223.3 seconds and reported the passing assertion 3.3 seconds after installation. Both used Flutter 3.47.8. Neither the mobile tree nor the packaging workflow changed since the preceding successful packaging commit `61fd869`.

The [real smoke test](../../clients/mobile/integration_test/app_smoke_test.dart) verifies the Duskcue screen and Server URL field before a server is selected. No playback server participates. Installation progress alone proves neither a successful launch nor a connection to the test harness. The [locked integration device](https://github.com/flutter/flutter/blob/737ba8f885dc774b53b442759999a312c9461e4e/packages/flutter_tools/lib/src/test/integration_test_device.dart) awaits the Android launch and VM discovery, Dart Development Service, VM connection, extension isolate and remote test channel. Its five-second connect timeout covers only one await. The prior logs cannot establish which wait stalled. Do not attribute the incident to a specific emulator, transport or app fault.

## Design and tradeoffs

| Option | Benefit | Cost |
| --- | --- | --- |
| Keep just the job limit | No new instrumentation | Can lose nearly an hour with no useful phase information |
| Replace the test harness with the [playback driver](ANDROID_DRIVER_BOOTSTRAP.md) | Explicit ownership of the VM connection | Changes the integration path and adds independent orchestration |
| Supervise the existing [Flutter integration command](https://docs.flutter.dev/testing/integration-tests) | Preserves the assertions, target and SDK startup path | SDK trace phrases must be rechecked on upgrades |

Choose the existing SDK command with a bounded Node supervisor and the [Dart test JSON reporter](https://github.com/dart-lang/test/blob/master/pkgs/test/doc/json_reporter.md). Reuse the repository's [bounded process runner](../../scripts/qualification/commands.mjs) with shell-free arguments and a Linux process group. The [pinned emulator runner](https://github.com/ReactiveCircus/android-emulator-runner/blob/c9c93e6ba9c4194322e114c40970d5983d9a07cc/src/main.ts) continues to boot and kill the disposable device. Keep KVM, API 36, x86_64, Google APIs, two CPUs, 2,560 MiB, port 5554, existing pins and the 60-minute job. Add an inner 25-minute action limit including SDK setup and boot. Leave the subsequent APK builds separate. No retry, fallback test, credential capture or release.

## Ownership and evidence

* Check the exact [ADB target](https://android.googlesource.com/platform/packages/modules/adb/%2B/refs/heads/master/docs/user/adb.1.md), boot completion, SDK and ABI before launch. Refuse an existing production process. Probe the process and transport during slow startup. A running app alone cannot prove VM attachment.
* Give Flutter at most 15 minutes total, including a 12-minute build ceiling, 120 seconds from the first install marker through attachment and 60 seconds from attachment through result and process closure. Use monotonic elapsed time. Heartbeats and repeated markers never reset a deadline. Preserve the runner's process-group cancellation on deadline, output overflow or interruption. Each ADB observation is independently bounded.
* Consume verbose output privately. Keep a bounded line buffer and a 16 MiB combined Flutter output ceiling. Emit fixed stage names, elapsed time, enumerated outcomes and booleans only. Never print raw ADB output, exception messages, paths, serial lists, VM URLs, device logs, environment values or test payloads. Keep no raw trace file.
* Require a single named visible passing test, matching ID, no skip, successful suite completion and clean Flutter exit. Termination, incomplete evidence and missed deadlines fail closed. After the action, verify disappearance of the target and its listeners, including on ordinary failure. [GitHub cancellation](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-cancellation) may interrupt cleanup. Do not claim confirmed shutdown without the independent check.
* Exercise stalls, partial and hostile output, incorrect or missing tests, cancellation and cleanup failures. Require two independent clean Android executions on the same source, explicitly starting the second only after the first passes. Keep previous failed attempts visible.

## Reading the job log

Look for `ANDROID_SMOKE` records from the [supervisor](../../scripts/ci/android-smoke/supervisor.mjs). The header reports confirmed device readiness. The build heartbeat is every 30 seconds. During a slow startup, one PID observation at 15 seconds reports running, absent or unconfirmed. Each ADB command has five seconds and 16 KiB. The shutdown check verifies both loopback TCP ports and the ADB inventory after the action returns. It accepts only explicit connection refusal as a closed port.

| Last event or stage | Evidence and next check |
| --- | --- |
| device, install | Test tool started or requested installation. Check SDK and package setup. |
| install-returned, launch-request | Command returned or activity launch was requested. Inspect the launch boundary. |
| launch | Android launch command returned and the SDK entered its wait for a service port. Check the app process and discovery. |
| forwarded, discovery, connecting | Service forwarding, DDS startup or VM connection was reached. No service address is retained. |
| extension | VM connected. The SDK is looking for the integration extension. |
| attached, assertions | The SDK connected its remote channel or started the named test. Check test progress. |
| passed, suite | The visible assertion or suite reported success. The process must still exit cleanly. |
| complete, shutdown-confirmed | The Flutter process and owned pipes closed successfully, then independent emulator cleanup was observed. |

These are observations of the locked tool's output. A missing intermediate event may also indicate a changed SDK trace. The parser requires install, launch and attachment evidence in addition to the named JSON result. Run `node scripts/testing-memory/run.mjs flutter-tooling-test scripts/ci/android-smoke/smoke.test.mjs` for the local contract fixtures. Linux CI also runs the process-group termination case.
