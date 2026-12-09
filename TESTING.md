# Testing and verification

This is the authoritative verification policy for NCAA Next Dynasty Tracker. Verify code changes at the smallest level that exercises the affected contracts. Complete the substantive implementation before expensive verification unless a baseline or targeted check is needed to understand or protect a contract. Use lightweight checks during implementation and verify at logical milestones. A passing check remains valid until a subsequent change affects its inputs or assertions. Extend relevant tests for new behavior and bug fixes using the [coverage inventory](tests/COVERAGE.md).

## Verification levels

| Level | Use when | Verification |
|---|---|---|
| Cosmetic UI | Stylesheets or reviewed appearance-only edits | Build. Add a focused functional check if interaction, navigation, or required assets could be affected. |
| Feature logic | The change is bounded to a feature or its immediate UI | Native tests and the relevant downstream validator. Build for JSX or CSS. Use startup, filters, or the browser scenario that covers any changed interaction. |
| Targeted data | A source-backed contract has a bounded data impact and a matching real-save scenario | Native checks plus fresh imports and independent validation for that domain. Select browser coverage if a browser contract is affected. |
| Comprehensive | Ambiguous, cross-domain data, or high-risk work, substantial regression infrastructure changes, and merge/release milestones | Run `npm run test:all` once after the relevant changes are complete. Run the specific targeted path too if its orchestration changed. |

## Functional UI verification

Automated browser tests verify objective functional contracts, including routes and navigation, controls, JavaScript exceptions and unexpected console errors, required assets, filtering, sorting, selection, modal interaction, expected data rendering, import and refresh, and persistence. Exercise only behavior relevant to the change. Ordinary visual styling changes do not require comprehensive browser workflows.

Visual review belongs to the application owner. Coding agents do not routinely capture screenshots, compare before-and-after images, run pixel comparisons, screenshot matrices, visual regression, automated aesthetic evaluation, exhaustive responsive inspection, or checks of typography, color, spacing, alignment, or appearance. Do not build or run infrastructure for these purposes. Visual testing is opt-in and requires explicit authorization for the current task. If visual review would help, identify the affected pages or components for the owner. For CSS-only and appearance-only changes, compilation, suitable lightweight source checks, and preservation of relevant functional contracts are sufficient.

## Commands and measured expectations

Run on Node 24 after installing dependencies with `npm ci`. Reports include stage timings. Runtime budgets are advisory during ordinary development. A budget warning alone requires neither optimization nor a rerun. Keep harness optimization within tasks that explicitly concern the harness.

| Command | Scope | Timing reference |
|---|---|---:|
| `npm test` | Native deterministic checks and validator fault tests | Native suite: about 0.8 s |
| `npm run test:affected` | Selects checks from Git changes | Varies with selected stages |
| `npm run test:dynasty -- --suite players` | Current domain validators against matching archives, or a targeted three-save replay on a cache miss | See benchmark record |
| `npm run test:dynasty -- --suite recruiting --no-cache` | Fresh recruiting checkpoints and protected historical ratings backfill | Five saves plus one reimport |
| `npm run test:dynasty` | Fresh chronological replay, repeats, stale saves, recovery, isolation, and backup | Fresh data replay: about 55 s |
| `npm run test:ui -- startup` | Application startup smoke and browser errors without fixture imports | Targeted functional check |
| `npm run test:ui -- filters` | One real fixture refresh and compact filter interactions | Targeted functional check |
| `npm run test:ui -- folder` | Disposable-copy desktop folder-reader contract | Targeted functional check |
| `npm run test:ui -- full` | Full refresh, rollover, persistence, feature data checks, compact filters, folder reader, and migration | Full integration check |
| `npm run test:all` | Native, fresh data, and complete browser integration | Full regression gate |

Actual historical measurements and limitations are recorded in [tests/VERIFICATION.md](tests/VERIFICATION.md). The fresh replay's import and persistence steps are its main cost; avoid unnecessary replay rather than weakening validators or changing production import behavior.

## Affected-test selection

Affected mode includes committed, staged, unstaged, deleted, and untracked paths and both sides of a rename. Pass `--base <commit-or-ref>` or set `DYNASTY_TEST_BASE` to preserve the task-start base across commits and pushes. The report records its resolved SHA and changed paths. `--base HEAD` selects index and worktree changes. An unresolved Git scope selects fresh data and full browser coverage. Retain the task base for verification of already-pushed work.

Selection combines requirements of changed files:

- Documentation-only changes run native checks. CSS-only changes, including CSS with documentation, build.
- Feature paths map to domain validators: teams, games/standings/postseason/rankings, players, coaches, recruiting, and awards. JSX feature changes also build; feature JSX can contain calculations and still receives its domain checks. Mixed feature and shared-component changes retain the feature validators and add the focused filter interaction check.
- Shared presentation components select a build and the focused filter interaction scenario. Application-shell-only changes select a build and an application startup smoke. Mixed shell and shared-component changes select browser integration plus a build, without fresh data replay. CSS added to these sets does not expand selection to data replay.
- Browser-only test changes select native checks and the focused browser scenario. Desktop folder-reader checks run against one fixture without launching Chromium. Dedicated test-selection and reporting modules select native checks. Changes to `run.mjs` select fresh data because it also owns archive-producing orchestration. Archive cache, replay, source, and validator changes select the data verification they can affect.
- The covered recruiting helpers and edits confined to the body of `importOffseasonRecruiting` in `csvImport.js` select a fresh recruiting replay and native checks. Selection parses the importer at the task base, HEAD, index, and working tree. Changes to imports, dispatch, other routines, recruiting class ranking persistence, and mixed data domains retain comprehensive verification. Use the full gate if a scoped edit changes a cross-domain contract or requires evidence outside the targeted fixtures.
- Other importer, decoder, database, persistence, lifecycle, shared rule, and unknown changes select fresh data and full integration checks.

The selection regression assertions in `tests/regression-harness.test.js` define these combinations. A narrowly selected data check does not verify unrelated UI behavior.

## Functional browser checks and provisioning

The runner uses the existing Playwright harness and a local Chromium binary. Install Chromium once with `npx playwright-core install chromium`, or set `DYNASTY_CHROMIUM` to an installed compatible binary; the test runner does not install browsers. Browser checks block external requests and use temporary profiles and IndexedDB. The filters scenario imports a real fixture to establish the data it exercises. Full integration preserves actual worker-based refresh, rollover, persistence, native IndexedDB migration, and desktop folder-reader coverage. Synthetic data must not replace tests whose purpose is checking actual imports.

The CSV parser permits 60 seconds per file, and browser refresh retains its evidence-backed 90-second outer wait; a prior 30-second wait ended a legitimate refresh. Page actions use a 12-second default and the explicit rollover confirmation allows 30 seconds. Native and build child processes are bounded and fail with their captured command diagnostics. Temporary browser/database resources must close in `finally` blocks. Actual Windows Electron IPC, native folder picking, and operating-system permissions require separate coverage.

## Fixtures, data integrity, and cache

The 11 active regression saves are tracked in `tests/fixtures/saves/`; the fixture loader verifies exact byte size and SHA-256 against [the manifest](tests/fixtures/manifest.json). Five research fixtures remain separately recorded and are not loaded into the active timeline or validators. Fixtures are immutable. Never change saves or manifest hashes to accommodate failures. Set `DYNASTY_FIXTURES` only to use an alternate directory containing the active saves. Generated caches and reports belong under ignored `.regression/` (or a separately configured `DYNASTY_REPORTS` path); keep temporary databases and live user data out of Git.

The validated archive cache fingerprints the runtime, dependencies, source/import/database/domain inputs, source assets, fixtures and hashes, archive-producing replay and backfill checks, cache code, runner orchestration, and validators. Dedicated browser, targeted replay, selection, and reporting modules are outside the archive key. On a matching hit, the runner verifies the selected fixture bytes, runs current downstream validators, and confirms the key again. Missing or mismatched checkpoints trigger a fresh targeted replay. Full data runs always import real saves. Only a passing full data run with unchanged inputs can publish an archive cache. `--no-cache` bypasses cache reads and writes.

Fresh feature targets import `seasonComplete`, `rollover`, and `latest`. Recruiting also imports `recruitingStart` and `midRecruiting`, validates the source-backed in-season and offseason boards, and reruns the protected stale ratings backfill after rollover. Targeted runs preserve the checks relevant to the chosen domain. The full replay covers the remaining checkpoints, archive and identity invariants, recovery, isolation, and backup.

Keep the manifest's chronological order explicit and scenario selection role-based (for example `rollover`, `historicalRepair`, `midRecruiting`, and `latest`). The manifest loader rejects duplicate names, duplicate roles, and missing required roles. Keep test bridges and fixtures out of production bundles. Preserve independent source-based validators, historical archive and identity checks, recruiting and award checks, recovery/backup scenarios, native migration coverage, real browser worker integration, negative controls, and explicit coverage gaps. Never remove assertions merely to improve runtime or turn a known failure into a pass.

## Troubleshooting and regression gates

Investigate failures with the narrowest available reproduction. Do not rerun a full regression suite to diagnose one failing assertion. Limit routine harness troubleshooting to about five minutes per issue or two focused correction attempts. If still unresolved, record the blocker and continue unrelated implementation where safe. Identify whether the failure is an application defect, environment/provisioning issue, or harness failure. Blocked required verification is not a pass.

Add native Windows smoke when desktop packaging, IPC, or file access is affected. Keep production behavior intact when optimizing tests.

Reports under `.regression/reports/` include revision, selected checks, fixture hashes, stage timings, table/entity keys, expected and actual values, and unsupported scenarios. Required failures, missing inputs, and harness errors exit nonzero; optional coverage gaps remain visible as skips. Use `DYNASTY_PROGRESS=1` for per-checkpoint progress on full data runs. Update [tests/COVERAGE.md](tests/COVERAGE.md) with real or synthetic evidence when adding a feature or consequential bug fix, and report measured times and unresolved verification.

### Efficient Failure Diagnosis

- When verification fails, stalls, or becomes unexpectedly slow, isolate the affected operation using the smallest meaningful reproduction before repeating broader verification.
- Do not repeatedly execute an expensive test while the underlying cause remains unidentified.
- Aggregate repetitive failures. Report total failure counts and a small representative sample containing relevant expected values, actual values, and data types. Avoid dumping entire datasets or thousands of nearly identical assertion failures into the agent context.
- Distinguish production performance regressions from test infrastructure overhead before attempting optimization.
- Resume the required verification level once the underlying issue has been addressed. Do not reduce required coverage merely to obtain a faster passing result.
