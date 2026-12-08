# Testing and verification

## `ui-evaluation` Branch Exception

This branch is a temporary, disposable playground used only to compare UI frameworks and presentations before choosing a production design. The exception below applies only on `ui-evaluation`; it must not carry into production branches. These rules override the procedures later in this file only on this branch. The production verification policy below remains in force on production branches and its infrastructure and coverage must not be modified or weakened for this evaluation.

- Do not run production regression suites, dynasty save validation, database tests, importer tests, data integrity tests, or production application builds for evaluation work.
- Briefly check only the affected demo pages: confirm they load and display, inspect a narrow viewport for reasonable responsiveness, and check for obvious browser errors. Keep the check targeted; comprehensive end-of-task verification is not required.
- Use the committed read-only snapshot in `ui-evaluation/data/2026.json`. Do not regenerate it or independently validate its contents unless explicitly requested.
- Do not add exhaustive behavior assertions, data comparisons, screenshot matrices, or elaborate testing infrastructure for this throwaway environment.

This is the authoritative testing policy for NCAA Next Dynasty Tracker. Identify the affected data and feature contracts before editing. Run a baseline when changing high-risk behavior, extend relevant coverage, and report what actually passed, failed or remained unverified. Use the [coverage inventory](tests/COVERAGE.md) when selecting or extending tests.

## Commands

| Command | Scope | Warm target |
|---|---|---:|
| `npm test` | Native deterministic checks and validator fault tests | 2 s |
| `npm run test:affected` | Select meaningful checks from Git changes | 10 s for ordinary changes |
| `npm run test:dynasty -- --suite players` | Recheck a domain with valid archive inputs | 5 s on a cache hit |
| `npm run test:dynasty` | Fresh chronological replay, repeat and stale saves, recovery, isolation and backup | 30 s |
| `npm run test:ui` | Chromium workflow with a real decoder worker, native IndexedDB and a v24 migration | 30 s |
| `npm run test:all` | Native, fresh data and Chromium in one command | 60 s |

Run on Node 24 with `npm ci` completed. These times are engineering budgets. The runner warns about overruns and keeps correctness status separate. Actual measurements and limitations are in the [verification record](tests/VERIFICATION.md).

- `--suite` accepts `teams`, `games`, `players`, `coaches`, `recruiting`, and `awards`. If a validated cache is absent or stale, the command runs the complete fresh data suite.
- `--no-cache` bypasses cached snapshots and suppresses cache writes. The full data path always imports real saves afresh.
- Affected mode includes staged, unstaged, untracked and committed changes from the resolved task base. Pass `--base <commit-or-ref>` or set `DYNASTY_TEST_BASE` to preserve the task-start base across commits and pushes; the report records its resolved SHA and every changed path. `--base HEAD` selects only index/worktree changes. If Git scope cannot be resolved, selection escalates to fresh data and browser checks. Do not use an unchanged upstream after push as evidence that already-pushed work was tested; rerun against the saved task base.
- Feature paths map to domain validators: teams, games/standings/postseason, players, coaches, recruiting, and awards. Feature JSX changes run their domain checks; app-shell/shared JSX changes add browser checks. Multiple feature domains select all domain validators. Shared rules, importer, schema, persistence, test infrastructure, and unknown paths require fresh data and browser checks. Documentation-only edits run native checks; stylesheet-only edits run native checks and a web build. A narrowly selected data check does not verify all UI interactions.
- Start with `npm run test:affected` or the narrowest relevant native/domain check. For a failure, spend at most 10 minutes narrowing it with the report, a focused reproduction, or temporary instrumentation; record the evidence, then either fix the cause or report the limitation. Do not repeat a full fresh replay or combined regression run when the failing stage can be isolated. Run one full regression pass for a merge/release gate or after a change to importer, decoder, schema, persistence, or test infrastructure; avoid redundant full runs after that pass unless code changes.
- Feature-specific `.jsx` changes select their domain checks and a web production build. Feature `.js` domain logic selects its domain checks without building the UI. App-shell/shared JSX changes retain browser checks.
- Before merging or releasing, run the full suite. Add native Windows smoke when desktop packaging, IPC or file access is affected.

## Fixtures and provisioning

The 11 active regression saves are tracked in `tests/fixtures/saves/`; the fixture loader reads them by default and verifies their exact byte size and SHA-256 against [the manifest](tests/fixtures/manifest.json). Five additional saves are tracked there as research fixtures and listed separately in `researchFiles`; they are not loaded by the active timeline or validators. No archive extraction or external fixture package is required.

Set `DYNASTY_FIXTURES` only to use an alternate directory containing the active saves. In PowerShell, for example, use `$env:DYNASTY_FIXTURES = 'C:\\fixtures\\dynasty'`. The runner reads fixtures without writing to them. Keep generated caches and reports under the ignored `.regression/` directory (or set `DYNASTY_REPORTS` for reports elsewhere); keep temporary databases and live user data out of Git. Fixture saves are test-only: Vite builds from `index.html` and the production package allowlist contains only `dist-electron/`, `electron/`, and `package.json`, so the saves are excluded from web builds and Electron distributions.

For browser checks provision one Chromium binary with `npx playwright-core install chromium` as a one-time step, or set `DYNASTY_CHROMIUM` to the absolute path of compatible installed Chromium. The runner performs no automatic installs and blocks external browser requests during tests. Browser checks use a temporary profile, the real Refresh Dynasty UI, worker and IndexedDB. They provide fixture bytes through a test-only bridge. The CSV parser permits 60 seconds per file; the UI refresh wait is 90 seconds so cold browser runs are not cut off by the warm 30-second budget. An independent filesystem check covers the desktop reader. Actual Windows Electron IPC, the native picker and OS permissions require separate coverage.

## Design and maintenance

- Use one production import sequence, one bulk snapshot per checkpoint and shared validators across scenarios. Keep database state disposable. The Node replay uses fake-indexeddb and a small local asset and file-reader adapter. Chromium checks cover storage and worker behavior that the Node adapter cannot establish.
- Compare exact eligible membership and field values to source tables, independent calculations, and small curated binary references. Baseline agreement and counts alone are insufficient. Use the native runner for deterministic tests such as deliberately wrong keys, scores and totals.
- Validate rosters and coaches by season. Latest-known snapshots can include people who departed the active roster. Check historical identity, records and awards independently from current membership. Report ambiguous source identities and absent fixture phases.
- The ignored cache contains validated archive snapshots only. Its fingerprint covers manifest hashes, runtime, lockfile, bundled assets, decoder, persistence, import, harness, references and validator infrastructure, but excludes downstream feature presentation/calculation files. A cache hit reruns the selected domain validator against current feature code. A failed, partial or changed-input run cannot publish a new cache.
- The chronological order in `manifest.json` remains explicit. Scenario selection uses unique named roles (for example `rollover`, `historicalRepair`, `midRecruiting`, and `latest`); adding an intermediate save does not retarget recovery or browser checks. The manifest loader rejects duplicate names, duplicate roles, and missing required roles.
- Keep test bridges and fixtures out of production bundles. Prefer high-value scenarios to implementation-detail assertions or screenshot matrices. Review intentional contract changes to references. Record product defects separately from harness defects and never turn a known failure into a pass.

## Reports and failure handling

Console summaries link the Markdown and versioned JSON reports under `.regression/reports/`. Set `DYNASTY_REPORTS` for a different output directory. Reports identify the revision, selected checks, fixture hashes, elapsed times, table and entity keys, expected and actual values, and unsupported scenarios. Required failures, missing inputs and harness errors exit nonzero. Optional coverage gaps remain visible as skips. Set `DYNASTY_PROGRESS=1` for per-checkpoint progress on full runs.

Update the coverage inventory with real or synthetic evidence when adding a feature or consequential bug fix. Report measured times, changes and any verification that remains incomplete.
## Execution efficiency

Choose verification based on the scope and risk of the change. Use targeted checks while iterating, batch related fixes, collect independent failures together where practical, and run comprehensive verification at completion. Reuse running servers, browser instances, and compilation caches; avoid retrying commands blocked by known sandbox or permission restrictions. Keep repetitive output concise while retaining actionable errors. On `ui-evaluation`, follow the branch exception above. On production branches, retain meaningful coverage and correctness.

