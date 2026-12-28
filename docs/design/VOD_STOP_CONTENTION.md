# VOD Stop and retirement under contention

## December 28, 2026 review

The [readiness investigation](VOD_READINESS_READS.md#controlled-evidence) recorded a 503 during Stop in the transcode-cap case. PostgreSQL timed out acquiring the household row. The preceding three readiness transactions committed. The retained log identifies neither the holder nor the exact Stop transaction. A passing rerun cannot settle that question.

Astra traced a separate authentication transaction followed by two locked validations for a live local Stop. The second transaction could wait on a monitor or resource cleanup after the first released its lock. Retirement GET also repeated its locked lookup. A disconnected HTTP observer could abandon cancellation and the explicit cleanup wakeup between commit and receipt delivery. A token change during the wait could leave the same session ID and credential revision.

## Alternatives and decision

| Option | Benefit | Cost or limit |
| --- | --- | --- |
| Trace the current flow alone | Minimal change | Leaves duplicate household waits and a lost wakeup on disconnect |
| One locked decision per request, followed by retained local signalling | Removes one database round trip and lock reacquisition. Keeps cancellation tied to confirmed durable state | Only confirmed commits can signal directly. A real lock timeout still refuses the request |
| Skip authority locks, cancel early or retry a refusal | May reduce perceived delay | Risks unauthorized changes, ambiguous success or replay. Reject |
| Change the monitor cadence or increase timeouts | Could hide a slow check | Alters revocation latency or resource limits without identifying the blocker. Reject |

Use the second approach with the locked Rust, Axum, Tokio, SQLx and PostgreSQL 18 stack. Keep the [command protocol](VOD_COMMAND_DELIVERY.md), [admission owner](PLAYBACK_ADMISSION.md), [Start settlement](VOD_START_SETTLEMENT.md) and [output lifecycle](VOD_OUTPUT_LIFECYCLE.md) unchanged. No new API, client behavior, dependency, production attachment or shared-cap rollout.

## Security and completion

- Authenticate before exposing path or body errors. Keep the short extractor transaction separate from request body handling. Revalidate the exact credential digest, active account, session, revision, expiration, idle policy and transport under lock. A changed profile on that sign-in can still clean up. A different sign-in cannot adopt the command. Retain the trusted internal withdrawal path.
- Keep policy, household, session and scoped reservation/command locks in order. Preserve the existing instance-first order on ledger paths. Check the stored actor and current owning instance inside the transaction. Keep expired, missing, foreign, already released, failed and local retiring outcomes distinct.
- Mark local held work retiring and preparing or ready commands stopping. Keep the local signal in the same retained admission task after confirmed commit and before sending the result. A failed or ambiguous commit never signals on that path. The independent monitor still enforces durable state and deadlines. Explicit Stop can wake failed cleanup again. Counted ownership, history freezing and actual release stay with their existing owners.
- Use one locked read for retirement. Reject a still-live local lease. Return no media, never renew and never infer release from a timeout. Preserve no-store, the 202 retirement Location and explicit 503 with Retry-After. Keep the 500 ms lock, 1,500 ms statement, three-second transaction, seven regular permits and reserved maintenance capacity.
- Record only opt-in bounded timing, operation and error classes. Keep request identifiers, credentials and digests, query text, URLs, response bodies and paths out of diagnostic events. Use the isolated database for blocking evidence. Stop success alone cannot prove resource release.

## Official guidance

[PostgreSQL isolation](https://www.postgresql.org/docs/18/transaction-iso.html) and [explicit locking](https://www.postgresql.org/docs/18/explicit-locking.html) support deciding under the locks used for the update. Keep [local timeouts](https://www.postgresql.org/docs/18/runtime-config-client.html) and classify [SQLSTATE](https://www.postgresql.org/docs/18/errcodes-appendix.html). Use [blocking PIDs](https://www.postgresql.org/docs/18/functions-info.html) sparingly to observe real waits. A blocking session's latest statement may differ from the statement that acquired the contested lock.

[Tokio TaskTracker](https://docs.rs/tokio-util/latest/tokio_util/task/struct.TaskTracker.html) provides retained task completion through root drain. [SQLx connection disposal](https://docs.rs/sqlx/latest/sqlx/pool/struct.PoolConnection.html) remains independent of an HTTP observer. Follow [OWASP logging exclusions](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) and [HTTP acceptance and availability semantics](https://www.rfc-editor.org/rfc/rfc9110.html). Preserve client-visible status and explicit recovery for [W3C WCAG2ICT status messages](https://www.w3.org/TR/wcag2ict/). Backend tests alone cannot establish assistive technology support.

## Verification plan

Prove a real wait chain between an active monitor and Stop. Test an authority timeout separately, same-version token rotation while waiting, a dropped observer during an explicit cleanup retry and loss of the connection on each side of Stop commit. Check the exact capacity code in the transcode case. Keep independent requests, frozen history and all existing refusal, expiry, revocation, profile, foreign ownership and shutdown assertions. Attribute controlled evidence separately from historical failures.

## Controlled baseline

Run `72a47c4a-b1fc-460f-91bf-2c63728062b7` used the original server with the new contention case. A deliberately held household row caused a 503 with `VOD_COMMAND_006` and a five-second Retry-After. The next independent request after rollback saw the missing command as a conflict.

The [test](../../server/src/domains/playback/commands/tests/stop.rs) then started a direct viewer. A fixture transaction held its media row. PostgreSQL identified a monitor blocked on that row and the Stop household lookup blocked by that same monitor. Releasing the fixture allowed Stop and retirement to complete. This proves the monitor can participate in the chain. It does not identify the earlier transcode test's blocker.

With that viewer released, another transaction changed the session token while preserving the session ID and credential revision. The original server authenticated the old token before the change committed, then accepted Stop with 202 after the session wait. The regression requires rejection under the session lock. This case observed access to a released receipt. It did not demonstrate interruption of an active viewer.

## Implementation boundaries

The [retirement module](../../server/src/domains/playback/commands/retirement.rs) owns the HTTP Stop decision and retirement read. The [credential extractor](../../server/src/domains/playback/commands/cleanup_auth.rs) carries only the captured scope and credential digest with transport into the handler. Stop, viewer retirement, operation retirement and withdrawal verify that digest under the locked session. The trusted continuation after an authorized withdrawal fence can retire its parent without replaying the HTTP credential. Authenticated profile switches remain eligible for cleanup. A request losing its credential during the lock wait receives 403. An already invalid token fails initial authentication with 401.

The [admission SQL owner](../../server/src/services/playback_admission/owner/sql.rs) now runs the synchronous Stop completion callback inside its tracked task. It holds the same permit until the callback and result delivery attempt finish. No new queue or background worker is involved. The HTTP caller can disappear without suppressing the callback. Only a confirmed local stopping decision cancels the viewer and wakes its cleanup. A lost commit acknowledgment leaves the client responsible for explicit reconciliation.

The opt-in `duskcue::retirement` debug target distinguishes authentication, Stop, retirement reads, monitor checks, marking, history cleanup and resource or root release. `household_ms` measures the household query including server wait and client round trips. `after_lock_ms` measures from a successful lookup to the start of connection cleanup or the end of an interrupted operation. These observations are local approximations. They neither measure exact PostgreSQL lock ownership nor identify competing requests. The controlled waiting chain uses database evidence without emitting process or viewer identifiers.

## Fault evidence

Windows run `128f34c4-5e12-44b6-8052-0846297a9403` passed the first four Stop cases. During subsequent readiness setup a monitor failed to acquire the household row. The client observed 819 ms for that query including the PostgreSQL lock timeout. The monitor retired the viewer and the fixture failed before reaching its intended wire fault. No blocking PID sample identifies the holder in this failure. A different check recorded 608 ms after acquiring its household lock. Those observations warrant measuring the work inside that lock.

Astra identified a limitation in the first disconnect assertion. Seeing a wakeup on an initial Stop could leave an actual cleanup retry untested. The revised [disconnect case](../../server/src/domains/playback/commands/tests/stop_loss.rs) forces history finalization to fail in the disposable database and checks that the retiring viewer still owns unfinished cleanup. It removes the fault, drops the caller while Stop is waiting for the command row and requires a released reservation, finished history and exactly one Stop event. The wire cases drop the database connection before or after commit and check the durable state independently of the refused request.

## Windows command results

Run `b0b8ebea-9e25-4f1e-b27f-6d3f753dcc56` passed all 56 command cases in 412.39 seconds with managed FFmpeg, HTTP and PostgreSQL 18. The controlled household wait returned the expected refusal after an observed 506 ms household query. The test also confirmed the media row → monitor → Stop chain, then released the blocker and verified retirement. All four credential changes during the locked lookup were refused. The transcode case required the specific capacity response on both refusals.

- The revised observer-loss case completed after the caller disappeared. Both commit faults returned no-store 503 with a five-second Retry-After and recorded an indeterminate I/O outcome. The pre-commit case kept the live viewer. The post-commit case observed retirement or release. Neither signalled an explicit local retry. Independent cleanup preserved one stopped history record.
- The command group emitted 517 retirement events. A scan for URLs, UUIDs, SQL SELECT text and session cookie markers found no matches. Among successful events with both household timings, the nearest-rank 95th percentile of `after_lock_ms` was 61 ms across 47 Stop decisions, 286 ms across 152 monitor checks and 101 ms across 47 history transactions.
- The longest successful monitor sample (474 ms) came from the deliberate contention case. A history transaction during a readiness fault case reached 635 ms, including 551 ms during transition. These figures include injected faults and host scheduling. They are diagnostic evidence for the next experiment, unsuitable as normal workload benchmarks.

## Reconfiguration and remaining risk

The same run failed in the subsequent reconfiguration group. Seven cases passed. During copied-video recovery an active operation status GET returned 403 with `VOD_COMMAND_003` around a PostgreSQL household lock timeout. This status can reflect authority refusal, policy or a retired viewer. The group did not collect a blocking chain or identify the transaction that timed out. It exercised the active status path, distinct from cleanup-only retirement.

In isolated run `b6bc7038-19a6-49d2-bf8f-008a1e8a43e5`, the copied-video case and two format cases passed. A later readiness GET returned 503 with `VOD_COMMAND_006` alongside another household lock timeout. No retry was added to the application or tests.

Isolated Windows run `3ba4b48a-b905-4674-b868-d1e448cc3cf6` passed all 27 reconfiguration cases in 507.56 seconds, including four format cases, profile cleanup, quotas, migration and eight wire faults. The passing command and reconfiguration groups ran separately against the same backend inventory `cf900f3cc704b0fd6735c2fd7bee6798338ab04c0b4b6b86852df411c882e1f9`. No native client or Linux run is claimed.

A read-only [psql watch](https://www.postgresql.org/docs/18/app-psql.html) ran inside that disposable PostgreSQL container until teardown. It used at most 3,000 iterations 200 ms apart, four matches per sample and a 750 ms observer statement timeout. Only observed household query waits triggered blocking PID lookups. The output kept time, elapsed durations, the blocker's activity state and a fixed category of its latest statement. It excluded identifiers, addresses, SQL and parameters.

Of 69 sampled waiter/blocker pairs, 52 blockers were idle in transaction. Seven of the eight observations where the waiting statement had run for at least 200 ms had an idle blocker. At the longest observed query age (470 ms), the blocker was idle after a command-table statement. Query age includes time before the lock wait. Samples can include repeat observations of a wait, miss short waits and add some load within the existing container limits. The result supports checking time between statements, without attributing any earlier timeout to this sample.

## Build checks

The library process first completed with 1,020 passing tests and 18 ignored, but the guard rejected the run for a 10,383 ms memory sample against the 10,000 ms freshness limit. A fresh guarded run passed with the same counts. Strict Clippy retained 18 library and 22 library-test errors. Their messages and locations matched the prior readiness run. The all-target warning pass found no diagnostics on changed files. The two Tonight navigation warnings, two manifest warnings and `proc-macro-error2` compatibility warning remain.

Formatting, whitespace, copyright and relative documentation link checks passed. No open GitHub pull request or Dependabot branch was available for local comparison or cleanup.

## Repository housekeeping

All five disposable containers were removed. The five verified anonymous fixture volumes were deleted after unmount and confirmation of no remaining users. The 30 removed generated files matched the fixture manifests and totalled 6,437,120 logical bytes. Original inputs, compact evidence and reusable Cargo artifacts remain. The host had 11.33 GiB less free space across the series. That system-wide delta includes concurrent work and cannot be attributed solely to the tests. No service was interrupted.

## Next work

The [household wait investigation](VOD_HOUSEHOLD_WAITS.md) follows this plan. It separates active operation reads and preparation from the monitor and history paths. It also supersedes the original Stop wakeup behavior with a signal bound to a specific failed cleanup attempt.

Instrument the isolated reconfiguration test to distinguish monitor cancellation, policy refusal and active operation status failure without logging request identifiers or payloads. Capture the holder and waiter during concurrent preparation, monitor checks and history finalization. Measure the repeated authority lookups in [the ledger](../../server/src/services/playback_admission/ledger.rs) and [the active status path](../../server/src/domains/playback/commands/control/database.rs) before consolidating round trips. Preserve current permission checks, lock order, renewal and revocation timing, fail-closed behavior, cleanup and history. Do not add automatic retries. Follow with Android profile and stronger session changes during pending journal writes and player release.
