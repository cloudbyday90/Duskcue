Duskcue — Self-hosted media streaming server

Copyright (C) 2026 Duskcue Contributors

Duskcue is distributed under the GNU Affero General Public License, version 3 or
(at your option) any later version. See `LICENSE` for the full license text.

## Automated source-header validation

Run `node scripts/check-copyright.mjs` to validate headers and
`node scripts/update-copyright.mjs` to add or update them. Both scripts inspect
only tracked source files, leaving generated Paraglide output untouched. SQL
migrations through `20260701050000` retain the legacy baseline. Later migrations
remain subject to the header check or their existing exact checksum checks.

## Reproducible year selection

The December 31 Phase 8T checkout passed locally and failed on a UTC runner
that had reached January 1. Its [check](https://github.com/cloudbyday90/Duskcue/actions/runs/53086263619/job/164387235042)
flagged 1,174 files, including 25 migrations, with no change to the source.

All three tools take the ending year from the single project notice above.
They require the exact source range from 2026 through that year. A single
2026 notice means `2026-2026`. A missing, conflicting or malformed project
notice fails the run. Changing the runner timezone only moves the failure
to another hour. Using a [versioned date](https://reproducible-builds.org/docs/timestamps/)
keeps archived checkouts reproducible and requires an explicit annual update.

For the annual update, review the ending year, change the notice above to
the approved range, run the updater and verify its diff with the checker.
Keep these changes together. Supply a new migration's notice before applying
it, using the year in its timestamp as the ending year. Neither writer edits
migration SQL. Rewriting an applied file can trigger an
[SQLx migration mismatch](https://docs.rs/crate/sqlx-core/latest/source/src/migrate/error.rs).

Five [tests](scripts/copyright-migrations.test.mjs) cover notice parsing,
year changes, timestamp checks and the existing migration exceptions.
An isolated checkout fixture used a 2027 notice, exercised both writers
and passed verification under UTC, New York and Kiritimati time. Its SQL
hash did not change. Missing, stale and misleading headers failed verification.
The nine temporary files were removed after inventory checks.
