# Client workflow verification, December 30, 2026

## Scope

Restore both push workflows on the same main commit. Preserve the [TV conformance contract](../ci/CLIENT_CI_SMOKE_HARNESS.md#december-30-android-sdk-discovery) and [packaging gates](../ci/CLIENT_PACKAGING.md#december-30-client-ci-repair). No application code, production trust, dependency locks, signing or release configuration changed.

## Diagnosis and decisions

| Failure | Repair and tradeoff |
| --- | --- |
| TV SDK commands failed with exit 127 on Ubuntu | Use the installed command-line tools under the selected SDK root. Explicit paths remove the dependency on PATH. Inconsistent roots or missing packages fail early. Enable the shared Gradle launcher for both platforms. |
| iOS app icon JSON failed property-list lint | Keep plist lint on Info.plist and check the actual JSON catalog with Node. Structural checks reject malformed or duplicate slots. Artwork and a native target remain separate work. |
| Linux reset an oversized local socket request | Observe read and write completion in the fixture. Accept only the OS reset for a deliberately oversized request with zero received bytes. Assert the exact 8,192-byte boundary and the upstream request count. |
| Android had no integration target, then Gradle rejected Java 25 | Use the pinned emulator action with one accelerated API 36 device and bind Flutter to Temurin 17. Boot and Gradle compilation add time and exercise the production flavor on a real Android runtime. |
| macOS rejected the positive TLS handshake | Separate the test issuer from the localhost endpoint. Retain normal TLS verification and both refusals. [Renew the public fixture pair](../../clients/mobile/test/fixtures/README.md) before February 26, 2029. |

The [original TV run](https://github.com/cloudbyday90/Duskcue/actions/runs/52855533288) and [packaging run](https://github.com/cloudbyday90/Duskcue/actions/runs/52855533207) identify the initial blockers. The [first packaging repair](https://github.com/cloudbyday90/Duskcue/actions/runs/52862410550) exposed the JDK and macOS trust failures.

## Local checks

Actionlint, copyright, the client contract and smoke checks, isolated Linux SDK success and refusal cases, and both icon tests passed. Workflow comparison with `fd02169` preserved job identities, manual conditions, deadlines, permissions and existing action pins. Flutter analysis passed. The focused boundary and transport suites passed 9 and 8 tests respectively. The full guarded Windows suite passed all 172 tests. See [maintenance evidence](DEVELOPMENT_STORAGE.md#december-30-client-ci-maintenance) for the separate stopped run and cleanup.

## Hosted evidence on main

On signed commit [`24fa166`](https://github.com/cloudbyday90/Duskcue/commit/24fa1660d67b24f228de2df1da450395140375f7), both workflows passed on push attempt one. [Copyright compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52863725520) also passed.

[Client CI and Smoke Harness](https://github.com/cloudbyday90/Duskcue/actions/runs/52863725473) passed all seven automatic jobs. The four opt-in jobs remained manual. Shared checks covered 119 client routes, seven binding targets and ten shared adapters. Both 14-day TV archives matched GitHub's reported byte lengths and SHA-256 digests. ZIP integrity checks passed. Each archive contained the debug APK, HTML lint report and JUnit XML.

| Platform | Archive bytes | Test suites | Tests passed | Failed, errored or skipped |
| --- | ---: | ---: | ---: | ---: |
| Android TV | 17,148,939 | 10 | 55 | 0 |
| Fire TV | 16,049,500 | 7 | 37 | 0 |

[Client Packaging Smoke](https://github.com/cloudbyday90/Duskcue/actions/runs/52863725482) passed all five jobs.

- Tauri built and verified the Linux, Windows and macOS bundles and checked dependency locks.
- Flutter analysis and 172 tests passed on both Linux and macOS. The macOS job validated Info.plist and both icon checks. The scaffold has no Runner native target, so the workflow explicitly skipped simulator packaging. Native iOS qualification remains open.
- Android passed the production-flavor server selection test on the emulator and built both debug and release APKs. The integration step took 7 minutes 17 seconds. No release, signing credentials or store publication were involved.

Recheck the same two workflows when changing runners, SDKs or the TLS fixture. Resume the [Phase 8I text overlay work](../security/RUST_DEPENDENCY_ROADMAP.md#phase-8h-dependency-results-and-phase-8i-recommendation) independently.
