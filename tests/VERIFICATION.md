# Regression validation verification

## Development workflow audit, December 9, 2026

Measured on the same Windows workspace with Node 24.12.0, npm 11.16.0, and Chromium 159.0.8154.6. These are single-run wall times for the npm commands selected for representative changes, including startup and every selected stage. The benchmarks exercise the selected workloads directly. Git scope selection is covered by native tests in a disposable repository. Install time, Git selection time, and agent time are outside the measurements.

| Scenario | Before | After |
|---|---|---|
| Cosmetic CSS | **5.23 s** · native and build | **2.10 s** · build |
| Player feature logic, warm cache | **4.92 s** · native and current player validation, 11 fixture hashes read | **5.11 s** · native and current player validation, one fixture read and archive fingerprint rechecked |
| Recruiting-only edit inside `importOffseasonRecruiting` | **81.89 s** · native, full 11-save replay and archive scenarios, full browser integration | **18.13 s** · native, five real saves and a stale-save reimport, 71,527 assertions and two recorded gaps |
| Comprehensive regression | **81.89 s** · native, full data and browser integration | **84.44 s** · same stages, with 1,494,862 assertions and five recorded gaps in both runs |

The before selector assigned the recruiting importer edit the same stages as the comprehensive benchmark, so that row uses the passing comprehensive measurement. A separate 81.11 s replay executed the same assertions and was blocked at cache publication after its inputs changed during the run. The after recruiting measurement used `npm test` and `npm run test:dynasty -- --suite recruiting --no-cache`, the stages selected for that scope. The warm feature rows used `npm test` and `npm run test:dynasty -- --suite players`. Both warm player runs passed 114,916 assertions. A separate after run of the players command with no matching cache took **11.24 s** and passed 114,926 assertions across three saves. The prior cache-miss behavior was a full replay. Its data stage took 57.34 s in the passing baseline comprehensive run.

Both comprehensive runs passed the 27 native tests and retained the same fixture, historical archive, source validation, recovery, and browser coverage. The after data stage was 56.94 s and the browser stage was 23.33 s, compared with 57.34 s and 20.26 s before. These single measurements show time saved through narrower routine verification. Comprehensive runtime and warm feature runtime showed no improvement. Final recruiting class rank results, recruit-to-roster identity linkage, native blocked deletion and storage optimization, and actual Windows IPC or OS-level directory permissions remain outside the corresponding assertions.

## Branch and phases

`dynasty-regression-validation` was created in a separate worktree from verified `origin/architecture-refactor` at `04cd8ab76687312b87ae061dba4e8f158f6d5c76`. The starting ref was eight commits ahead of `ea1ae56` and zero behind it. The regression branch is local.

| Phase | Commit | Verification entry point |
|---|---|---|
| Fixture provenance and disposable replay | `aeed2c9` | `npm run test:dynasty` checks progression across all eleven saves. |
| Independent expected data and exact archive validation | `14e1b1d` | `npm run test:dynasty` adds field, membership, history and feature-calculation checks to the same replay. |
| Recovery, integrity and storage | `c8fadac` | `npm run test:dynasty` adds stale and repeated inputs, both recovery confirmations, revision conflict, deletion and backup. |
| Selection, cache, native browser and policy | `8807da7` | `npm test`, `npm run test:affected`, `npm run test:ui`, and `npm run test:all`. |
| Measured verification | This record | Reproduce with the commands and inputs in [TESTING.md](../TESTING.md). |

## Source and implementation decisions

- The older browser-heavy architecture reports helped identify workflows. The regression runner imports once per chronological checkpoint using the production decoder, archive importer and Dexie schema. Chromium covers one real folder refresh, one rollover confirmation, a recruiting class label, a team page and a minimal v24 to v25 IndexedDB migration. The browser receives bytes through a local test bridge. The desktop filesystem reader is exercised separately on a disposable copy.
- All eleven extensionless saves matched their independent size and SHA-256 entries. The supplied archive SHA-256 is `719e05bc13c461c1ba6ded6f33c69b6aa247a3aa8fdc6da4a04477e21bb9305f`. A separate raw DB08 byte reader was used to curate progression, selected table fields and award winners. Broader validation compares stored results to production-decoded source rows and independent standings and career math.
- The first season reached week 24 before both recruiting snapshots. At rollover, Liam Szarka retained his identity at PGID 85, Alex Thompson left the active roster, and Jayce Ware received a distinct identity when PGID 17269 was reused. DB2 exposes `TRAN` in the recruiting saves, including both week 1 and week 3. These fixtures support transfer source-team checks. The persistence contract keeps ordered eligible interest scores, while the prospect table displays up to three schools. The archive assertions compare every stored interest team and score to its source slots.
- The development-only dependencies are esbuild, already present transitively at the same version, fake-indexeddb and playwright-core. No application or packaging code was changed. The supplied saves, test reports and cache stay outside version control.

## Actual results and performance

Measured December 7, 2026 on a Linux x86-64 workspace with an Intel Xeon Platinum 8573C, 9 visible logical CPUs and 9.7 GiB RAM. Node 24.22.3, npm 11.19.1, Vite 7.3.0 and Chromium 158.0.8127.0. Dependencies and the eleven fixtures were already provisioned for routine timings. Combined and UI runs started their own Vite server and Chromium. The benchmark browser was an explicitly provisioned Chromium binary. Fixture extraction and browser provisioning were outside the timed tests.

| Check | Observed | Target or result |
|---|---:|---|
| Baseline `npm test` | 0.28 s wall | 4 tests passed |
| Baseline web and Electron renderer builds | 2.20 s and 2.44 s wall | Both passed |
| One-time baseline `npm ci` | 24.72 s wall | Completed |
| Initial fresh timeline probe | 42.34 s | 11 checkpoints passed, before adding domain and archive scenarios |
| Final `npm test` | 0.46, 0.47, 0.47 s wall | 8 tests passed, within 2 s |
| Warm `test:dynasty -- --suite players` | 2.66, 2.21, 2.02 s wall | 100,450 assertions per run, within 5 s |
| `test:affected -- --base HEAD` with a temporary standings source edit | 2.21 s wall | 8 native tests plus 32,522 data assertions, within 10 s. All other changes were absent. |
| Standalone `test:dynasty` | 90.91 s reported, 91.30 s wall | 1,020,339 assertions, 0 failures, 3 explicitly skipped scenarios, over 30 s |
| Chromium test | 34.89 s in final combined run | Over 30 s. Earlier standalone run passed in 38.45 s before adding the team route assertion. |
| Final `test:all` | 129.39 s reported, 130.05 s wall | 8 native tests, 1,020,343 data/browser assertions, 0 failures, 4 explicitly skipped scenarios, over 60 s |
| Final web and Electron renderer builds | 3.20 s and 2.85 s wall | Both passed. Generated JS contained no test bridges. |

The final combined run used a clean worktree at `8807da7f474ca10d9b0cde4f98d5af897475d7f9`. Its 93.35 s data stage included 63.13 s in explicit import calls, 4.81 s in decode, 6.83 s in bulk snapshots, 6.81 s in timeline validators and 6.14 s in backup and restore. The eleven chronological checkpoints accounted for 61.64 s. The slowest checkpoint import was `11_endseason` at 8.42 s. Browser workflow took 34.25 s of the 34.89 s browser stage. Chromium startup took 0.19 s and native migration 0.23 s. Fixture reads and hashing took 0.04 s. Publishing the 55 MiB local snapshot cache took 0.37 s.

For the fresh suite, production database work dominates the timing. The harness decodes each distinct save once per fresh data run, shares bulk snapshots across validators, and runs a single Chromium instance for the UI and migration checks. Recovery remains isolated from the chronological archive. Fresh replay and the browser workflow still exceed their targets on this machine. Routine verification uses the native or legitimately cached affected path, while importer, decoder, schema and unknown changes select the fresh checks.

The negative controls caught a missing roster member, incorrect award UID, changed archived score and incorrect coach career total. A missing fixture and a changed byte in a disposable copy both returned exit status 1 with `BLOCKED`, including the latter when a valid targeted cache was present. A combined run that overlapped a harness edit also returned `BLOCKED` and withheld the cache. The unchanged-input rerun passed. The lockfile passed `npm ci --ignore-scripts --dry-run`.

## Coverage boundaries

The [coverage inventory](COVERAGE.md) lists checks and gaps by domain and table. The highest-value missing input is a save with final `RCTC` class results. Other open cases include independently verified recruit-to-roster linkage, ambiguous player or coach identity changes, a conflicting final score, an injected archive write failure, additional native migrations, native Windows Electron IPC and picker permissions, and broad UI rendering and interactions. The backup test round-trips a real archive into an empty database and checks existing-archive conflict preview. It does not overwrite a populated archive. Playwright uses one temporary Chromium process rather than launching per check.

## Changed files

| Files | Purpose |
|---|---|
| `.gitignore` | Exclude generated reports, fixture bytes, cache and bundled test modules. |
| `AGENTS.md`, `TESTING.md` | Point to the authoritative testing policy, budgets, and maintenance and provisioning instructions. |
| `package.json`, `package-lock.json` | Add test entry points and pin development tools. |
| `tests/fixtures/manifest.json`, `tests/fixtures/references.json` | Declare real-save provenance and independent source expectations. |
| `tests/harness/application.js`, `tests/harness/node-runtime.mjs` | Load production modules with disposable Dexie and local assets in Node. |
| `tests/harness/fixtures.mjs`, `tests/harness/replay.mjs` | Read immutable inputs, decode, import and take one bulk snapshot per checkpoint. |
| `tests/harness/report.mjs`, `tests/harness/run.mjs` | Report assertions, error scopes, elapsed times and suite outcomes. |
| `tests/harness/recovery.mjs` | Check archive replay, reconciliation, revision conflict, deletion and backup. |
| `tests/harness/selection.mjs`, `tests/harness/cache.mjs` | Select suites from Git changes and reuse only validated, content-fingerprinted archives. |
| `tests/harness/browser.mjs`, `tests/harness/folder.mjs` | Exercise real renderer, worker, native IndexedDB and desktop file reader. |
| `tests/validators/source.mjs`, `tests/validators/index.mjs` | Read source projections, compare exact row membership, and coordinate validation. |
| `tests/validators/season.mjs`, `tests/validators/players.mjs` | Validate teams, statistics, games, standings, coaches, rosters, identity and latest snapshots. |
| `tests/validators/honors.mjs`, `tests/validators/recruiting.mjs` | Verify awards, recruit membership, offseason interest and transfer-source links. |
| `tests/regression-harness.test.js` | Prove targeted corruption is caught and selection escalates shared changes. |
| `tests/COVERAGE.md`, `tests/VERIFICATION.md` | Inventory evidence and document verification, limitations and timing. |

## Reproducing the checks

```sh
npm ci
npm test
npm run test:affected -- --base HEAD
npm run test:dynasty -- --suite players
npm run test:dynasty
npm run test:ui
npm run test:all
npm run build
npm run build:electron
```

The worktree already contains the phased commits above. Reports are generated under `.regression/reports/` by default. To verify the actual UI outside the automated run, refresh from the week-six save, open Recruiting and Air Force's team page, then confirm the preseason rollover and reload. Use a disposable tracker profile for this reproduction.

## Correction pass — December 7, 2026

The correction pass ran on the same Linux x86-64 host class described above (Xeon Platinum 8573C, 9 visible CPUs, 9.7 GiB RAM), with Node 24.22.3 and npm 11.19.1. The eleven fixtures were read from the existing private fixture directory and matched the manifest.

| Check | Before corrections | Correction pass | Result |
|---|---:|---:|---|
| `npm test` | 1.23 s, 8 tests passed | 0.47 s reported, 15 tests passed | Pass; new Git-scope, role, calculation, and omission fault controls included |
| Fresh `npm run test:dynasty -- --no-cache` | 94.93 s, 1,020,339 assertions, no failures | 104.99 s, 1,169,010 assertions, 3,079 failures, 3 documented gaps | Fails on source-backed identity and recovery defects below; expanded checks add about 149k assertions |
| `npm run test:all` | Not rerun before corrections | 99.38 s reported / 99.84 s wall, 1,169,012 assertions, 3,079 failures, 1 browser-launch error, 3 documented gaps | Fails; native passed, fresh checks exposed product defects, Chromium could not launch |
| `npm run test:ui` | — | Blocked before Chromium workflow | The runner executed its filesystem check, but Playwright's expected browser was absent. `/usr/bin/chromium` is a stub whose `/opt/codex/browsers/chromium` target is missing. Playwright download returned HTTP 403. |
| `npm run build` / `npm run build:electron` | — | 3.71 s / 3.15 s | Both passed; Vite emitted its existing large-chunk warning (>500 kB). |

The fresh replay took about 10 seconds longer than baseline. This pass added source-based career totals, team per-game calculations, generalized rollover checks, and full recovered-stat field comparisons. Import and persistence remain the primary runtime cost; I did not weaken those checks or change import behavior for speed. A warm targeted rerun was withheld because the strict fresh run failed, so no updated validated cache was published. The previous cache was correctly invalidated by the expanded feature-source fingerprint.

### Defects found

- **Returning player UID discontinuity:** At `09_newpreseason`, 7,788 players were matched across source rosters by name, hometown, position, and compatible class progression. Of those with a prior UID baseline, 404 have a different UID in the current season map. The check reports 807 matched players without a prior map row as unverified, and separately reports ambiguous name matches. The fixture supports a confidence-based continuity check; the 404 mismatches need application-level review.
- **Incomplete historical stat recovery:** 2,675 archived 2026 player rows differ from recoverable source stat fields after rollover. A focused reproduction for PGID `1002` showed the week-six archive still had `gpOff: 0` and null passing/receiving fields after importing `09_newpreseason`, even though its retained PSOF row contains those season totals. The importer currently excludes some historical players from its retained-history reconciliation. I left this product behavior unchanged and kept the failure visible.
- **Career totals double counting:** `STAT_DEFS` repeats some stat keys for display groups. The old career aggregation iterated those duplicates, doubling `rushTd`, `recvTd`, `fgm`, and `xpm`. The calculation is now a shared production helper that aggregates each unique key once; native controls and independent season totals pass.

The correction pass also closed validator holes: an omitted coach base or wrong base fields fail against the coach's earliest source-validated season; an omitted honor cannot be hidden by omitting its player row; required postseason placeholders and bowl slots derive from schedule source rows; and recovery compares retained stat fields, not only UID continuity. A preexisting recovery expectation incorrectly called the week-17 historical save complete; it now correctly expects partial season coverage.

### Deviations and remaining evidence gaps

- The complete browser workflow could not run. The only visible Chromium executable is a broken launcher, and downloading Playwright Chromium was denied with HTTP 403. Native browser storage, rendering, and migration assertions remain unverified in this workspace.
- The fresh regression gate is intentionally red for the two product defects above. I did not weaken expectations or make an unrequested importer identity/recovery change.
- Still missing: final `RCTC` results, independently confirmed transfer destinations, coach carousel, conflicting final scores, injected write failure/rollback, populated-backup overwrite, more migration versions, native Windows IPC/picker/permissions, and broad UI rendering/interaction coverage. The lifecycle transfer count is a same-bio team-change candidate count (805), not proof of transfer destinations.

## Current data-integrity correction — December 7, 2026

This section supersedes the earlier “Correction pass” results above. Work continued directly on `architecture-refactor`, starting at `59b2fb969eee98d9453b145da2a7d39af2b6683d`. The eleven private saves in `F:\Test Dynasty Files` matched `tests/fixtures/manifest.json`; no fixture bytes or reports were added to Git.

### Findings and corrections

- **PLY-06 — validator false positives, no confirmed importer identity defect.** The old 404 findings came from comparing `08_midrecruiting` to `09_newpreseason`. That recruiting save contains retired `PTYP=3` rows and reused PGIDs. For example, PGID 117 is Johnique Thomas in `05_seasoncomplete`, Amarie Archer with `PTYP=3` in recruiting, and has both that retired row and active Elishah Jackett in the rollover save. The importer correctly drops the retired duplicate when an active row shares the PGID. The old validator compared Amarie's retired row to Elishah's active UID. Seven direct UID mismatches and 397 “departed history” expectations came from this bad baseline/active-roster assumption. The corrected completed-season-to-rollover check reports 7,765 unique returning matches, 2,698 departures, 2,651 incoming players, 1,267 ambiguous name candidates, 657 same-bio team changes, zero missing map baselines and zero UID disagreements. The 657 team changes are candidates, not proven transfers. The earlier 807 missing baselines are not established defects.
- **PSTAT-03 — false expectations and one confirmed recovery defect.** The old oracle compared every archived row to source values keyed only by PGID, converting absent source fields into expected nulls. Of the 2,675 row-level differences, 1,654 had no source stat fields, so expecting null contradicted archive preservation. The 1,021 rows with source values also included recycled PGIDs: PGID 1002 is Daniel Cobbs in the week-six archive and completed-season source, Colby McCalister in recruiting, and Stephon Smith in rollover; its rollover PSOF/PSOL rows therefore cannot safely be assigned to Daniel. The archive is preserved for this PGID.
- **Confirmed recovery defect: PGID 3057.** The archived player Jacob Eberhart matches the completed-season, recruiting and rollover PLAY biographies. The PSDE row is present in both recruiting and rollover with the same season index and totals. The archive had one tackle; the source records two tackles, one sack and one pass defense with the same games-played count. The importer skipped the whole group because games played had not increased. Recovery now accepts changed non-null fields when the source has at least the archived game count, preserves archived values for source-null fields, and honors explicit zero. The fixture regression verifies the corrected fields and a repeated rollover verifies idempotence.
- Across the rollover recovery check, 7,982 archived owners matched unique completed-season and rollover biographies, 35,285 fields were independently confirmed against both saves, 1,024 owners and 16,851 field values remain ambiguous, and 2,724 archive rows have no source stats. Ambiguous fields are reported as a coverage gap, not a pass. No speculative merge or archive migration was added.

### Current verification and performance

| Check | Result |
|---|---|
| Baseline before edits | 15 native tests passed; fresh data replay reproduced 1,169,010 assertions, 3,079 failures and 3 gaps in 49.23 s. The identity and history counts were not all product defects. |
| Final fresh data replay | `node tests/harness/run.mjs --no-cache`: 1,494,829 assertions, 0 failures, 0 blocked, 0 errors and 4 visible gaps in 54.96 s. The 30 s data target is still exceeded. |
| Cache-publishing replay / warm players suite | Fresh replay passed in 56.05 s and published the validated cache; `node tests/harness/run.mjs --suite players` then passed 114,916 assertions in 1.24 s. |
| Native regression tests | 16 passed, 0 failed; Node test duration 1.04 s. |
| Web build / Electron renderer build | Passed in 2.00 s / 1.98 s. Existing >500 kB bundle warning remains. |
| Task-base affected run | `npm run test:affected` against `59b2fb969eee98d9453b145da2a7d39af2b6683d`: 16 native tests passed and the fresh data replay had 0 failures; total 90.93 s, 1 browser error. The 10 s affected target is exceeded. |
| Chromium | Installed Chromium 147 launched with `DYNASTY_CHROMIUM`, but the first refresh stayed at “Checking the save against the archive...” for the 30 s UI timeout. The dialog now includes diagnostic text. The browser workflow, migration and reload checks remain unverified. |

The full uncached replay's internal data stage was about 55 s; the latest checkpoint imports remain the largest repeated cost. The indexed lifecycle matcher removes roster-wide scans, and the archive cache no longer fingerprints downstream `src/features` code because domain checks rerun current feature code on cache hits. A cache-hit bug that passed a manifest entry without its fixture bytes was fixed. The warm `players` suite completed in 1.24 s. The affected run exceeded its 10 s target because it selected the full data replay and Chromium workflow; the browser's stalled refresh remains the specific environmental/product-path blocker.

The historical-cancel validator also had a stale expected snapshot: a preceding repeated rollover correctly advances import metadata. The cancel check now snapshots that post-repeat state and still compares every archive table and the complete dynasty row for exact preservation.

The correction changes fresh/partial archive recovery only. Existing user databases are not migrated automatically. A user with partial coverage may refresh the relevant save and accept the normal recovery confirmation; the transaction, revision guard, identity checks and archive ownership rules still apply. Completed histories are not rewritten. PGID ownership or field values not established by the available sources remain unresolved.

Remaining data gaps include 16,851 source-ambiguous stat fields, absent final RCTC data, and unverified recruit-to-roster links. Native Windows IPC/picker/permission behavior also remains outside this suite.

## Architecture-refactor pre-merge closeout — December 7, 2026

The earlier Chromium timeout was a harness timeout, not a reproduced importer defect. The Playwright refresh wait stopped at 30 seconds while the production CSV parser allows up to 60 seconds per file; its last observed UI state was still “Checking the save against the archive...”. The harness now allows 90 seconds for the complete refresh. With no product-code changes, the Chromium refresh workflow completed in 13.51 seconds, covering both refreshes, rollover confirmation, and persistence after reload; the separate native IndexedDB migration check took 0.15 seconds. The timeout was therefore caused by the test's overly short outer wait on the earlier run; no application defect was observed.

Feature `.jsx` paths now select their domain validators and the web production build. Affected-selection regression assertions cover JSX and non-JSX feature paths. `TESTING.md` now requires targeted-first checks, a 10-minute troubleshooting time box, and no redundant full replay when the failing stage can be isolated.

### Final closeout verification

| Check | Result |
|---|---|
| Native tests within `npm run test:all` | 16 passed, 0 failed; Node test duration 0.80 s. |
| Fresh archive replay within `npm run test:all` | 1,494,831 assertions, 0 failures; 52.69 s. Four source-coverage skips remain. |
| Combined `npm run test:all` browser launch | Blocked before browser checks because Playwright's managed headless Chromium was not provisioned. The command used the private fixtures from `F:\Test Dynasty Files`. |
| Isolated `npm run test:ui` with `DYNASTY_CHROMIUM` set to installed Chrome 158.0.8127.108 | Passed in 14.41 s: 4 assertions, 0 failures, 0 blocked, 0 errors. Browser refresh took 13.51 s; migration took 0.15 s. `NATIVE-01` remains skipped because real Windows Electron IPC and directory permissions are not exercised. |

The final verification is complete across native, fresh-data, and Chromium stages, with the browser stage run separately after configuring the installed browser. A single combined command did not reach its browser stage because the default Playwright binary was missing. No web or Electron production build was run because this closeout changes test selection and instructions only; no product JSX or other production code changed. Actual Electron IPC/picker permissions and the data coverage gaps listed above remain outside this verification.

## Development-workflow corrections — December 8, 2026

The affected selector now composes checks for mixed changes instead of escalating unrelated categories to fresh replay and browser integration. Regression assertions cover CSS plus documentation, feature plus shared CSS, shared components, shell/navigation, browser-only tests, selection/reporting, rankings, multiple feature domains, importer/persistence, and unknown paths. Rankings map to the games/standings contract. The archive cache now fingerprints archive-producing code, validators, source assets, dependencies, and fixture data while excluding browser, selection, and reporting code. Focused cache assertions confirm that importer/fixture changes invalidate and browser-only changes do not.

The browser runner supports focused route, fixture-backed filter, and folder-reader scenarios. The full scenario retains real refresh, rollover, persistence, migration, and folder-reader coverage. It ignores only Chromium's exact `ERR_FAILED` console message for requests the harness deliberately blocks; page exceptions and other console errors remain failures.

| Check | Result |
|---|---|
| Native checks | 17 passed, 0 failed in 0.79 s. |
| Focused startup smoke | Passed in 1.72 s, without fixture imports or feature-route claims. |
| Focused folder reader | Passed 2 assertions in 0.07 s on one verified fixture. |
| Full browser scenario | Passed 4 assertions in 16.87 s, including two real refreshes, rollover, IndexedDB persistence, compact filters, and migration. |
| Combined `npm run test:all` | Passed 1,494,833 assertions with 0 failures, 0 blocked checks, and 0 errors; elapsed 67.91 s. Fresh data replay took 49.71 s and browser checks took 16.82 s. Five documented coverage gaps remain, including native Windows IPC/picker permissions. |

No screenshots or visual comparisons were run. All 11 active regression fixtures were consumed and verified against their unchanged manifest hashes.

## Phase 2 closeout — December 8, 2026

Mixed feature/shared-component changes now combine the relevant domain suite with filter interactions. Mixed shell/shared-component changes run browser integration and a build without forcing fresh data replay. Changes to `run.mjs` select fresh data and its source is retained in the archive-cache fingerprint. Folder-reader checks select their fixture by the explicit `browserSeason` role. The no-dynasty startup check now reports `UI-STARTUP` and claims only application startup; it no longer implies that feature routes were rendered.

Player Awards keeps its filter summary as a footer below the flex controls inside the popover and restores its original `Filters` tooltip. Browser assertions cover both. The UI architecture provenance link now targets the immutable provenance document on the `ui-evaluation` reference branch, and the `npm test` timing reference now describes the native suite (about 0.8 s); the separate warm players suite remains 1.24 s.

| Check | Result |
|---|---|
| Native suite | 17 passed in 0.80 s. |
| Startup smoke | Passed in 1.43 s with zero fixtures; startup identifier only. |
| Full browser scenario | Passed in 16.86 s, including the Player Awards footer and tooltip assertions. |
| Combined `npm run test:all` | Passed 1,494,833 assertions, 0 failures, 0 blocked checks, and 0 errors in 67.73 s. Data replay took 49.65 s; browser checks took 16.72 s. Five coverage gaps remain, including native Windows IPC/picker permissions. |

The 11 active fixtures retained their manifest hashes. No screenshots were captured or compared.
