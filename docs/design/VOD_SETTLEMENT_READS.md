# Profile changes and VOD settlement reads

## December 28, 2026 review

The [last Android run](ANDROID_AMBIENT_RENEWAL_RECOVERY.md#combined-gate-remains-incomplete) switched profiles with an unconfirmed checkpoint. Withdrawal returned 202. The native HTTPS read and the independent HTTP helper both returned 200. The final Dart HTTPS read received an upstream 503 with `VOD_COMMAND_006`. No matching deadlock or timeout appears in the retained PostgreSQL tail. That evidence cannot identify the failing phase.

Astra traced two independent database transactions per GET and found that capacity, identity conflict and permission refusal have distinct codes. Connection acquisition, lock contention, the outer deadline and an unconfirmed commit can all lose detail at the HTTP boundary. Preserve the three observers and distinguish those cases before drawing conclusions.

## Recommended changes and costs

| Approach | Benefit | Cost or limitation |
| --- | --- | --- |
| Keep independent authentication and settlement transactions | Reuses the command extractor unchanged | Two fresh connections, two commits and two opportunities for transient failure |
| Authenticate and inspect under one retained admission permit | Bounds the entire GET to one existing three-second transaction and removes a pool round trip | Authentication and inspection share the deadline |
| Read the receipt, parent and permanent cutoff in one statement after locking authority | A concurrent receipt lock need not block an observer. Every field reflects one committed snapshot | An in-flight withdrawal may still appear pending. Clients must wait for confirmed settlement |
| Retry a refused assertion or extend deadlines | Can mask a brief stall | Loses the independent result and changes agreed limits. Reject this option |

Use the existing Rust, Tokio, SQLx and PostgreSQL 18 stack. Keep current session, account, credential version, transport, instance compatibility and household checks. Authenticate before disclosing path errors. An old profile may clean up on the same session. A missing row alone never proves settlement. Preserve the [withdrawal contract](VOD_START_SETTLEMENT.md), including exclusive mutation locks, confirmed commit and counted ownership. No new client protocol, replay, grace period or production attachment.

## Evidence and official guidance

Use fixed phase names, elapsed milliseconds and allowlisted error classes in opt-in diagnostics. Omit identities, tokens, URLs, driver text, query contents, binds and response bodies. [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) covers sensitive exclusions. [PostgreSQL error codes](https://www.postgresql.org/docs/18/errcodes-appendix.html) distinguish lock refusal, cancellation and deadlock. Preserve [transaction-local timeouts](https://www.postgresql.org/docs/18/runtime-config-client.html) and [SQLx connection disposal](https://docs.rs/sqlx/latest/sqlx/pool/struct.PoolConnection.html).

[PostgreSQL Read Committed](https://www.postgresql.org/docs/18/transaction-iso.html) gives each ordinary SELECT a consistent statement snapshot. [Row locks](https://www.postgresql.org/docs/18/explicit-locking.html) still serialize changes to authority. Only use committed evidence for a positive result. Preserve no-store and [HTTP 503 with Retry-After](https://www.rfc-editor.org/rfc/rfc9110.html) for unavailable storage. Keep the existing accessible status and explicit recovery controls per [W3C WCAG2ICT](https://www.w3.org/TR/wcag2ict/).

## Acceptance

Reproduce the refusal under a controlled receipt lock before changing the read. Test a real profile switch, withdrawal and repeated independent observations. A held authority lock, changed credentials or an uncertain commit must still prevent success. Keep the worker guard, all 23 Android journeys, PostgreSQL attribution, existing resource limits and the independent settlement assertion. Distinguish controlled reproduction from evidence of the historical cause.

## Implementation

The [credential extractor](../../server/src/domains/playback/commands/cleanup_auth.rs) passes a digest and transport to the owned read. The service authenticates before evaluating the identifier, locks the instance, policy, household and session in the established order and matches the digest again under the session lock. A profile change does not grant new viewing authority. Only the original account, session, credential revision and transport can observe an existing intent.

The [snapshot query](../../server/src/domains/playback/commands/settlement/snapshot.rs) joins the permanent cutoff, intent and reservation by the requested UUID. A missing intent with a legacy parent is a conflict. A promoted intent with an absent or inconsistent parent fails closed. A pending, uncommitted fence cannot authorize release. Withdrawal retains the write lock and commits the fence before signalling local cancellation. Both paths use the same projection.

The [diagnostic scope](../../server/src/services/playback_admission/observation.rs) lives inside the retained SQL task. Enable the `duskcue::settlement` debug target to capture one fixed-size event per observed transaction. Report acquisition, setup, authentication, instance, authority, compatibility, snapshot, commit and cleanup durations. A zero duration can mean a sub-millisecond or unreached phase. The last phase and failure class distinguish a rollback after refusal from an unconfirmed commit. Time spent rolling back and explicitly closing is separate from the query. Time is measured locally. The trace gives no proof of cleanup or server-side completion by itself.

## Controlled findings

In run `db80da27-2de1-4ffe-a8a6-2453981cfff7` the original server acknowledged two reads after profile change and confirmed release. A second PostgreSQL connection then held the intent row. The third read returned 503 with `VOD_COMMAND_006` and PostgreSQL logged a lock timeout. This establishes a reproducible failure mode. There is insufficient evidence to attribute the December 27 incident to that same lock.

The first patched run `c95f3379-56d8-4933-af61-c260d49d3078` passed the receipt, authority and commit-interruption cases. The authority refusal reported `lock_unavailable`. Both connection losses reported `io` at commit with an indeterminate outcome. Later, a separate readiness request in the credential-revocation case received 503. PostgreSQL identified a timeout at the household row lock. Keep this refusal visible and preserve the 500 ms lock limit.

After adding token-rotation coverage and separate cleanup timing, run `da0b69db-5198-48e3-87a4-cc4178ef4957` passed the settlement regressions but failed a readiness GET before the policy changes. The retained PostgreSQL tail did not establish why it returned 503.

Run `60d7f41d-fc1c-4c3d-85ba-1ed469ab635a` passed all 45 command cases in 299.50 seconds with the same source digest. Two ordinary reads and the third read under an intent lock saw the committed release. An uncommitted withdrawal stayed pending. An authority lock still produced no-store 503 with a five-second Retry-After. Token rotation while waiting on the locked session produced 403, then reuse produced 401. A malformed path with an invalid credential returned 401 before disclosing the path error. The existing transport, expiry, shutdown and pruning checks passed. Neither side of a simulated commit interruption yielded a successful response. Cleanup completed in each attempt.

The cookie-based regression uses the database to switch the profile. The Android journey covers the actual profile API and bearer transport. The diagnostic read under session contention recorded 510 ms in the authority phase and 3 ms for cleanup. The two commit probes both identified an I/O failure at commit. These controlled observations apply to the test environment.

## Combined Android outcome

On December 28 run `0ebf5858-2eb1-4e4b-8820-93d9a6d8dbfc` passed the independent FFmpeg worker guard and all 23 journeys on one managed run. The [qualification record](../ci/ANDROID_AMBIENT_QUALIFICATION.md#december-28-settlement-regression) includes the earlier fixture failure. The same profile-switch withdrawal returned 202 followed by three complete 200 responses over HTTPS and one complete context-bound 200 over HTTP. All 32 ambient settlement traces reached commit without an error. The app retained explicit reconciliation. The gateway injected no successful settlement result.

The backend inventory was `0eaf81195545fac27115bbdd1576e6fd342d65c59adfa054baafd23e0588a509` in the passing server and device runs. The combined run used Android tooling `a111d6b8cce39d606237580ba5eda64552f578b55f69cfa2add4dc8e657a35d7`. The qualification and production debug APKs matched the [previously verified mobile input](ANDROID_AMBIENT_RENEWAL_RECOVERY.md#focused-android-outcome). No application, SDK, dependency, resource limit or release setting changed.

## Additional checks

The first library binary passed but the wrapper recorded a stale 10,214 ms memory measurement against a 10,000 ms limit. Its process identity check refused termination. The guarded repeat `2026-12-28T11-48-16-130Z-ddb8a9b6-66c5-4b96-a7d5-1313857e062d.jsonl` completed with 1,020 passed, 18 ignored and no interruption. Rust formatting and copyright checks passed. Strict Clippy failed on 18 library warnings and 22 library-test warnings including duplicates. An all-target diagnostic completed with no warnings in changed files. Existing navigation test, manifest and future dependency warnings remain separate.

GitHub reported no open pull requests or Dependabot branches at both checks. No PR was available for local trial or rebase. Keep the [SvelteKit security migration](../ci/SVELTEKIT_3_UPGRADE_REVIEW.md#december-27-review) separately tracked.

## Next work

Trace the separate readiness failures through the pending, load, current-output and delivery checks. Exercise overlapping admission and observation for the same household with a controlled lock holder and bounded connection faults. Keep the authority lock, read deadlines and refusal assertions. The original Android 503 and subsequent intermittent readiness refusals have no proven common cause. Follow with profile and stronger session transitions while storage and player release are still completing. Production attachment and shared-cap enforcement remain disabled.
