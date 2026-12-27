# Android ambient recovery after a lost seek response

The December increment follows the [qualified Start recovery](ANDROID_AMBIENT_START_RECOVERY.md#resumed-verification). It exercises an accepted seek whose response is lost while a viewer is paused. Check status reconciles the journaled operation and validates its replacement output against the viewer. Explicit Play resumes the same viewer at the confirmed seek point.

## December 2026 research and design decision

- A 202 acknowledges acceptance and points to an operation status resource. A conditional write uses a strong If-Match token to bind the edit to the representation the client read. Reconciliation uses the retained operation ID and safe reads, keeping the seek POST single. [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html).
- Media3 separates readiness from the user's play intent. The owner can adopt a replacement output while keeping media detached until the user explicitly plays it. [Media3 Player](https://developer.android.com/reference/kotlin/androidx/media3/common/Player).
- Keep Check status available during uncertainty and expose status changes through the existing semantic live region. The app can refresh local owner state after a failed acknowledgement while preserving focus and avoiding another command. [W3C WCAG2ICT](https://www.w3.org/TR/wcag2ict/).

Astra found that the owner discarded the operation before reading the parent viewer and accepted an unrelated output revision on the same viewer. The owner now keeps the journal entry through an unsuccessful or mismatched read and adopts the replacement only when both receipts name the same new revision. Astra also found that stale screen state could leave controls available after a failed seek. Local status refresh and the native seek admission gate keep the app in recovery until Check and Play complete.

| Approach | Benefit | Cost |
| --- | --- | --- |
| Journal the seek and verify both receipts | Binds one conditional mutation to the exact replacement and preserves recovery after an interrupted read | Requires an operation read and a viewer read before resuming |
| Trust the viewer status alone | Simpler client flow | Loses evidence linking the replacement to the original seek |
| Replay a seek after a broken connection | May get another response quickly | Can send a second mutation or apply a stale condition |

Keep the Rust/PostgreSQL operation and viewer receipts, the Kotlin/Media3 owner and the Flutter screen. Add a separate Android stage to the same guarded runner and a stage-bound witness on the qualification TLS gateway. The gateway confirms the exact If-Match value and receives the complete matching seek 202 before closing its downstream response. During Check it also returns one temporary failure for the viewer read after observing completion. The operation must remain in the journal until a later Check validates the replacement. Before explicit Play the witness accepts no media for either revision. After Play it requires decoded samples at or beyond the seek point from the replacement alone.

PostgreSQL must link the Start, completed seek, and two exact output revisions and confirm their cleanup. The other twenty journeys, worker guard, independent interactive history and ambient sentinel keep their separate attribution. Production attachment and caps remain disabled.

## Local verification

Flutter formatting and analysis passed, and **22 focused widget and bridge tests** passed. The screen test exercises the seek control, refreshes the owner after an unconfirmed acknowledgement and keeps Play and Pause disabled while the owner is uncertain. **51 host tests** passed with two existing Linux-only skips. The gateway tests include a mismatched condition, a repeated write, a stale viewer revision and media requested before Play. UTC receipts for analysis, focused tests and host tooling are `2026-12-03T02-33-21-028Z-2031fb65-f189-4ed1-9c57-5ef27d2b654e.jsonl`, `2026-12-03T02-34-39-929Z-87bc0bd5-c7c1-4c02-87be-dfe5806e9703.jsonl` and `2026-12-03T02-32-43-189Z-057f9057-3572-44af-97e0-92d5625fec63.jsonl`.

The initial APK builds used mobile source aggregate `5b25652458cb10bd2bf36190eb7cdff9bc274d4c43a6fcadbb4c171c6df162e6`. Their UTC receipts are `2026-12-03T02-34-51-919Z-3a73becf-b49b-4897-b941-73b9716410e5.jsonl` and `2026-12-03T02-36-35-583Z-e220469f-ae1f-4ddf-a959-4a5f31323d08.jsonl`.

## Initial runtime attempts

Resource `9203d05d-ffbe-4bb0-b686-242c92711a0c` passed the standalone worker guard and the two scope and eight interactive journeys. During relay bootstrap, the paused-app VM readiness connection closed before the Flutter test driver started. The owned forward was already gone during the bootstrap cleanup check. The root later confirmed owned cleanup and PostgreSQL removal. The guard recorded no memory stop. The run ended before the relay and ambient journeys. UTC receipt `2026-12-03T02-38-33-826Z-4018ba3a-6a28-44ce-a46b-0f30fd6b80ac.jsonl` retains the failure separately.

Focused resource `95db17f1-41b1-4ab7-bd4a-3f4fe9abb211` also stopped during bootstrap. Android logged the package launch. An ADB transport read failure then interrupted the process ID check before the Flutter driver launched. The cause of that interruption remains unknown. Root cleanup and PostgreSQL removal were confirmed, and the guard recorded no memory stop. UTC receipt `2026-12-03T02-55-51-690Z-08dbdf2a-6e40-40a9-8ccc-9dab5926bcd6.jsonl` records this attempt.

The next focused resource `d4128337-47d4-4ab2-b800-9dcbbb696154` passed the eight earlier ambient stages, then stopped before dispatching the new seek. Live HLS had not exposed a duration and the fixture assumed a seek slider was present. The device test now sends a fixed 5,000 ms seek through the real Flutter bridge while keeping Pause, Check status and Play on screen. The focused widget test independently verifies the slider path. The earlier attempt still records a failure at UTC receipt `2026-12-03T02-59-58-479Z-900682fd-e2f5-48a5-abc3-7b0d9a70667f.jsonl`. Root cleanup completed without a memory stop.

## Rebuilt artifacts

Formatting and analysis passed after the fixture correction. The UTC analyzer receipt is `2026-12-03T03-08-12-385Z-0a4ee47a-9d2a-4ad7-a105-42ad94d379f7.jsonl`. The rebuilt APKs bind mobile source aggregate `f7fe35da225a13340b2a2ebc71d86b5c862d62b49a667a9404891b8f9d5e3212`. The qualification APK is `33b55595db0c7db8b8be7d3aac470d3b74e0610265444f7c48e1c5c572a1a0d8` and the production-flavor debug APK is `5911b9145aa6fe3ebe09c9fb14f81920f2f00665ae53cc91f062d1e832a6c448`. Bounded ZIP and DEX inspection finds the journal probe and fixture CA only in qualification. Both builds retain the existing Gradle, Android Gradle Plugin and Kotlin warnings. UTC build receipts are `2026-12-03T03-08-49-881Z-4c35168f-efae-4e96-bfce-22aaa293f1d0.jsonl` and `2026-12-03T03-09-50-268Z-12ced835-681a-4519-9cd4-9e420f85ae18.jsonl`.

## Combined runtime outcome

Resource `fc36ad9e-a5a7-4967-9eca-298277a24ea9` passed **all 21 actual Android journeys and the standalone Windows FFmpeg worker guard** in one shared native window. The run included two scope, eight interactive, two relay and nine ambient journeys. Every native group used the qualification APK and mobile aggregate above. The current backend source rehash matches aggregate `ded7fdf5848f1a67c9114d90de2b1b434106296fb900b767d6b906626c48bf1b`.

The TLS gateway witnessed one conditional seek POST and a complete upstream 202 before dropping the acknowledgement. The first Check arrived at the completed operation and ready viewer, then received the injected 503 on the viewer read. Android retained the same operation and previous output in its journal. The second Check matched the replacement against both receipts and adopted it on the original viewer. Media stayed detached through both Checks. The native owner refused another seek before explicit Play, then decoded replacement media at or beyond 5,000 ms after Play. Stop confirmed settlement and cleared the journal.

PostgreSQL linked the new case to one viewer and one completed seek. It verified cleanup of the exact old and replacement outputs. Across the ambient group, PostgreSQL attributed ten core viewers, one additional viewer for Start loss and one for seek loss. The group recorded two completed seeks, one interactive personal-history row, an unchanged ambient history sentinel and zero unsettled Starts. PostgreSQL and every owned Android process were cleaned up. The [development storage record](../operations/DEVELOPMENT_STORAGE.md#december-2-seek-qualification-cleanup) records AVD retirement separately.

The guarded run took **21 minutes and 8 seconds** including build and cleanup. Sampled Windows commit peaked at **88.61%**, with **7.17 GiB** peak test-owned private memory. The guard recorded no memory stop. UTC receipt `2026-12-03T03-10-53-739Z-a4a73b46-7c6b-4183-acfb-6eacf3d9651e.jsonl` preserves the passing run separately from the earlier failures.

## Next increment

The [Stop recovery increment](ANDROID_AMBIENT_STOP_RECOVERY.md#combined-runtime-outcome) qualified a lost accepted withdrawal in the actual Android owner. It verified one mutation, retention of the exact cleanup identity, read-only settlement and observed cleanup before releasing the local barrier.
