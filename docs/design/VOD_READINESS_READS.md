# VOD readiness under concurrent admission

## December 28, 2026 review

The [settlement qualification](VOD_SETTLEMENT_READS.md#controlled-findings) exposed two refusals on the separate playback status route. One PostgreSQL log shows a timeout acquiring the household row. The other refusal lacks database attribution. Neither identifies a common cause with the earlier Android incident. A successful rerun does not explain an earlier refusal.

Astra traced two transactions that each lock the same household and validate the session before a ready result reaches two additional checks. The first two transactions can observe different commits. The later checks enforce the active reservation, current output, media identity and delivery authority. Keep their independent validation, lock order and cancellation behavior.

## Options and recommendation

| Approach | Benefit | Cost |
| --- | --- | --- |
| Instrument the existing transactions alone | Retains identical locking behavior | Still pays for two context checks and a separate clock read on a miss |
| Inspect the committed intent and command together under current authority | One initial connection and commit. A receipt writer alone cannot stall inspection. Pending and promoted evidence agree | A change still in progress becomes visible only after commit. The household lock can still time out |
| Combine delivery with the initial lookup | Fewer round trips | Changes the instance and household lock order and risks holding locks across filesystem work |
| Wait longer or retry a refusal | Can hide transient stalls | Changes the resource contract and masks the failure under test |

Use the second option with opt-in diagnostics. Keep the locked Rust, Tokio, SQLx and PostgreSQL stack. Preserve the [command protocol](VOD_COMMAND_DELIVERY.md), [reconfiguration rules](VOD_RECONFIGURATION.md), [Start fencing](VOD_START_SETTLEMENT.md) and [admission limits](PLAYBACK_ADMISSION.md). This work concerns the authenticated status GET only. Start reconciliation, Stop, renewal, withdrawal, publication and delivery retain their own checks. Leave production attachment and shared caps disabled.

## Read and diagnostic boundaries

- Validate the current account, session, credential revision, selected profile, binding and transport under the existing policy and household locks. Scope both sides of the lookup to that household. Validate the intent even after promotion. Check the command fingerprint independently. Preserve legacy parents, UUID expiry and unknown status without creating a receipt.
- Use one [PostgreSQL Read Committed statement snapshot](https://www.postgresql.org/docs/18/transaction-iso.html) for the intent, reservation and command. [Row locks](https://www.postgresql.org/docs/18/explicit-locking.html) remain necessary on authority and mutation paths. No in-flight state authorizes playback. Only respond after confirmed commit. Recheck the live output and authorize delivery separately before returning playable metadata.
- Retain the three-second database operation budget, [transaction-local timeouts](https://www.postgresql.org/docs/current/runtime-config-client.html) of 500 ms for locks and 1,500 ms for statements, and [SQLx connection disposal](https://docs.rs/sqlx/latest/sqlx/pool/struct.PoolConnection.html). Keep admission permits and shutdown ownership unchanged.
- Carry the read stage into each retained task. Use [Tokio task-local scopes](https://docs.rs/tokio/latest/tokio/macro.task_local.html) for per-transaction timing and classify [database errors by SQLSTATE](https://www.postgresql.org/docs/18/errcodes-appendix.html). Separate gate and local refusals from acquisition, authority, snapshot, commit and cleanup. Follow [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) by excluding identifiers, credentials, URLs, SQL, driver messages, paths and response data.
- Preserve no-store and [HTTP 503 with Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html). Keep independent client assertions and accessible status and recovery controls consistent with [WCAG2ICT status messages](https://www.w3.org/TR/wcag2ict/). There is no client or visual change.

## Acceptance

Exercise a real pending or promoted receipt under contention. Use [PostgreSQL blocking evidence](https://www.postgresql.org/docs/18/functions-info.html) in the isolated test to establish actual overlap between an admission and status read. Verify that a held household lock still refuses access, and that a later independent GET returns the same output and lease. Interrupt the lookup before and after COMMIT, require a refusal in both cases and check that observation cannot allocate a viewer, move history or extend a deadline. Preserve the existing command tests and budgets.

## Implementation

The [status service](../../server/src/domains/playback/commands/service.rs) sends only GET through the [readiness lookup](../../server/src/domains/playback/commands/settlement/readiness.rs). One retained transaction checks authority and projects the two household-scoped sides of the start. The shared intent classifier checks the actor and profile revision before interpreting promotion. A promoted intent must agree with the reservation instance and original command hash. Missing evidence for a promoted command fails closed. A legacy command without an intent still requires a valid fingerprint. An unknown ID uses the existing cutoff check in the same transaction.

The [response builder](../../server/src/domains/playback/commands/representation.rs) still runs separate current-output and delivery transactions for a playable result. The GET now uses one initial transaction for pending, missing or promoted state, down from two for a promoted command and three for a miss. Ready requires three transactions in total. Those counts exclude route authentication. Filesystem checks remain outside the transaction.

Enable the `duskcue::readiness` debug target for [bounded diagnostics](../../server/src/services/playback_admission/observation.rs). The request marks lookup, current output, delivery and projection. Each owned database task captures its stage before spawning. It records connection acquisition, transaction setup, authority, snapshot work, commit, cleanup and any classified failure even if the HTTP observer leaves. A separate refusal event reports the outer stage and admission error, including local failures where no SQL task starts. A zero duration may mean an unreached phase or less than one millisecond. No per-request identifiers are logged, so overlapping events alone cannot prove which transaction blocked another.

## Controlled evidence

On the original server, run `aaa086b0-50f9-40e9-9be7-af7fa4401f7e` first produced the intentional authorization timeout. The test then confirmed a blocked admission and status reader on the same household. During subsequent preparation the readiness poll failed with `VOD_COMMAND_006`. PostgreSQL recorded a second timeout on the household row. This occurred before the test acquired the receipt lock. The run establishes the symptom and leaves the holder of that second lock unidentified.

The [regression suite](../../server/src/domains/playback/commands/tests/readiness.rs) samples blockers only in the isolated overlap case. It reports a fixed activity category, wait state and transaction age. That sample describes the blocking connection's current or last query. It cannot establish which individual statement took the lock. The six wire faults target the initial projection, the current output and delivery metadata independently, on each side of commit.

The first patch run `c3220455-a0c5-4ac2-8ed8-ee883d3adb7e` passed the contention case and all six commit faults. A subsequent Stop in the transcode-cap case returned 503 instead of 202. All three preceding readiness transactions committed successfully. The PostgreSQL tail shows another household lock timeout. The evidence does not identify which operation held the lock or establish a fault in the preceding GET.

Astra's follow-up review found that sampling stopped after two seconds and could skip checks during pool pressure. The final test reserves one of the existing four fixture connections while waiting for publication, samples at most 200 times at intervals of at least 100 ms within the twenty-second readiness poll and reports the sample count. The server distinguishes local, admission gate and transaction refusals. The test helper keeps the HTTP status and bounded numeric error code on refusal and omits the response body.

## December 28 outcome

Windows run `15f0857a-c3dd-4501-9c18-ae4fd7920c57` passed all 52 command cases in 241.28 seconds with the original runtime guard. The backend inventory was `a92de12445dc945cc818264f1d36b47fa02271ec4218c264e8aaae9ce6bc2d6a`. This qualification used real HTTP, PostgreSQL 18 and managed FFmpeg fixtures. No native client suite was run for this backend change.

- The deliberate household lock refused at the authority phase with `lock_unavailable` after 503 ms in that phase. The independent GET after release remained unknown. The blocked Start and status reader then produced a confirmed waiting chain. The early response exposed no playable result.
- The later receipt lock allowed the same ready result, output identity and lease. Six publication samples found no sustained blocker during that successful poll. An uncommitted withdrawal did not change the pending response. A pruned ID returned 410.
- Two connection faults per stage reported commit I/O failure and indeterminate outcome. All six returned no-store 503 with a five-second Retry-After. Independent reads preserved the output and deadline, with one reservation, command and history row. No request was retried by the server.
- There were 196 readiness transaction events. A check of those events found no URL, UUID, SQL SELECT or session cookie text. Neither the original Android failure nor the separate Stop timeout has been attributed to a specific competing transaction.

The guarded library run passed 1,020 tests with 18 ignored. Formatting, copyright and whitespace checks passed. Strict Clippy retained the existing 18 library and 22 library-test errors, including 18 duplicates. The all-target warning pass found no diagnostics in changed files. Two Tonight navigation warnings, two manifest warnings and the existing future compatibility warning for `proc-macro-error2` remain.

All three run containers completed cleanup. The three verified anonymous test volumes and 18 manifest-matched generated media files were removed. Retained evidence includes both unsuccessful attempts. No application storage, shared service or toolchain changed. GitHub returned no open pull requests or Dependabot branches at either check.

## Next work

Trace Stop contention during simultaneous viewer checks and retirement. Determine which operation holds the household lock and whether Stop can use a single locked validation and transition. Keep current authorization, exact cleanup ownership, history semantics, the 500 ms lock timeout and independent failures. Then qualify Android profile and stronger session transitions while journal writes and player release are still pending.
