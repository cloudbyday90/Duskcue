# Phase 8L · Windows playback reliability

## Scope and acceptance

Start with [the seven Windows failures](../security/TEXT_OVERLAY_RENDERING.md#windows-playback-attempts) and the unchanged Phase 8K server. Reproduce the refusal mechanisms on the guarded PostgreSQL 18 and FFmpeg 8.1.2 workflow. Keep access checks, lock order and strength, ownership, the 60-second lease, one-second monitor, seven regular permits plus one maintenance permit, 500 ms lock, 1,500 ms statement and three-second transaction and outer deadlines. Preserve the 600-second test limits, Docker resources, cancellation and root drainage. No automatic retries, health bypasses, extra connections, production rollout or release.

Require two consecutive complete Windows passes on identical qualification inputs, with all original cases including fault injection, output and process retirement, history, retention and shutdown. Verify each result and absence of its registered database. A success after a failure does not erase that attempt. Keep browser dialog timing separate.

## Evidence and limits of attribution

* Earlier run `0a63c702` reached the competing-configuration test. PostgreSQL logged a household timeout at 02:24:24.059 UTC while an OperationActive transaction recorded 636 ms after acquiring its lock. A monitor still succeeded, then resource retirement, private operation reads, release and HTTP 403 followed. The older logs have no transaction PID linking the failure to a specific owner. Temporal proximity alone cannot identify that caller.
* Earlier readiness and Stop failures recorded lock contention. A separate delivery attempt spent 2,528 ms in acquisition and 471 ms beginning the transaction before the outer deadline. The 503 is the intended temporary refusal when a check cannot complete. An already retired viewer loses configuration access even with an otherwise valid session.
* The two old-viewer failures had no retirement trace. An admission monitor cancels a viewer on a failed authority check, including unavailable storage. An expired local deadline, revoked access or failed renewal can also end the viewer. Distinguish these paths with direct fault checks and timing evidence. Host saturation is a possible amplifier. System utilization alone cannot establish causality.

## Design

[PostgreSQL locking](https://www.postgresql.org/docs/18/explicit-locking.html) serializes conflicting household writes. [Lock and statement timeouts](https://www.postgresql.org/docs/18/runtime-config-client.html) protect different parts of the operation. Keep them independent and use the same absolute [Tokio deadline](https://docs.rs/tokio/latest/tokio/time/) across pool acquisition, setup, work and commit. Avoid queueing additional work behind the database. [PostgreSQL transaction-local settings](https://www.postgresql.org/docs/18/functions-admin.html) let one parameterized statement install all three settings and a fixed diagnostic label.

| Option | Benefit | Cost or risk |
| --- | --- | --- |
| Always close the physical session | Simple failure isolation | Repeated logins and statement preparation, including inside household locks |
| Reuse after acknowledged commit | Less connection setup and warm prepared statements | Requires cancellation-safe discard and transaction-scoped settings |
| Weaken locking or retry refusals | Could hide contention in a test | Can change authorization, ordering or command outcomes. Excluded. |

Use a narrow [SQLx pool connection](https://docs.rs/sqlx/latest/sqlx/pool/struct.PoolConnection.html) guard. Default to discard. Return a session to its original pool only following confirmed COMMIT. Failures still attempt bounded rollback and close when possible. Interruption and missing acknowledgements discard the connection. Maintain the distinction between storage refusal and an uncertain commit. Preserve explicit validation on every access, including monitors. The public catalog lease implements a related pattern with its own read-only contract.

The test-only fault proxy must continue to recognize the exact SQL operation on a reused connection. Use the [SQLx statement cache option](https://docs.rs/sqlx/latest/sqlx/postgres/struct.PgConnectOptions.html) only on those proxy connections and isolate arming to a transaction. Exercise normal cache behavior separately, including backend PID reuse, reset of local settings and disposal after interruption.

## Diagnostics

Correlate UTC events within one owned run. Record fixed operation and phase names, database backend PID, timing, error category and remaining lease time. Use [pg_stat_activity](https://www.postgresql.org/docs/18/monitoring-stats.html) and [pg_blocking_pids](https://www.postgresql.org/docs/18/functions-info.html) at controlled waits to identify blocking relationships. Keep host [CPU deltas](https://nodejs.org/api/os.html) separate from the existing process-tree memory evidence. Do not log credentials, authentication headers, user or playback identifiers, SQL parameters, paths to media, request bodies or configuration values in these diagnostics. Follow [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet).

## Reproduction on December 31

The unmodified server at `77e364f` ran as `fd14494a`. Command qualification passed. Configuration reached its full 131,072-operation fixture. The four pruning counts were 64, 64, 64 and 0. The reserved maintenance permit excluded another cleanup worker, but a live viewer still ran its one-second checks. The last monitor transaction finished at 11:59:55.747 UTC. The test required four uncontended passes without establishing that precondition. No backend PID in that log proves who held the row at that instant.

[PostgreSQL SKIP LOCKED](https://www.postgresql.org/docs/18/sql-select.html) permits a maintenance worker to bypass a busy row. The operation scanner advances its cursor even on a skipped household. A zero count is legitimate. Test it separately with a second database backend holding the real household, require zero removals and an advanced cursor, then roll back this probe to a savepoint. For each full batch establish an uncontended fixture by taking the normal policy fence and same household lock inside the bounded transaction before calling unchanged production pruning. Require **exactly 64** on each pass, 256 total, a live cursor and matching per-viewer, global and physical counts. Leave the viewer running and the plan and timeout assertions intact.

## Refinement after the first candidate

Candidate `53db5bad` proved that connection reuse alone was insufficient. During real simultaneous direct and HLS preparation, PostgreSQL reported a household lock timeout on backend 434 at 12:09:40.271 UTC. At 40.456 the same monitor recorded storage refusal with 56,260 ms remaining. Delivery on 436 completed at 40.543 after 936 ms inside the household lock, then refused the locally cancelled viewer. Readiness returned 403. An earlier monitor on 437 had already failed with 57,909 ms left during a long Current transaction. Four consecutive host samples at 12:09:38–41 showed 100% busy. The overlapping holders and CPU samples are circumstantial. The matching timeout, monitor failure, cancellation and refusal are direct evidence.

Reduce round trips while each lock is held. Use a [materialized lock query](https://www.postgresql.org/docs/18/queries-with.html) to sample database time after obtaining the reservation. Read a bound command, the effective policy and the existing output-permission function together after locking the policy. Retain typed policy validation, ambient verification and the final receipt read. Fetch the profile and its two library lists in one consistent statement using [array subqueries](https://www.postgresql.org/docs/18/sql-expressions.html). This reduces network waits, with larger individual projections. Never reuse an authorization decision between checks. Preserve the session, file and library locks and reserve the original error paths for unsupported or missing authority.

## Windows timing evidence

Use nearest-rank percentiles of successful committed readiness and retirement transactions that have comparable labels across versions. Exclude the new Command, Use and Renewal labels and all failed transactions. Each acquisition entry gives median / p95 in whole milliseconds. Zero means below one recorded millisecond. The last two columns cover only transactions reporting household acquisition. Elapsed time after the lock includes client scheduling and acknowledgment of commit. It bounds the observed critical section, without claiming exact server lock duration.

| Run | Group | Commits | Pool ms | Begin p95 ms | With lock | After lock p95 / max ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `fd14494a` | Commands | 789 | 71 / 135 | 25 | 696 | 101 / 337 |
| `fd14494a` | Configuration, partial | 688 | 71 / 129 | 22 | 664 | 98 / 439 |
| `53db5bad` | Commands, partial | 596 | 0 / 8 | 10 | 508 | 83 / 936 |
| `b09349db` | Commands | 747 | 0 / 2 | 5 | 653 | 50 / 151 |
| `b09349db` | Configuration | 723 | 0 / 4 | 5 | 690 | 49 / 691 |
| `259bfbb1` | Commands | 751 | 0 / 2 | 5 | 657 | 47 / 161 |
| `259bfbb1` | Configuration | 735 | 0 / 4 | 7 | 702 | 57 / 966 |

### Directed checks

* At 12:16:52 UTC in `b09349db`, the database wait graph joined monitor backend 108 to media-file holder 106. Backend 108 returned a lock error, the monitor cancelled and confirmed release left 58,030 ms on the unchanged lease. The same authenticated configuration read went from 200 to 403. The second exercise left 58,977 ms. Cleanup-only status remained readable.
* Stop backend 114 waited on household holder 113 for 502 ms. In `259bfbb1`, 112 waited on 111 for 505 ms. Both returned a no-store 503 with Retry-After and the expected public error. An independently exhausted pool refused an operation in the acquisition phase. Neither situation grants access or renews a lease.
* Two successful transactions reused one PostgreSQL backend and restored its original local settings. A refused transaction and cancellation during the action each forced a new backend. Lost BEGIN and COMMIT responses still exercise the existing fault cases. Normal clients retain statement caching. Only the wire-fault proxy requests uncached statements so it can identify the intended statement even on a warm connection. Arming ends on transaction completion.
* Busy-household probes paired 623 with 625, then 627 with 624. Both skipped and advanced. Each uncontended four-pass check subsequently removed exactly 256 eligible rows with all three accounting views consistent.

The PostgreSQL container keeps its original 40-line log tail. A successful long run can rotate the early fault messages out of that tail. The tests query PostgreSQL for the waiting and blocking backends while the locks are live. The command log retains the sanitized join and outcome. Backend PIDs are local to one database lifetime.

## Qualification and recommendation

Two consecutive complete Windows passes, `b09349db` and `259bfbb1`, each finished 23 tests in 12 groups. Both included the previously failing retirement and configuration scenarios, five-minute-plus old viewer, quota and commit faults, real HTTP and FFmpeg, output drainage, root deadline and Stop. Each retention run recorded 313 committed MonitorCheck events and 26 committed Renewal events. All five temporary database containers, including the independent admission suite, were absent after cleanup.

* The same 949-file qualification input digest was `0ddfe73f612d738989d028cfc102f9e0929631ea713b4942e479c684cfbb5a1e`. The Windows driver digest was `26b033267db11f0ef7e2874b99c25acf497be3357ecf7e1e5946ec81ddfb2fac`. All four attempts used the same PostgreSQL 18 image, `sha256:6ffe8a1f493d046f17c6ba72238347d9b9c63bf90d1dd385ecee394942eaf8bc`.
* FFprobe compared packet payload digests, timing, sizes, flags and stream properties across all four generated fixture sets. All six media comparisons matched. The five MP4s were byte-identical across runs. The regenerated MKV container hashes differed despite matching packet evidence. Preserve per-run hashes.
* Strict Clippy passed for default and playback qualification builds. The locked all-target check reported zero future-incompatibility warnings. Library tests passed 1,069 with 18 ignored. The separately guarded shared admission test passed. Tooling passed 64 with two platform skips. No changes to Cargo.lock, application protocols or enforcement.
* Read the group log and its `result.json` under the individual local run directory. The `hostCpu` arrays hold epoch milliseconds and approximate system busy percent once per second, capped at 1,800 entries per group. Null denotes unavailable counters. The baseline had a separate sampler starting partway through commands. Match CPU samples to UTC trace times inside the same run. Keep the guard's memory receipts independent.

**Recommendation.** Retain commit-only reuse, transaction-local limits, grouped reads, independent fault probes and the original fail-closed behavior. The two successful command runs had median busy CPU of 67% versus 76% for the partial baseline CPU series. Configuration medians were 71% and 80% versus 81% at baseline. The final runs still reached saturation. Workloads and scheduling varied. Treat the timing differences as observations, without attributing a percentage speedup to one edit. A committed monitor recorded 966 ms after household acquisition. Another caller can still reach its own 500 ms lock timeout during such a hold. A lock timeout bounds waiting for a lock, not the duration of holding one. Continued loss of storage authority must still retire playback. Do not infer that every earlier failure had this exact cause.
