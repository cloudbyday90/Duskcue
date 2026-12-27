# Rust cookie 0.18.3 maintenance

## December 27 review

[Dependabot #7](https://github.com/cloudbyday90/Duskcue/pull/7) targets the current base `b616b79`. Its head `febe0e144e88f89f5bdc8d874be69cdc8180e38b` changes only the cookie version and registry checksum in Cargo.lock. Apply that patch locally on main and validate the locked graph. The pull request stays outside the commit history.

The upstream advisory concerns private cookies after a process fork. The prior lock entry lists only time and version_check as dependencies. The patch removes a reported dependency risk if deployments later enable the affected feature. It requires rebuilding dependents and adds one new package download to a cold cache. Keep the existing authentication design and verify the lockfile against the PR and the Cargo registry. [Upstream security advisory](https://github.com/rwf2/cookie-rs/security/advisories/GHSA-8wcq-xq25-7fhm).

## Outcome

The local lockfile matches the fetched PR head byte for byte. Cargo resolved cookie 0.18.3 through Tauri and Wry in the desktop graph. The locked desktop and server checks passed, and the Android tests ran against the same workspace lockfile. The checks emitted existing unused dependency and future compatibility warnings. No new feature, authentication setting or direct dependency was enabled.

Commit `565ff27` carries the patch on main. GitHub subsequently reported #7 closed with no merge. The [conflicting web upgrade](../ci/SVELTEKIT_3_UPGRADE_REVIEW.md#december-27-review) requires a separate migration.
