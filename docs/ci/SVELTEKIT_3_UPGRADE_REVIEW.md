# SvelteKit 3 dependency PR review

See the [coordinated migration and application results](SVELTEKIT_3_MIGRATION.md) for the December 28 implementation. The closed dependency-only change remains unmerged.

## December 28 alert review

GitHub returned no open pull requests and no remote Dependabot branches. Five alerts remained open. Four affected `@sveltejs/kit` and one affected the Rust dependency graph. Alerts 40 and 38 list 3.1.1 as the first patched Kit version. Alerts 33 and 32 list 3.0.0. The [high-severity advisory](https://github.com/advisories/GHSA-3r8g-jcqq-3p5j) concerns form parsing for remote functions. Dependency presence alone does not establish application exposure.

After the [Android combined pass](ANDROID_INTERACTIVE_DIAGNOSTICS.md#combined-acceptance), prioritize the supported Kit migration. Recheck advisories and adapter compatibility at implementation time. Preserve the Vite security update, validate both the built server and static client, and verify authentication, request handling, accessibility and normal navigation. The migration addresses multiple dependency alerts but changes application configuration, so require real build and browser evidence before adoption. Address the Rust alert independently. No dependency changed during the diagnostics work.

## December 27 review

**Final disposition.** At the maintainer's request, #6 was closed without merging. The remote branch contained only the bot's rejected dependency commit. An exact-tip deletion removed the branch. The PR ref still resolved to `7ba19d1`, and main stayed at `47e40ef` during cleanup.

The subsequent GitHub alert check on December 27 returned five open entries. Four concern Kit, including one [high-severity remote functions advisory](https://github.com/advisories/GHSA-3r8g-jcqq-3p5j). One concerns the Rust dependency graph. Closing the PR resolved none of these alerts. Treat 3.1.1 as the minimum fix for that advisory and verify current supported releases, matching adapters, application configuration and both build targets before adoption. The reviewed PR proposed 3.1.0.

The renewal increment rechecked the sole open PR, #6, against `47e40ef`. The head and both tested files remained identical. GitHub again refused `gh pr update-branch 6 --rebase` due to conflicts. The earlier bot refusal still applies. The patch also predates the [Vite security update](../security/DEVELOPMENT_TOOLING_SECURITY.md#december-27-2026-vite-maintenance). Preserve that update and test a supported, patched Kit migration separately.

The random draw across the two open Dependabot PRs selected [#6](https://github.com/cloudbyday90/Duskcue/pull/6). The fetched head `7ba19d1fbc843d0c13e13b7752a6f99765c2f810` contains only the previously tested manifest and lockfile blobs. Their exact local trial failed configuration. The proposed Kit 3.1.0 also predates the 3.1.1 fixes below. GitHub refused a normal branch rebase due to conflicts. Keep the current web stack until a patched major migration passes the application checks.

The [documented rebase command](https://docs.github.com/en/enterprise-cloud%40latest/code-security/reference/supply-chain-security/dependabot-pull-request-comment-commands) also ran. [Dependabot declined to rewrite the branch](https://github.com/cloudbyday90/Duskcue/pull/6#issuecomment-8131808170) because it detected external edits. The initial review therefore avoided recreating the PR. The later comparison with main established exactly which commit was unique before the maintainer requested closure. The compatible [cookie patch](../security/COOKIE_0183_REVIEW.md) was tested independently.

## December 2 status

[Dependabot #6](https://github.com/cloudbyday90/Duskcue/pull/6) is the only open PR. GitHub reports it as conflicting and the supported rebase command refuses. Remote head `7ba19d1fbc843d0c13e13b7752a6f99765c2f810` and the package blobs match the earlier local trial. Neither web nor desktop inputs changed in the ambient increment. The known configuration failure still applies and the compatible maintenance versions stay in use. The PR remains open and unmerged. [GitHub's Dependabot PR documentation](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/manage-dependabot-prs).

GitHub reports seven open entries across five advisory identities. The two high entries refer to one remote functions advisory reported against both web manifests. Two moderate entries likewise refer to one remote batch-query advisory. Both list a fix in Kit 3.1.1, which is newer than PR #6's 3.1.0. The published preconditions involve experimental remote functions. A source search found no matching feature flag or remote-function imports in the current app. The separate moderate Rust cookie alert lists 0.18.3 as the fix and has specific encrypted-cookie and fork preconditions. Review each applicable deployment before changing dependency versions or closing alerts. [SvelteKit remote functions advisory](https://github.com/sveltejs/kit/security/advisories/GHSA-3r8g-jcqq-3p5j), [SvelteKit batch-query advisory](https://github.com/sveltejs/kit/security/advisories/GHSA-6cf5-gc4q-fm3x), [cookie project advisory](https://github.com/rwf2/cookie-rs/security/advisories/GHSA-8wcq-xq25-7fhm).

The ambient seek increment checked the open PR pool again and found only #6 at the same head and package blobs. GitHub's rebase command again refused because of conflicts. The earlier local configuration failure applies to this exact patch. The PR remains open and the app retains its current package graph. [GitHub branch synchronization](https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/keeping-your-pull-request-in-sync-with-the-base-branch).

## Ambient qualification continuation

GitHub MCP again returns only open/unmerged [PR #6](https://github.com/cloudbyday90/Duskcue/pull/6), so the requested random selection has one member. Exact head remains `7ba19d1fbc843d0c13e13b7752a6f99765c2f810`, two commits behind/one ahead of starting main `886cd47`. Both package blobs match the earlier locally applied/tested major patch. Its configuration failure and affected target versions remain applicable; no redundant incompatible trial or major adoption occurs.

The authorized CLI rebase refuses due to conflicts with the qualified maintenance package floors. A proposed isolated-index conflict resolution and exact-head-lease PR force-push is rejected by automatic approval review as **“blocked by policy” before command execution**. No private index, commit object or branch update is created by that rejected command; no alternate tool or language is used to bypass it. The PR remains unchanged, conflicted/unmerged and unadopted. Main's working tree/index and the qualified web stack are preserved. Future maintainer resolution remains pending; no release.

## November execution-gate continuation

GitHub MCP again identifies exactly one open/unmerged candidate, [PR #6](https://github.com/cloudbyday90/Duskcue/pull/6). Single-ref Git evidence establishes one behind/one ahead of starting main `ddbd7ac`. The connector has no branch-update action, so the authorized saved-login CLI rebases the existing branch once with process-only environment-token bypass and restoration. Verified head **`7ba19d1fbc843d0c13e13b7752a6f99765c2f810`** is parented to **`ddbd7ac76e56a23548fbd60c3cea787328d979b9`**, zero behind/one ahead. Both package blobs match the prior head exactly. No merge, comment, feature branch, redundant incompatible local trial or major adoption occurs.

The [initial install gate](SVELTEKIT_SECURITY_BOUNDARIES.md#execution-gate-and-build-output-ordering) is again memory-refused, then passes after operator memory cleanup. Astra corrects the shared Node/static build-output consumption order. The compatible graph receives the separately reviewed [Node 5.5.8 patch](../security/SVELTEKIT_NODE_SECURITY_PATCH.md), with actual baseline/fixed SSE proof and thirteen passing Windows boundary cases. This does not qualify PR #6's different major graph: its earlier exact-patch configuration failure remains applicable. No redundant incompatible trial or adoption occurs. Do not repeatedly rebase to chase this task's later main commits. No release.

## November matrix continuation

GitHub MCP again returns only open/unmerged PR [#6](https://github.com/cloudbyday90/Duskcue/pull/6), so the random-choice pool has one member. Exact Git comparison establishes two commits behind/one ahead of starting main `78686c1`. The connector has no rebase action; the authorized CLI rebases the existing branch once using the saved login only in the request process, restoring its environment afterward. No comment, merge, checkout, temporary index or new branch is needed.

Single-ref fetch verifies head **`397b4f30ecceddd53624cb05333a16f26cc4d152`**, parented to starting main `78686c1adc962cf50d48df27292af9b54742e8bd`, zero behind/one ahead. Both dependency blobs are unchanged from the previous head: `a54e3d5e3d5d914ff625ef1f12b1949cffe86845` and `bc8a8581bc1e75ffe700d6319688dc8ddca1c74e`. The prior exact local configuration failure remains applicable; do not reinstall an identical known-incompatible patch or adopt affected major targets. Its application migration remains separate and unmerged. Do not chase this task's later main commits with another rebase.

The [compatible candidate's matrix source](SVELTEKIT_SECURITY_BOUNDARIES.md#current-source-outcome) instead gains actual-package/browser/Windows test lanes and 46 passing independent orchestration cases, while clean-install/runtime admission remains blocked. This is neither a new major-upgrade pass nor local verification of the security patch. No release.

## November 14 boundary-runner continuation

GitHub MCP finds only open/unmerged PR #6. Head `6c739a8798b698f9d57da587e17ac79bea91d360` is two commits behind/one ahead of starting main `13bd049`. Its unchanged major patch remains inapplicable to the compatible-patch qualification: the prior exact local trial fails configuration, and its proposed major versions are themselves affected by the moderate advisories. No redundant trial or major adoption is performed.

The installed CLI's authorized automatic rebase refuses due to conflicts with the new package floors. A narrowly scoped conflict resolution uses an isolated temporary Git index, preserving both existing PR package blobs exactly and taking every other file from starting main. It creates a new commit parented to `13bd049`, with original bot authorship and the current committer, without checkout, worktree or new branch. Before publishing, exact file/blob, parent, repository, current remote head and unchanged main working-tree/index checks pass. The existing PR branch alone is updated with a force-with-lease bound to its exact old head. This is the requested history rewrite; main is not force-pushed. No comment or merge is sent.

Remote verification establishes new head **`6a8fb603027b1c373dce5d410676a8cd8fc3f57e`**, zero behind/one ahead of that starting main. Both dependency contents remain identical to the previously trialed PR. The temporary index is removed through exact native file operations and its empty directory is retired. Do not chase this task's subsequent main commits with another rebase. A coordinated, patched-major migration remains separate; the PR is unmerged/unadopted.

Authenticated provider reads now show alerts **37/36 fixed at `2026-11-14T23:16:04Z`**, while low alerts **34/33/32** remain open. No alert is manually dismissed. This confirms dependency-graph status only; [local updated-package verification](../security/SVELTEKIT_2_SECURITY_PATCH.md#production-boundary-runner-continuation) is still blocked. [The boundary runner](SVELTEKIT_SECURITY_BOUNDARIES.md) has 30 passing infrastructure cases; it does not establish production framework behavior or complete security qualification. No release.

## November 14 compatible-patch continuation

GitHub MCP again identifies only PR #6, open and unmerged. The requested random selection therefore has one candidate. A single-ref fetch establishes head `5d7f013e183d1dc35b263ee7e78e2925fccff407` is three behind/one ahead of starting main `c70b29a`. The connector has no rebase operation; the installed CLI rebases the existing branch once under the standing authorization, using the saved login only within the request process and restoring environment tokens afterward. No remote comment, merge or local feature branch is created.

The first immediate fetch still observes the old head while the provider updates asynchronously. A later read verifies `6c739a8798b698f9d57da587e17ac79bea91d360`, zero behind/one ahead of that starting main. Both package files are byte-identical to the old head. The known configuration failure and affected major targets remain; no redundant major installation is performed. Do not repeatedly rebase to chase this task's later commits. Future coordinated major work must refresh the PR against the new package floors and choose patched targets.

Instead, the [compatible patch authority](../security/SVELTEKIT_2_SECURITY_PATCH.md) records the independent Kit 2.70.4/static 3.0.11 candidate, registry identity/integrity checks and unchanged consumer graph. Guarded baseline and candidate clean installs both refuse before execution. The installed graph remains old; no new local major/minor application pass, vulnerability remediation or alert closure is claimed. Astra also confirms the cache-header backport in tagged 2.70.4, superseding the earlier 3.0-only reading below. No release.

## November 14 Astra continuation

GitHub MCP identifies exactly one open candidate, [Dependabot #6](https://github.com/cloudbyday90/Duskcue/pull/6). Thus the requested random choice has one member. The old head `de5310dcabfa52cdd5c17528683e6327edf6fd6d` was four commits behind/one ahead of main `883cd4c`. The connector has no rebase action. Under the existing stale-PR and saved-login authorization, the installed CLI rebases the existing PR once with only its request-process environment tokens bypassed and restored afterward; no comment, merge or local feature branch is created.

A single-ref fetch verifies new head `5d7f013e183d1dc35b263ee7e78e2925fccff407`, zero behind/one ahead of that main checkpoint. Exact comparison against the old head shows no changes to either package file. Relevant web/desktop inputs remain unchanged since `07bd206`. The previous local application/install trial and `config_file_unsupported` failure therefore remain applicable; this continuation performs no redundant installation and claims no new migration pass. Retain the locked graph and unmerged PR pending a coordinated SvelteKit configuration/runtime/cookie migration. Do not repeatedly rebase to chase this task's later source/documentation commits. No release.

### Dependency-alert follow-up

The November 14 push reports five open Dependabot alerts. The connector exposes no alert-reading capability, so the previously authorized saved-login CLI reads metadata with environment-token bypass confined to the request process. MCP opens the primary advisories identified by those actual API references. All five belong to the unchanged web lockfile, not new Android dependencies. This is an inventory of reported alerts, not an application-exposure assessment; none is dismissed or claimed fixed.

| Alert | Reported severity/package | Reported patch / next evidence |
| --- | --- | --- |
| [#37 upstream advisory](https://github.com/sveltejs/kit/security/advisories/GHSA-mw6w-2fmv-pvw3) | Moderate, `@sveltejs/kit`; malformed-path rewriting with `reroute` can crash adapter-node | Upstream fixes are **2.70.4** and **3.1.1**. Review the affected application path and qualify a same-major patch under the normal guard. |
| [#36 upstream advisory](https://github.com/sveltejs/kit/security/advisories/GHSA-jf9x-2fg2-hx4w) | Moderate, `@sveltejs/adapter-static`; attacker-influenced prerender links can alter generated Vercel routing expressions | Upstream fixes are **3.0.11** and **4.0.1**. Establish deployment/path applicability and qualify the existing-major patch. |
| [#34 advisory](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) | Low, `deepmerge` prototype poisoning | No patched version is reported. Review actual dependency usage and current upstream/disclosure status; do not force an unrelated override or dismiss on package presence alone. |
| [#33 upstream advisory](https://github.com/sveltejs/kit/security/advisories/GHSA-pfhg-q3qv-9q6r) | Low, enhanced-form redirect | Alert metadata reports **3.0.0**; review exposure and supported mitigation/migration options separately. |
| [#32 upstream advisory](https://github.com/sveltejs/kit/security/advisories/GHSA-27mw-82g8-phjj) | Low, prerender cache-header XSS | Alert metadata still reports **3.0.0**, but current upstream version-table and tagged-source evidence confirm the **2.70.4** backport. See the compatible-patch authority; no closure claim. |

The unchanged PR proposes Kit **3.1.0** and adapter-static **4.0.0**, which the two moderate advisories explicitly list as affected. It is therefore not a complete security-update candidate even after its known configuration failure is corrected. A later coordinated major migration must use patched versions and qualify runtime/configuration/cookie behavior. First review/qualify the compatible Kit 2.70.4 and adapter-static 3.0.11 patches; they avoid the major configuration migration but do not establish closure of the remaining low alerts. Current host guards prevent dependency installation/application qualification in this continuation, and the confirmed Android increment retains its locked stack. No dependency patch, runtime mitigation or alert closure is claimed here.

## November 8 ambient research review

GitHub MCP returns exactly one open PR, [Dependabot #6](https://github.com/cloudbyday90/Duskcue/pull/6), still unmerged and mergeable. It is the only candidate for the requested random open-PR review. Compare evidence establishes three main commits since its previous base `ba8007176448be4daf754ed282217cf0c7fdb194`. The connector has no branch-rebase action; the authorized installed CLI rebases the existing PR once, using the previously approved saved login only in the request process and restoring its environment afterward. No comment or merge is sent.

Verified head `de5310dcabfa52cdd5c17528683e6327edf6fd6d` is zero behind/one ahead of main `9102cd4ffae932d6157e25b5084de737077be07e`. A single-ref fetch and exact Git comparison confirm both package files are byte-identical to the previously locally applied/tested patch. Relevant `clients/web` and `clients/desktop` inputs also remain unchanged since `07bd206`. The existing `config_file_unsupported` failure and restoration therefore remain applicable; there is no new local install or passing application migration claim. Keep the current dependency graph, retain this PR unmerged/unadopted and plan the coordinated SvelteKit migration separately. Do not chase this research checkpoint's later documentation commits with repeated rebases. Main only; no release.

## October 31 relay review

GitHub MCP again identifies only PR #6, open/unmerged/mergeable at `e97644e9f8afdd8b3bb2bfde0e11bebaaf5f6756`. A single-ref fetch shows six commits behind main `ba8007176448be4daf754ed282217cf0c7fdb194`. The requested stale-PR cleanup uses the same process-scoped saved-login CLI rebase, without a comment, merge or local feature branch. Verified head `ccf372d71b3ce8bcc14640ac843aeda75cd2fd35` is zero behind/one ahead of that main checkpoint.

Both package files are byte-identical to the previously applied and tested patch. Web/desktop inputs have no changes since `07bd206`; therefore the documented local install/configuration failure and restoration remain applicable. Do not rerun an identical install merely to manufacture new activity. The dependency patch remains unadopted while relay research proceeds; the coordinated SvelteKit configuration/runtime/cookie migration stays separate. The existing native compiler/SDK/APK checkpoints are retained. No release.

## Scope and evidence

On October 28, 2026, GitHub MCP identified one open candidate, [Dependabot PR #6](https://github.com/cloudbyday90/Duskcue/pull/6). Its base was the current main checkpoint `08052e5fff05c24c07ae4ff1064bbbb2babe75fa`; head `b14d4aeaf556bf657b0627f91d208bc9c320ccb0` was open, mergeable and unmerged. It was fresh rather than a stale PR requiring rebase. Previous Dependabot #5 cleanup remains separate and complete.

The complete patch updates SvelteKit to 3.1.0, adapter-node to 6.0.0 and adapter-static to 4.0.0, with their lockfile changes. The title alone understates those adapter updates. The patch was fetched at its verified immutable head and applied locally on main, without creating a branch or merging the PR.

## Local outcome

Managed `npm ci --ignore-scripts` succeeded. Managed `web-check` failed immediately with `config_file_unsupported`: SvelteKit 3 rejects the existing `svelte.config.js` and requires configuration in the Vite plugin. This occurred before application checking; it is not a passing migration or a comparison with the repository's existing application diagnostics.

Only the trial's two dependency files were restored from byte-preserving starting copies after verifying they still matched the fetched patch. A subsequent managed install restored the original lockfile graph; the actual installed SvelteKit is again 2.70.2. No forced dependency resolution, validation suppression, PR merge, remote comment or release occurred. The corrected local patch-file attempt and logs remain ignored.

| Check | Outcome / ignored memory receipt |
| --- | --- |
| Exact candidate installation | Pass; `2026-10-29T01-17-14-749Z-5c2a8891-2a79-4d7c-9bab-e4f30189b036.jsonl` |
| Candidate application check | Failed at configuration; `2026-10-29T01-17-46-320Z-c7663fae-634a-43f0-af3e-fa2d57b96266.jsonl` |
| Original installation restoration | Pass; `2026-10-29T01-18-01-456Z-1e8f72a6-bbd0-497e-853a-15f04659fc83.jsonl` |

The restored install reports six low-severity npm audit findings; the candidate install reported five. These counts are installation diagnostics, not validated vulnerability assessments or a claim that this PR fixes the remaining findings.

## Research, choices and recommendation

The official [SvelteKit 3 migration guide](https://svelte.dev/docs/kit/migrating-to-sveltekit-3), found through MCP search, requires configuration migration and newer framework/runtime prerequisites. It also describes cookie v2 and changed cookie defaults. The [official changelog](https://github.com/sveltejs/kit/blob/main/packages/kit/CHANGELOG.md) records additional framework changes. The currently broad `cookie: ^0.7.0` override must be reviewed against the new major API; adapter installation alone does not qualify that boundary.

| Approach | Pros | Cons |
| --- | --- | --- |
| Accept the dependency-only patch | Small package-file change | Demonstrably fails current application validation; does not complete the documented migration |
| Coordinate the framework migration | Preserves both web and static-desktop configurations while testing changed behavior | Requires source/tooling changes and browser/desktop verification beyond this package-only PR |
| Retain the existing graph temporarily | Keeps the verified application stack while Android work continues | Defers framework fixes and retains current audit findings |

Recommendation: retain the current graph for this Android checkpoint, then implement a separately reviewed coordinated migration. Move the existing adapter/preprocessing configuration into Vite, reconcile cookie/runtime/type requirements and affected scripts/imports, compare application diagnostics, and test both Node web and static Tauri builds plus relevant auth/navigation/playback behavior. Rebase the bot PR only if it actually becomes stale; do not confuse an application migration failure with a merge conflict.

The [Android runtime gate](ANDROID_PLAYBACK_QUALIFICATION.md) remains the immediate playback prerequisite. No security, accessibility or native-runtime success is inferred from this dependency trial.

## October 30 retrial

GitHub MCP again returned only PR #6, at the same immutable head, open, mergeable and unmerged. Its exact patch applied on current main. Managed install passed (`2026-10-30T09-07-44-425Z-273d77c0-7a08-481f-adee-7e0c3dbdeb3c.jsonl`); application check again failed at `config_file_unsupported` (`2026-10-30T09-08-17-998Z-e215747b-61ef-4fc5-afb3-6b62de7bb694.jsonl`). Byte-preserved dependency files and the original installed graph were restored successfully (`2026-10-30T09-13-43-322Z-47476763-0d6a-4bf4-9927-5ba0e002a8f5.jsonl`). No conflict/stale rebase or merge applies. The coordinated migration recommendation stands.


The subsequent Windows-worker review on October 30 again finds only PR #6, open/unmerged/mergeable at the same head `b14d4aeaf556bf657b0627f91d208bc9c320ccb0`. Web source/dependency inputs relevant to the already executed trial are unchanged, so its documented configuration failure remains applicable; the dependency-only patch is not adopted. No conflicting stale rebase, merge, remote message or release applies.

October 31 observer review: GitHub MCP returned only this open, unmerged PR. Direct Git comparison established that its branch was ten commits behind main. The connector has no branch-update capability, so the installed [GitHub CLI rebase operation](https://cli.github.com/manual/gh_pr_update-branch) was used under the requested stale-PR cleanup authorization. The saved login was used only in that process, bypassing the invalid environment token without changing or printing credentials. The verified rebased head is `65f513c08610c1ae480d3a8d6e36798e833da4ea`, zero commits behind / one ahead of main at `a577e66`. Both dependency files are identical to the previously tested patch, and relevant web/desktop inputs remain unchanged. The prior exact-patch install/check failure and restoration receipts therefore remain applicable. No repeated install, dependency adoption, merge or release occurred; a coordinated application migration remains necessary.

October 31 Android scope/cancellation review: GitHub MCP again identifies only PR #6, still open/unmerged. A single-ref fetch confirms it is two commits behind the qualified observer checkpoint `07bd206`. The connector still has no rebase operation; the same authorized CLI operation completes without a PR message or merge. Verified head `e97644e9f8afdd8b3bb2bfde0e11bebaaf5f6756` is zero behind / one ahead of that main checkpoint. Its two dependency files are byte-identical to the previously trialed patch, and web/desktop inputs remain unchanged since the exact local configuration failure. No repeated install or dependency adoption applies to this Android-only increment. Do not repeatedly rebase merely to chase this task's later main commits; coordinated SvelteKit configuration/runtime/cookie migration remains separate.
