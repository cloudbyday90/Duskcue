# Android ambient recovery after a lost Start response

This increment follows the [seven-journey milestone](../ci/ANDROID_AMBIENT_QUALIFICATION.md#combined-regression-and-cleanup) and exercises the existing requirement for explicit reconciliation through the actual Android ambient owner. The failure happens after Duskcue accepts Start and before the app receives the response. The local journal retains the request UUIDv7, and the user sees a status message and can choose Check status or Stop.

## December 2026 research

- HTTP 202 describes accepted work that may still be in progress. RFC 9110 recommends a status monitor for accepted work and restricts automatic retries of non-idempotent methods. Duskcue can read the receipt for the same retained UUID and keep the original command as the only Start. [RFC 9110 on acceptance](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3), [RFC 9110 on retry](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2).
- Keep the native Media3 service responsible for output and the shared Flutter screen responsible for user actions. Drive the installed APK to exercise the native owner, storage and playback together. [Android background playback](https://developer.android.com/media/media3/session/background-playback?hl=en), [Flutter integration testing](https://docs.flutter.dev/testing/integration-tests).
- Fixed-length Android HTTP streaming disables automatic authentication and redirect handling for a streamed request. The actual connection-loss case still needs an installed-app test to prove the overall stack emits exactly one Start. [Android HttpURLConnection](https://developer.android.com/reference/java/net/HttpURLConnection).
- Announce uncertainty and the ready-to-play result through the existing semantic live region and leave Check status focused as the message changes. WCAG2ICT provides guidance for applying status messages to native software. [W3C WCAG2ICT](https://www.w3.org/TR/wcag2ict/), [W3C status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages).

## Astra review and decision

Astra found that Play could call the server for status and then attach output before the user used Check status. It also found that successful reconciliation could leave the stale uncertainty notice on screen. Require a confirmed ready receipt before Play at both the screen and native owner. Check status clears the stale error on confirmed readiness and retains the explicit Play requirement. Play still validates current scope and output before attachment.

| Approach | Benefit | Cost or limitation |
| --- | --- | --- |
| Retained receipt and explicit status, then Play | Preserves one viewer and gives the user control over playback after uncertainty | Adds a deliberate action and an additional status read |
| Combine status reconciliation and Play | Fewer interactions | Hides the distinction between uncertain work and a viewer known to be ready |
| Prove loss with a synthetic transport call alone | Fast and useful for transport coverage | Does not exercise the native owner's journal, screen, or Stop and cleanup |

Keep Rust/PostgreSQL protocol two, the native Kotlin/Media3 owner and the Flutter bridge. Extend the qualification gateway to drop only a complete, matching ambient Start 202 in a dedicated eighth stage. Preserve the original seven stages and twelve other Android journeys under the existing shared deadline. Require an independent database witness for the same UUID, affirmative settlement and unchanged ambient personal history.

## Acceptance

The stage observes uncertainty with the journal's UUID and calls native Play to prove refusal before using the screen's Check status action. Two synchronous witness requests over the qualification gateway establish the boundaries before Check and Play. They require zero command status reads before Check, and zero output requests before Play. The ready state preserves the journal UUID and keeps the native view detached. Explicit Play must show the attached native view and advancing decoded media. Stop must confirm local cleanup, journal clearing and server settlement. The stage, gateway and database must agree on the Start and output UUIDs. PostgreSQL must show one additional promoted and settled Start, one released ambient viewer and one completed output. The seven earlier stages retain their exact ten-viewer attribution, and the shared history sentinel remains unchanged.

The stage uses the existing loopback TLS gateway and qualification CA. Only the armed stage accepts either phase witness. The route accepts the fixture credential and two ordered, bounded claims, and answers locally. The backend receives the original Start and owns its accepted work. Gateway evidence stores bounded route and identity facts without raw bodies or credentials. Production attachment and shared caps remain disabled.

## December 2 outcome

The guarded full Flutter run passed **163 tests** before the final Pause control change. A subsequent focused repeat passed all **20 ambient widget and bridge tests**, including the disabled Play and Pause controls and retained focus on Check status. The final guarded host run passed **50 tests**, with two existing Linux-only skips. Its gateway case verifies successful phase ordering and rejection of replay, mismatched acceptance, early reads, early media delivery and media delivery through the alternate observer connection.

The private UTC receipts are `2026-12-03T00-15-16-401Z-7b2e81fa-c183-4c70-b91a-4f60d99815cf.jsonl` for the full Flutter run, `2026-12-03T00-18-57-500Z-a1619b60-bba7-49c5-bab5-2636722e51f8.jsonl` for the focused repeat and `2026-12-03T00-18-40-846Z-2e672f28-2415-4867-82f1-5f7c4a6183a3.jsonl` for final host tests.

The existing guard declined the scoped formatter, analyzer and qualification APK before they started. At the APK refusal, Windows reported **85.50 of 93.04 GiB committed**, about **7.54 GiB headroom**, despite **17.75 GiB physical RAM available**. The native policy requires at least **12 GiB commit headroom** and usage below **85%**. The APK refusal is recorded at private UTC receipt `2026-12-03T00-18-52-702Z-1f31e2cc-b7f4-421f-a42f-e819af7364db.jsonl`. The Kotlin change, PostgreSQL witness and new Android journey still need current-source execution. This run created no emulator disk or qualification container.

## Resumed verification

With the stalled game process absent, Windows reports 17.70 GiB of commit headroom at 80.46% usage. The unchanged guard admits formatting and analysis. Astra's second review identified that an action observer can time out while native work continues. On that timeout the screen refreshes the local owner status and resumes its normal two-second polling. A widget test holds Check past five seconds, then completes it and verifies the ready-to-play screen with exactly one Check call. Clean analysis and 21 focused widget and bridge tests pass, with UTC receipts `2026-12-03T00-35-28-276Z-8e15b37e-f998-46bb-80e6-d105627a30b9.jsonl` and `2026-12-03T00-35-37-809Z-23656510-5a70-4a97-9968-20531c85836c.jsonl`.

Both APK receipts bind mobile aggregate `fcfd88f0a9c365b0ab48757cbd07489aabd3336455478a172e4b4688640e0e35`. Qualification APK `9ee42b1557823aac0de8b09f864db05716dec4ee66da89f6f04ee23fb3dee932` passes package and launcher verification. Production-flavor debug APK `faed95706ff7abf6c8068856406ca848e556503978138f460613d67e4768b085` also passes. Actual hash-verified ZIP and bounded DEX inspection finds the journal probe and fixture CA only in the qualification APK. Both builds emit the existing Gradle, Android Gradle Plugin and Kotlin future-support warnings. UTC receipts are `2026-12-03T00-35-47-199Z-64d3d54f-357a-44b7-8846-cbedb7be13cb.jsonl` and `2026-12-03T00-37-23-072Z-b37c34bd-8b2c-47fb-98b8-1ccbc8e2290e.jsonl`.

Combined resource **`726c1c10-e9a7-4adf-8160-8a6d4f8972f5`** passed all **20 actual Android journeys and the standalone worker guard** in one shared native window. The gateway witnessed one complete dropped 202 and both ordered phase checks. Android read the same Start ID from its journal, refused Play before Check status, preserved the request and output IDs, then attached and decoded media after explicit Play. Stop confirmed settlement and cleared the journal.

The PostgreSQL checks attribute ten released viewers to the original ambient companion and one to the new case. The new Start was promoted and settled with one released viewer and one completed output. Zero Starts remained unsettled. The full personal-history sentinel stayed unchanged, and the independent interactive viewer added one history row. All five groups and root cleanup passed. Current-source rehash matches backend aggregate `7eef7636687606b3ecd5ca0866752fc2cd9c803944ca939d386696a23a06b1dc` and the mobile and APK identities above.

The guarded workload ran for 22 minutes and 4 seconds including Rust compilation and final cleanup. Peak sampled owned private memory was **7.36 GiB**, system commit peaked at **88.40%**, and the guard recorded no memory stop. UTC receipt `2026-12-03T00-39-19-778Z-2882264c-f1da-4032-80a2-d5fcbd21f1cb.jsonl` records the run. Verified PostgreSQL removal and four test AVD retirements are recorded in [development storage maintenance](../operations/DEVELOPMENT_STORAGE.md#december-2-qualification-cleanup).

The [seek response recovery increment](ANDROID_AMBIENT_SEEK_RECOVERY.md) follows this work. Astra recommends proving one configuration POST, the same operation and viewer IDs after Check status, and preserved paused intent. Production attachment and shared caps remain disabled.
