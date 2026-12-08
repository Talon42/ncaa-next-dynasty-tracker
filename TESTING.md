# Testing and verification

This is the authoritative verification policy for NCAA Next Dynasty Tracker. Development is implementation-first: complete the substantive requested change before expensive verification unless a baseline or targeted check is needed to understand or protect an important contract. Use lightweight checks during implementation, then run relevant regression checks at logical milestones. Do not repeat passing tests or builds against unchanged code, expand a task into unrelated test infrastructure work, or use arbitrary speed targets. Verification is mandatory for code changes and must be proportionate to their scope. Use the [coverage inventory](tests/COVERAGE.md) when selecting or extending tests.

## Functional UI verification

Automated browser tests verify objective functional contracts, including routes and navigation, controls, JavaScript exceptions and unexpected console errors, required assets, filtering, sorting, selection, modal interaction, expected data rendering, import and refresh, and persistence. Exercise only behavior relevant to the change. Ordinary visual styling changes do not require comprehensive browser workflows.

Visual review belongs to the application owner. Coding agents do not routinely capture screenshots, compare before-and-after images, run pixel comparisons, screenshot matrices, visual regression, automated aesthetic evaluation, exhaustive responsive inspection, or checks of typography, color, spacing, alignment, or appearance. Do not build or run infrastructure for these purposes. Visual testing is opt-in and requires explicit authorization for the current task. If visual review would help, identify the affected pages or components for the owner. For CSS-only and appearance-only changes, compilation, suitable lightweight source checks, and preservation of relevant functional contracts are sufficient.

## Commands and measured expectations

Run on Node 24 after dependencies have been installed with `npm ci`. Times below are measured engineering references, not correctness thresholds. The runner reports stage timings and warns when a selected workload exceeds its budget; budgets reflect selected work rather than the command name alone. Current warning allowances are 5 s native, 10 s build, 70 s data, 10 s startup smoke, 5 s folder reader, and 25 s browser integration. They give headroom over the recorded native (0.8–1.0 s), build (about 2 s), fresh replay (52.69–56.05 s), startup smoke (1.43–1.72 s), folder reader (0.07 s), and browser integration (13.51–16.86 s) measurements.

| Command | Scope | Timing reference |
|---|---|---:|
| `npm test` | Native deterministic checks and validator fault tests | Native suite: about 0.8 s |
| `npm run test:affected` | Selects checks from Git changes | Varies with selected stages |
| `npm run test:dynasty -- --suite players` | Validate a domain from valid cached archives | 1.24 s measured warm |
| `npm run test:dynasty` | Fresh chronological replay, repeats, stale saves, recovery, isolation, and backup | Fresh data replay: about 55 s |
| `npm run test:ui -- startup` | Application startup smoke and browser errors without fixture imports | Targeted functional check |
| `npm run test:ui -- filters` | One real fixture refresh and compact filter interactions | Targeted functional check |
| `npm run test:ui -- folder` | Disposable-copy desktop folder-reader contract | Targeted functional check |
| `npm run test:ui -- full` | Full refresh, rollover, persistence, feature data checks, compact filters, folder reader, and migration | Full integration check |
| `npm run test:all` | Native, fresh data, and complete browser integration | Full regression gate |

Actual historical measurements and limitations are recorded in [tests/VERIFICATION.md](tests/VERIFICATION.md). The fresh replay's import and persistence steps are its main cost; avoid unnecessary replay rather than weakening validators or changing production import behavior.

## Affected-test selection

Affected mode includes committed, staged, unstaged, deleted, renamed, and untracked paths from the resolved task base. Pass `--base <commit-or-ref>` or set `DYNASTY_TEST_BASE` to preserve the task-start base across commits and pushes; the report records its resolved SHA and changed paths. `--base HEAD` selects index/worktree changes. If Git scope cannot be resolved, selection conservatively includes fresh data and browser checks. Do not use an unchanged upstream after push as evidence that already-pushed work was tested.

Selection combines requirements of changed files:

- Documentation-only changes run native checks. CSS with documentation runs native checks and a build, without data replay or browser work. CSS-only and appearance-only changes do not receive comprehensive browser workflows.
- Feature paths map to domain validators: teams, games/standings/postseason/rankings, players, coaches, recruiting, and awards. JSX feature changes also build; feature JSX can contain calculations and still receives its domain checks. Mixed feature and shared-component changes retain the feature validators and add the focused filter interaction check.
- Shared presentation components select a build and the focused filter interaction scenario. Application-shell-only changes select a build and an application startup smoke. Mixed shell and shared-component changes select browser integration plus a build, without fresh data replay. CSS added to these sets does not expand selection to data replay.
- Browser-only test changes select native checks and the focused browser scenario. Desktop folder-reader checks run against one fixture without launching Chromium. Dedicated test-selection and reporting modules select native checks. Changes to `run.mjs` select fresh data because it also owns archive-producing orchestration. Archive cache, replay, source, and validator changes select the data verification they can affect.
- Importer, decoder, database, persistence, lifecycle, or shared football-rule changes select fresh data and the full relevant integration checks. Unknown or genuinely high-risk paths conservatively select fresh data and browser checks.

The selection regression assertions in `tests/regression-harness.test.js` define these combinations. A narrowly selected data check does not verify unrelated UI behavior.

## Functional browser checks and provisioning

The runner uses the existing Playwright harness and a local Chromium binary. Install Chromium once with `npx playwright-core install chromium`, or set `DYNASTY_CHROMIUM` to an installed compatible binary; the test runner does not install browsers. Browser checks block external requests and use temporary profiles and IndexedDB. The filters scenario imports a real fixture to establish the data it exercises. Full integration preserves actual worker-based refresh, rollover, persistence, native IndexedDB migration, and desktop folder-reader coverage. Synthetic data must not replace tests whose purpose is checking actual imports.

The CSV parser permits 60 seconds per file, and browser refresh retains its evidence-backed 90-second outer wait; a prior 30-second wait ended a legitimate refresh. Page actions use a 12-second default and the explicit rollover confirmation allows 30 seconds. Native and build child processes are bounded and fail with their captured command diagnostics. Temporary browser/database resources must close in `finally` blocks. Actual Windows Electron IPC, native folder picking, and operating-system permissions require separate coverage.

## Fixtures, data integrity, and cache

The 11 active regression saves are tracked in `tests/fixtures/saves/`; the fixture loader verifies exact byte size and SHA-256 against [the manifest](tests/fixtures/manifest.json). Five research fixtures remain separately recorded and are not loaded into the active timeline or validators. Fixtures are immutable. Never change saves or manifest hashes to accommodate failures. Set `DYNASTY_FIXTURES` only to use an alternate directory containing the active saves. Generated caches and reports belong under ignored `.regression/` (or a separately configured `DYNASTY_REPORTS` path); keep temporary databases and live user data out of Git.

The validated archive cache fingerprints the runtime, dependencies, source/import/database/domain inputs, source assets, fixtures and hashes, archive-producing replay code, `run.mjs` orchestration, and validators. It excludes browser-only checks and dedicated selection/reporting modules, which do not derive cached archives. Downstream feature validators run against current feature code on a cache hit. A failed, partial, or changed-input run cannot publish a new cache. `--no-cache` bypasses cached snapshots and suppresses cache writes; the full data path always imports real saves.

Keep the manifest's chronological order explicit and scenario selection role-based (for example `rollover`, `historicalRepair`, `midRecruiting`, and `latest`). The manifest loader rejects duplicate names, duplicate roles, and missing required roles. Keep test bridges and fixtures out of production bundles. Preserve independent source-based validators, historical archive and identity checks, recruiting and award checks, recovery/backup scenarios, native migration coverage, real browser worker integration, negative controls, and explicit coverage gaps. Never remove assertions merely to improve runtime or turn a known failure into a pass.

## Troubleshooting and regression gates

Investigate failures with the narrowest available reproduction. Do not rerun a full regression suite to diagnose one failing assertion. Limit routine harness troubleshooting to about five minutes per issue or two focused correction attempts. If still unresolved, record the blocker and continue unrelated implementation where safe. Identify whether the failure is an application defect, environment/provisioning issue, or harness failure. Blocked required verification is not a pass.

Run one comprehensive regression pass after substantive changes to regression infrastructure, and at merge/release milestones or when changes materially affect core data contracts or regression correctness. Do not repeat a passing comprehensive run without a subsequent relevant code change. Add native Windows smoke when desktop packaging, IPC, or file access is affected. Never modify production importer or database behavior to optimize test execution.

Reports under `.regression/reports/` include revision, selected checks, fixture hashes, stage timings, table/entity keys, expected and actual values, and unsupported scenarios. Required failures, missing inputs, and harness errors exit nonzero; optional coverage gaps remain visible as skips. Use `DYNASTY_PROGRESS=1` for per-checkpoint progress on full data runs. Update [tests/COVERAGE.md](tests/COVERAGE.md) with real or synthetic evidence when adding a feature or consequential bug fix, and report measured times and unresolved verification.
