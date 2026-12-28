# SvelteKit 3 migration and application checks

## December 28, 2026 decision

The [alert review](SVELTEKIT_3_UPGRADE_REVIEW.md#december-28-alert-review) and GitHub's dependency inventory identify the single web lock entry for Kit 2.70.4. Alerts 32 and 33 require 3.0.0 or newer. Alerts 38 and 40 require at least 3.1.1. Check [maintainer advisories](https://github.com/sveltejs/kit/security) and the [high severity advisory](https://github.com/advisories/GHSA-3r8g-jcqq-3p5j) when reviewing the lock. A version match establishes dependency exposure. The application has no remote functions or enhanced form actions and this review makes no claim of exploitation.

| Approach | Benefit | Cost or risk |
| --- | --- | --- |
| Apply only the former bot change | Small diff | The earlier trial failed configuration checks and left incompatible adapters and cookie handling |
| Wait on 2.70.4 | Avoids immediate routing changes | Keeps four reported dependency issues and delays testing the server boundary |
| Migrate the complete web package | Resolves the reported ranges and exercises the shipped application | Changes module resolution, navigation and build tooling across both targets |

Choose the coordinated migration. Use Node 24, Kit 3.7.0, Svelte 5.63.0, Node adapter 6.0.8 and static adapter 4.0.2 with the existing Vite 8.1.7 and TypeScript 6.0.3. Verify the peer graph from a clean lock install. Remove the global cookie 0.x override and let Kit resolve its supported cookie 2.x dependency. Leave the independent desktop dependency graph intact.

## Implementation and review

Follow the [migration guide](https://svelte.dev/docs/kit/migrating-to-sveltekit-3) and [Vite plugin configuration](https://svelte.dev/docs/kit/%40sveltejs-kit-vite). Keep Paraglide, explicit adapter selection, development proxies and the [static fallback](https://svelte.dev/docs/kit/adapter-static). Use package imports for shared modules. Read [reactive page state](https://svelte.dev/docs/kit/%24app-state) in runes and translate [navigation options](https://svelte.dev/docs/kit/%24app-navigation) without changing the history or focus intent. Check keyboard navigation against [WCAG 2.2 focus order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html). Automated coverage alone cannot establish WCAG conformance.

Astra's review highlighted that Docker copies the built web directory without the checkout's dependencies. Verify the server can serve a login shell and assets in that configuration. Exercise authenticated proxy traffic in both directions, distinct cookies, manual redirects, malformed paths and SSE. Keep the synthetic framework boundary tests separate from actual application tests. Confirm the second build target produces a usable desktop shell with its own assets. A passing type check alone cannot demonstrate either runtime outcome.

## Baseline and acceptance

On main at `01c05e3`, the web lock SHA-256 was `1e204ed65cf222afbc71c245cff5f6c7fd8a00ca6228a5c547036763e55aeba4`. The managed security unit baseline passed 48 tests. The Node build and application smoke checks passed. GitHub returned no open PRs and Git listed no Dependabot heads. The earlier bot PR is closed. No PR merge or release is part of this work.

Require lock and installed-version agreement, framework checks, both builds, web units, browser and security regression checks before accepting the migration. Retain resource guards, loopback isolation and owned teardown. For rollback, restore the coordinated source and lock together and repeat qualification. Reverting restores the earlier advisories.

## Implementation details

### Recommendations

Use the compatible Node 24 and Vite 8 toolchain with the locked Kit 3.7.0 and adapters. Preserve the independent static and Node checks and keep host and session authority in the existing server boundary. Revisit the fixture's private runtime imports whenever upgrading Kit. No change to the Rust runtime, playback limits, server authorization, or production rollout follows from these tests.

- The web package uses `#lib/*` imports across the application, public page state, and [Svelte declaration tags](https://svelte.dev/docs/cli/sv-migrate) and class objects. The checker includes the same JS, TypeScript and Svelte globs as the previous generated project. Node test modules retain their dedicated runner. Version polling stays off. The seven universal loaders still perform their existing redirects.
- Astra's second review identified a stale sign-in return link that could reject after successful authentication. The layout owns that transition. Validate the local path before [matching it against the current router](https://svelte.dev/docs/kit/%24app-paths), preserve valid language and query information and send missing or circular sign-in destinations to the dashboard. Abandon a pending match if the source page changes. Ignore unmatched notification and desktop links. The playback guard accepts only the expected shallow replacement URL when advancing an episode.
- The [Node module hook](https://nodejs.org/api/module.html) in the private worker restricts module resolution to built-ins and the shipped directory. This checks executed import paths. It does not emulate Docker or isolate arbitrary filesystem reads. The [Node adapter](https://svelte.dev/docs/kit/adapter-node) uses the configured public origin when supplied. Check forwarding under both explicit and inferred origins and preserve the backend's individual Set-Cookie fields. See [operator configuration](../operations/CONFIGURATION.md).
- The synthetic [boundary runner](SVELTEKIT_SECURITY_BOUNDARIES.md#december-28-migration) and the [compiled desktop smoke test](TONIGHT_WEB_CI.md#december-28-2026-changes) use different fixtures. Run `web-security-app` after `web-build`. Run `web-e2e --config=playwright.static.config.js` after `desktop-build`. These are arguments to `node scripts/testing-memory/run.mjs`. Each adapter replaces client assets, so rebuild the intended target before consuming its output.

### Browser findings

Use separate native buttons for opening and deleting notifications. A stale link keeps the user on the page with focus back on the bell. Keep the delete action visible on keyboard focus as well as hover. This follows the W3C [button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/) and [visible focus guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible).

The first full Chromium run produced 163 passes, two failures and three caption skips. The preferences form timed out in its initial loading state and passed subsequent checks without a timeout change. The Pause case reproduced during a held capability query. While the pending flag stayed true, short-circuit evaluation skipped the store read in the derived control state. Read the store on every evaluation so a changed pause intent updates the control while waiting. The test now requires the Play control with no alert before releasing the query, then checks the paused heartbeat and decoded output. It passed twice in isolation with the original 1,500 ms probe limit. No playback timeout or recovery policy changed.

## Local verification

The locked install with scripts disabled returned zero npm audit findings. The graph has one Kit 3.7.0 with cookie 2.0.2. Both adapters resolve it. The web and desktop clients retain Vite 8.1.7. The web manifest SHA-256 is `aaa653173252910967e8d9ff63cb7f59dce45627809bfbce7412c368cce1f672`. The new web lock SHA-256 is `e757d7c0a9dc92b387811d836fc70c27f17fad617b024f9e9067a6bf87dc0665`. The unchanged desktop lock SHA-256 is `391b2f3ca16600187356e1e5f708d8fdef62688f877b4aee212769e6173ded04`. These results cover the four reported Kit version ranges. The unrelated Cargo alert remains separate.

| Check on Windows with Node 24.18.1 and npm 12.0.2 | Outcome |
| --- | --- |
| Framework check and units | Zero checker errors or warnings. 37 Node and 582 Vitest cases passed. |
| Framework and Vite regression tests | 49 security harness and 12 editor cases passed. All 13 synthetic Windows cases passed twice, including preview, browser, fetch and SSE. An earlier preview startup missed readiness. The limit stayed unchanged. |
| Actual Node output | Built and served the application with restricted import resolution. Both proxy origins passed with a JSON POST, distinct cookies, no-store, correct forwarding, manual backend redirect, settings redirect, login shell, referenced assets, malformed path and SSE. |
| Actual desktop output | Static build passed. Chromium hydrated the fallback on a deep link, loaded the emitted entry modules, preserved keyboard order and made no early API request through the mock bridge. |
| Source checks | Workflow lint, copyright, staged whitespace, local documentation links and private artifact checks passed. |

The final full browser attempt reached 164 passes and three explicit caption skips before a guard stop. A memory sample was 11,875 ms old against the 10,000 ms limit. The preceding valid sample showed 76.13% commit usage. A separate guarded run of both affected files passed all ten cases, including two overlaps. Together these runs passed 172 distinct cases out of 175. The result combines two runs. No test limit was relaxed. The history warning came from a fixture placing a marker on a browser history entry before exercising Back. The production player uses shallow Kit navigation. The production build also reports a large client chunk.

Fresh managed Linux caption output, packaged WebView2 and container deployment were outside this local run. The [CI workflow](../../.github/workflows/tonight-qualification.yml) retains the separate caption and native checks. No dependency alert was manually dismissed, and no release was created.
