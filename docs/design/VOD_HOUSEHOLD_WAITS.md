# VOD household lock duration

## December 28, 2026 decision

The [Stop review](VOD_STOP_CONTENTION.md#reconfiguration-and-remaining-risk) found 52 idle-in-transaction blockers in 69 observations and separate readiness and operation failures. A single wait can produce several samples. Neither the most recent statement nor elapsed transaction time identifies the statement that took the lock. The earlier intermittent failures remain unattributed.

Astra traced repeated policy, profile, media and history queries. Reduce round trips inside existing transactions. A second session check after a long authority check still matters. Request fingerprints do not contain the optional session context binding, and an expiry timestamp read before a row lock wait can be stale.

| Approach | Benefit | Cost or risk |
| --- | --- | --- |
| Consolidate queries under existing locks and measure individual paths | Less time between statements with unchanged serialization | More specific projections and tests for missing or changed rows |
| Cache authority or release the household early | Less blocking in some workloads | Can miss revocation or break atomic admission and cleanup. Reject |
| Increase the lock timeout or repeat failed reads | Can hide occasional delays | Changes deadlines or independent failure behavior and obscures contention. Reject |
| Serialize all work behind a new queue | Fewer simultaneous database waits | Adds an owner, waiting time and cancellation obligations. Defer |

Keep the existing Rust, Tokio, Axum, SQLx and PostgreSQL 18 stack. No schema, dependency, protocol, client, retry, production attachment or shared-cap change. Preserve seven regular admission operations and reserved maintenance capacity. Keep the 500 ms lock, 1,500 ms statement and three-second transaction limits, existing lease and shutdown behavior.

## Implementation plan

- Keep instance, policy table and household locks in order. Read assigned or default policy limits together with the user overrides, preserving policy row locks, exactly one policy, zero, unlimited and invalid-value semantics. Keep the separate VOD mode and current-output checks.
- On the VOD path use the existing owner-bound profile loader and take the rating and library from the locked media join. Reject missing, deleted and disallowed resources. Preserve the Live TV ownership check, file lock, post-wait clock, session expiration, current capabilities and fresh final receipt.
- During an active operation read, reuse only the authority already locked in that transaction. Preserve the initial live/private decision, explicit context binding, final session check, parent and operation identity and cleanup-only privacy.
- For VOD history, lock the exact user, session and start timestamp once. Missing history remains skippable. A present cancelled session still refuses completion. Keep legacy missing-session errors, frozen snapshots, one-time progress and Stop events and the command completion transaction.
- Trace fixed operation classes and durations only when diagnostics are enabled. Use transaction-local labels to attribute waits inside the isolated database. Keep request and session identifiers, tokens, URLs, parameters, SQL and response bodies out of diagnostic events. Separate local gate refusals from transaction errors. A viewer remains subject to cancellation on failed monitor verification.

## Evidence and references

Follow PostgreSQL 18 guidance on [consistent lock acquisition](https://www.postgresql.org/docs/18/explicit-locking.html), [Read Committed snapshots and row rechecks](https://www.postgresql.org/docs/18/transaction-iso.html) and [per-lock timeouts](https://www.postgresql.org/docs/18/runtime-config-client.html). Use [transaction-local settings](https://www.postgresql.org/docs/18/functions-admin.html), [activity and state timestamps](https://www.postgresql.org/docs/18/monitoring-stats.html) and [blocking PID lookups](https://www.postgresql.org/docs/18/functions-info.html) limited to observed waits. Keep [SQLx bound queries](https://docs.rs/sqlx/latest/sqlx/fn.query_as.html) and [OWASP logging exclusions](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html). Preserve explicit failure and recovery states for [W3C status announcements](https://www.w3.org/TR/2025/NOTE-wcag2ict-22-20251211/). The backend checks cannot establish screen reader behavior.

Qualify controlled PostgreSQL waits and refusals, history absence and cancellation, revocation, privacy and unchanged receipt semantics. Run the guarded command and reconfiguration groups with HTTP and FFmpeg. Compare round trips on equivalent paths. Report observed timing as diagnostic evidence only, since scheduling, artificial faults and workload mix affect elapsed time.

## Implemented query changes

| Successful path | SQL requests removed | Retained checks |
| --- | ---: | --- |
| Bound VOD ledger check, including monitor | 4 | The existing policy fence remains before household locking. One [policy query](../../server/src/services/playback_admission/policy.rs) replaces the second fence and separate account and policy reads. The [profile and media check](../../server/src/services/playback_admission/authority.rs) removes one ownership probe and a second media lookup. |
| [Active operation status](../../server/src/domains/playback/commands/control/database.rs) | 7 total | Includes the four above. After the live check, skip reacquiring the policy and household locks and rereading account status. Revalidate session context and expiry, then require the same locked parent, actor and operation. Private status and cleanup retain independent authority checks. |
| [Command history completion](../../server/src/domains/playback/stop.rs) with existing history | 1 | Replace the existence probe and lock with one exact locked read. Freeze the result, update progress and write the event before completing cleanup in the same transaction. |

These counts compare source paths for the same successful requests on `5cf17a8`. They count client calls, excluding database work inside functions, triggers and prepared statement setup. No authorization result survives its transaction.

The [diagnostics](../../server/src/services/playback_admission/observation.rs) attach a fixed application name to an observed transaction using the same round trip that establishes its transaction timeout. Unobserved transactions keep the original settings. A second household lookup can no longer overwrite the first acquisition mark. The time after acquisition includes the rest of the transaction up to observed commit or cleanup. Local failures distinguish absent, changed and cancelled viewers from SQL refusals. The diagnostic output omits raw response bodies on Start and operation status failures.

## Cleanup retry boundary

The subsequent command run `0b661a36-35ad-4c48-8312-32663ac3a760` corrected the operation lookup timeout to 5 ms of setup and 503 ms of authority checks, including a 502 ms household query. It then identified a distinct cause of contention in the cleanup retry test. The fixture deliberately blocked Stop event insertion. A single Stop resulted in two history transactions timing out. PostgreSQL observed a retirement read waiting on the second history transaction. That read also timed out and returned 503.

The first Stop used a [Tokio Notify](https://docs.rs/tokio/latest/tokio/sync/struct.Notify.html) permit that remained available after cancelling the viewer. A later failure could consume it without an explicit retry. Wake only a retry waiter already created after failed cleanup. Register the waiter before publishing that failure, signal only after confirmed Stop and keep all cleanup tracked. Preserve the independent dropped-observer and commit fault tests.

Astra identified a delayed callback race. Even a non-storing notification could reach a newer waiter if the callback selected it after commit. Each failure therefore gets a fresh notification object and owned waiter. The [retry helper](../../server/src/domains/playback/commands/cleanup_retry.rs) publishes the target through the already locked [ArcSwap](https://docs.rs/arc-swap/latest/arc_swap/struct.ArcSwapAny.html) dependency. The authorized local Stop captures that specific target under the command lock, before transition. Only confirmed completion signals it. Concurrent retries for one failure coalesce. A delayed callback cannot revive a later attempt. A Stop received while cleanup is still running does not preauthorize retry on future failure. Uncertainty can remain visible during a retry and is insufficient evidence of release.

Count attempted history writes with a disposable [PostgreSQL sequence](https://www.postgresql.org/docs/18/functions-sequence.html) so rollback cannot erase evidence. Require one failed attempt before explicit Stop retry, one successful attempt afterward and one committed event. Keep the 500 ms refusal and strict retirement status checks.

## First qualification

Run `b1881798-3eb2-40d7-a50c-8e75a81bd6ec` passed 58 command cases. The Windows guard stopped the combined run after 18 reconfiguration cases because a measurement was 11,129 ms old against a 10,000 ms freshness limit. The container was removed. This attempt provides partial evidence only.

Astra's second review identified a phase attribution gap and missing coverage between an initial lookup refusal and the retired viewer read. The forced household timeout attributed 508 ms to Begin despite 502 ms in the household query. The correction records authority and snapshot separately. The [fixture](../../server/src/domains/playback/commands/tests/household.rs) also exercises a held viewer with a default policy, changes the supplied session context and checks the lease deadline. SQL failures in history completion now retain a bounded error class.

## Supplemental observations

Read-only sampling inside each instrumented disposable PostgreSQL container used up to 6,000 iterations at 200 ms intervals and at most four matches per sample. The observer's own statement timeout was 750 ms. Only observed household waits triggered a blocking PID lookup. The saved fields were time, query and transaction ages, idle state and age, and fixed statement and operation categories. This is a local investigation. No sampler runs in the service.

The intermediate wakeup fix passed all 58 command cases in `2360909d-85db-4c79-86e1-ddb7e04edcc0`. Its 28 sampled pairs included a monitor waiting for delivery and a lookup waiting for publication. Several observations can come from a single wait. Deliberately blocked tests are part of this sample.

With the per-failure target in place, run `ac56825b-e08b-4d4f-80fc-be32180e5de9` passed the counted retry test. Only one history insert hit the fixture's event lock. Later the profile cleanup case failed waiting for a pool connection. A monitor commit reached the outer deadline and returned indeterminate. The log does not establish the cause of the pool delay. Keep the existing limits. The remaining verification runs omit the additional sampling connection.

## Windows command verification before pruning changes

Run `71c75943-b647-4287-9dd6-f2277c6bad43` passed 58 command cases in 293.27 seconds. It used the same backend inventory as the pool timeout run, `32749ab9e50bd379757ce0ed2fc039d8ced2512ebd0adbd558aad2ce604b8e7b`. The forced lookup wait was classified under authority (502 ms in the household query). A monitor blocked on a file retired its viewer. The controlled cleanup test proved exactly two attempts across two explicit Stops with one event. Cancelled history prevented completion until corrected and retried. Deleted history stayed absent. The log scan of 826 readiness and retirement events found no URL, UUID, SQL SELECT, session cookie or context token markers.

| Successful transaction | Previous command run p95 | Command run p95 | Samples |
| --- | ---: | ---: | ---: |
| Monitor check | 286 ms | 79 ms | 129 |
| History completion | 101 ms | 54 ms | 50 |

The baseline is the [previous command group](VOD_STOP_CONTENTION.md#windows-command-results). Values are nearest-rank percentiles of `after_lock_ms` for successful transactions with both household timings. This includes network and scheduling time. The groups differ in added tests, sample counts and machine load. A controlled workload would be needed to estimate the speedup.

## Full quota follow-up

On the same inventory, `7298da6e-fadc-4024-a7d0-0d47d00fbb9a` passed 18 reconfiguration cases before the full quota case failed. PostgreSQL terminated a transaction during operation deletion at its three-second limit. A concurrent monitor also timed out on the household. The timeout location alone does not measure trigger cost. The old loop makes 448 client calls for 64 deletions from one held viewer, or 512 for one released viewer, in addition to scanning, fencing and updating the cursor.

Retain the 128-candidate indexed scan, cursor, first eligible household, skipped busy household and 64-operation limit. As reviewed with Astra, take the limit before grouping. Lock each distinct reservation and its control once in viewer order. After advancing the replay cutoff, recheck exact operation and viewer pairs under those locks. Keep the captured time, household, pending and current-output conditions. Clear only a released retiring viewer's matching current pointer and checkpoints.

Use paired [PostgreSQL arrays](https://www.postgresql.org/docs/18/functions-array.html) constructed together from one bounded selection. Use two separate [joined deletes](https://www.postgresql.org/docs/18/sql-delete.html) in one transaction. The [row triggers](https://www.postgresql.org/docs/18/trigger-datachanges.html) must see the operation on output deletion and the absence of its output on operation deletion. Preserve database accounting, replay guards and deferred integrity checks. This reduces client round trips but still pays per-row trigger costs. Avoid changing batch sizes or deadlines to hide contention. Verify the large fixture's per-viewer counts, cursor, overall totals and observed maintenance times as well as released and young receipt handling.

The [selection](../../server/src/services/playback_admission/vod/revisions/retention.rs) and [batch](../../server/src/services/playback_admission/vod/revisions/retention/batch.rs) now use two lock requests per distinct viewer, one recheck, one update per released current pointer if needed and two deletes. A normal batch of 64 from one viewer takes five of these requests, or six with a pointer clear. The [rollback fixture](../../server/src/domains/playback/commands/tests/reconfiguration/storage.rs) suppresses the second delete in a disposable transaction, verifies that the first delete ran and checks the restored output, pointer and count after rollback. The [quota test](../../server/src/domains/playback/commands/tests/reconfiguration/quotas.rs) interleaves receipts from two viewers across all four passes and compares actual counts to every control.

Run `51a13956-3873-4c49-b3b5-34f92d4d5425` passed the new rollback check and both migrations. During quota setup, before batch pruning, renewal returned 503. A monitor took 1,046 ms acquiring a connection and exceeded its outer deadline, with 1,514 ms observed after household acquisition. PostgreSQL recorded a household lock timeout. This is a separate failure during fixture loading. Its cause is unresolved.

The repeat at `86e8d0d7-e8d2-4003-af67-bf1df26947bf` also stopped during loading. A monitor spent 3,235 ms acquiring a connection and retired the viewer. Renewal returned 409. Neither run reached the new large batch. PostgreSQL documents repeated function evaluation during [composite expansion](https://www.postgresql.org/docs/18/rowtypes.html). Reduce unnecessary test setup cost by projecting each record function through FROM once and pairing inserted fixture operations with outputs through [RETURNING](https://www.postgresql.org/docs/18/queries-with.html). Keep the same transaction sizes, synthetic viewer completion, 60 HTTP renewals, checkpoints, full quotas, checks, trigger boundaries and time limits. A faster fixture cannot establish the cause of the intermittent acquisition delays.

## Final Windows verification

The two guarded groups ran separately on backend inventory `058472ce5af7466bc0ece46e7a518a3d856736ac2f57fea4a43f70a80359f48a` with HTTP, FFmpeg and disposable PostgreSQL. Each reported successful root cleanup.

- `99d39b1e-8ae7-48b9-b87d-075f7da69fc0` passed all 27 reconfiguration cases in 310.57 seconds. The eligibility query used the pruning index at 131,072 operations and reported 0.875 ms execution. Four 64-operation transactions took 81, 76, 320 and 156 ms including their client waits. Both affected viewers retained 128 operations. Each viewer counter and the global total matched storage. The rollback fixture and eight wire faults passed.
- `a88d2f82-f444-4ccf-ab33-d98dd731f16b` passed all 58 command cases in 297.43 seconds. The forced lookup refusal showed 504 ms in the household query under authority. The forced history refusal showed 520 ms in transition. The cleanup attempt count, monitor cancellation, stale context, revocation, direct and HLS delivery, expiry and root shutdown checks passed.
- The 814 reconfiguration and 831 command diagnostic events contained no matches for the URL, UUID, SQL SELECT, session cookie and context token patterns checked. This is a targeted log check.

| Time after acquiring the household lock | Commands p95 (samples) | Reconfiguration p95 (samples) |
| --- | ---: | ---: |
| Preparation setup | 190 ms (50) | 143 ms (30) |
| Publication | 107 ms (48) | 124 ms (60) |
| Monitor check | 80 ms (124) | 116 ms (234) |
| History completion | 63 ms (50) | 78 ms (30) |
| Active operation status | 48 ms (1) | 119 ms (51) |

Use the same successful transaction definition as above. The single command-group active status sample is a single duration. Even in the passing reconfiguration run one monitor reached 1,383 ms after lock acquisition. Investigate pool, host and database scheduling together if acquisition failures recur. These observations establish neither a worst-case bound nor a specific cause for the earlier pool timeouts.

The guarded offline Rust library run passed 1,022 tests with 18 ignored. Formatting and copyright checks passed. Strict Clippy remains blocked by the existing 18 library and 22 library-test diagnostics. The all-target warning run also reported two Tonight browse and two manifest warnings and a future compatibility warning for proc-macro-error2. Sorted messages and locations matched the prior Stop qualification in both runs. No diagnostic location was in a changed file. See the [storage record](../operations/DEVELOPMENT_STORAGE.md#december-28-household-wait-qualification-cleanup) for cleanup.

## Recommendation and next work

Keep transaction-scoped authorization, failure-specific cleanup notifications, bounded paired deletion and opt-in phase measurements. Keep the existing 500 ms lock and three-second transaction guards. Retain independent client checks and explicit recovery on uncertainty. Production attachment and shared-cap enforcement stay off.

Next exercise the [Android ambient owner](VOD_ANDROID_AMBIENT_MIGRATION.md#journal-and-scope) with profile and stronger session changes while journal writes or player release are pending. Confirm immediate detachment, cleanup-only authority after a profile switch, clearing on stronger changes once storage settles, no late playback or automatic replay, and a local ambient barrier until confirmed cleanup. Verify accessible status updates and recovery controls with the actual client. Track connection acquisition outliers separately.
