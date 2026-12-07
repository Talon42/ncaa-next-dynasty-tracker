# Regression validation verification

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
