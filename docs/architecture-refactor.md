# Architecture refactor verification

The local `architecture-refactor` branch started at `ea1ae56cfb11883d52719ca9733820ef60926f02`, the fetched head of `origin/on-demand-dynasty-import`. The fresh clone was clean before branching. The base held 107 tracked files and one root `AGENTS.md`. `main` was at `57dbcabd3a68bcc7ec98724208e22fe9f6a25f39`. The seven refactor commits were published on GitHub at `093f014e21f232c44ce24f28ca8d18d6612b6f10`. Their Git trees match the corresponding local commits.

The source matched the audit's registered database, backup, CSV and stylesheet blobs. The checkout already had versioned native profile dialog sizes and the ranking-to-prospects drill-down. The route split carries both through. The existing Team Stats cell renders a poll badge and the Postseason table can suppress image fallback, so those cells retain their feature-specific implementations. Seven other team cells had identical markup and fallback behavior and now use the same component.

## Checkpoints

| Phase | Commit | Change and verification |
|---|---|---|
| 0. Baseline | `74663c3` | Replaced the testing prohibition with the approved policy and added four targeted tests. Web and Electron renderer baseline builds passed. Seeded disposable Chromium storage for before-and-after checks. |
| 1. Ownership | `25fdf0e` | Moved the app, all 16 pages, common helpers, storage modules and decoder. Updated static imports, both decoder scripts and the worker URL. The web and Electron renderer outputs were byte-identical to the baseline. The browser smoke check passed. |
| 2. App and dynasty workflows | `7aa234f` | Split shell layout, route composition, search, dynasty lifecycle, folder refresh, backup and maintenance dialogs. Both builds and the browser smoke check passed. Eight initial screenshots matched their baseline pixels. |
| 3. Recruiting pilot | `140647d` | Split recruiting class and board queries, view calculations, tables and recruit profiles. The build and browser checks passed, including the legacy 2026 ranking key displayed as the 2027 class. |
| 3. Remaining features | `5d8627d` | Extracted player and coach profile queries and sections, tables and other presentation for players, teams, coaches, postseason, awards, schedule and rankings, plus conference record calculation. Both builds passed. Seeded browser routes and the dynasty workflow checks passed. |
| 4. Shared UI and styles | `30a9b2e` | Reused identical team cells and coach approval labels, and split the stylesheet at existing cascade boundaries. Both renderer builds and the complete browser check passed. Compiled CSS matched the baseline byte for byte. |
| 5. Import and persistence gate | Phase 1 relocation | The decoder, CSV adapter and schema are in their target directories. Verified source equivalence, worker output, planner decisions, v24 migration, v25 reopen, backup/restore and optimization with disposable fixtures. Importer internals stayed together during the refactor. The real-save follow-up is recorded below. |
| 6. Documentation and final checks | This commit | Added ownership guidance, verified imports and checked the final diff for stale paths, cycles and unintended changes. |

## Verification results

- **PASS** `npm ci`, `npm test`, `npm run build` and `npm run build:electron` with Node 24.22.3, npm 11.19.1 and Vite 7.3.0. The test suite passed four scenarios with zero skips. The cases cover legacy recruiting year lookup, correction of wrapped class scores without compounding, parsing of synthetic primary and offseason DB08 containers, and rejection of truncated containers. The baseline and final builds report the same Vite bundle-size warning.
- **PASS** Both built renderers started in Chromium at their actual base paths, reloaded a deep link and surfaced the expected invalid-save error from the emitted worker. The Electron renderer was served by the repository's Electron server. The smoke check used a synthetic stand-in for the desktop folder bridge.
- **PASS** Disposable browser checks covered the first-dynasty flow, invalid name validation, switching dynasties, deletion of the inactive dynasty, backup export, backup conflict preview and data round-trip, and optimization with a retained synthetic folder token. The portable backup omitted the token. Latest player snapshots rebuilt after restore.
- **PASS** Browser checks covered the populated feature routes, schedule cards and table, recruiting class drill-down, compact recruit profile, player search and expanded profile overlay, Escape returning to the background route, direct profile navigation, mobile drawer cleanup, legacy redirect, and unknown route. All 24 captured baseline and final screenshot pairs matched pixel for pixel. Recruiting was captured at 420, 700, 900, 1024, 1440 and 1500px.
- **PASS** Against real IndexedDB in a disposable Chromium profile, a synthetic v24 recruiting row migrated through v25, preserved its score and an unrelated preference, and survived reopening. Seeded archive cases confirmed older-week detection, historical-year classification, rollover to 2027 and partial-coverage planning. The decoder worker bundles were byte-identical to baseline.
- **PASS** Case-sensitive static imports resolved with zero cycles across 113 JavaScript and JSX modules. The database schema, backup, latest snapshot, CSV import, progression and source logic matched the baseline after accounting for import and worker path rewrites. The existing dependency lock, HTML, Vite configuration, public assets and Electron code matched the base.

## Real PCSX2 save verification

The supplied `dynasty.7z` contained 11 extensionless saves, from `01_preseason` through `11_endseason`. Its SHA-256 is `719e05bc13c461c1ba6ded6f33c69b6aa247a3aa8fdc6da4a04477e21bb9305f`. The tests used read-only fixture copies and separate, disposable Chromium profiles. The app used the real Refresh Dynasty UI, decoder worker, importer and IndexedDB. A local test bridge supplied the save bytes. A separate check exercised the actual desktop folder-reading module with copies in individual folders on both revisions.

| Check | Result |
|---|---|
| Decode all 11 saves | Matching phase metadata and CSV output on both revisions. |
| File source | Both desktop folder-reading implementations returned the source bytes for all 11 saves and rejected a missing folder. |
| Chronological import | Matching contents across all 25 IndexedDB tables at each of the 11 refreshes. Recruiting advanced from week 1 to week 3, and the season rolled from 2026 to 2027. |
| Replay of 2026 Week 1 after completing 2027 | Matching outcomes. Both branches kept the newer game and player archives and recorded the older save's phase metadata, including its MPSA value. |
| Rollover with an incomplete 2026 archive | Matching confirmation. Cancelling preserved every table. Accepting kept 2026 marked partial and recovered some historical player data. |
| Historical 2026 completion with 2027 active | Matching confirmation. Cancelling preserved every table. Accepting filled the 2026 archive and cleared its partial status while keeping 2027 active. |

The 17 matching comparison points include the 11 chronological refreshes, one replay and five reconciliation actions. Timestamp fields were normalized and test UUIDs were deterministic. In an initial reconciliation comparison, only one profile wrote the implicit cards preference during capture, and randomly selected coach quotes differed. The repeated reconciliation used the same initial view preference and a fixed random value. Selecting the schedule table explicitly saved the preference and restored it on reload on both versions. The final chronological archive held 1,818 games, 23,437 player-season records, 14,466 player identities and 4,830 offseason recruiting records. The uploaded saves contained no final class-ranking results.

## Limits and deferred work

- **NOT RUN** The supplied saves did not exercise final class-ranking or transfer tables, conflicting completed scores, or an actively locked or changing save file. The existing synthetic tests still cover ranking correction and legacy year lookup.
- **NOT RUN** Native Windows Electron launch and IPC, the real browser directory picker and permission renewal, blocked IndexedDB deletion with another tab open, and deletion of the last dynasty. The browser renderer and synthetic bridge checks cover only the listed paths.
- The static review surfaced a pre-existing fallback in coach profile data that references `seasonYear` without a local binding. The populated coach fixture did not trigger that expression. The refactor moved the query code without changing the fallback.

## Local commit commands

The branch already contains these commits. These are the staging boundaries and messages for reproducing them in order.

```sh
git add AGENTS.md package.json tests
git commit -m "Establish targeted refactor verification"

git add -A -- src scripts tests
git commit -m "Organize renderer modules by ownership"

git add src/app src/dynasty
git commit -m "Separate app shell and dynasty workflows"

git add src/features/recruiting
git commit -m "Separate recruiting data, tables, and recruit profiles"

git add src/features
git commit -m "Extract feature views and profile data"

git add -A -- src
git commit -m "Share matching team cells and preserve stylesheet order"

git add AGENTS.md README.me docs/architecture-refactor.md
git commit -m "Document renderer architecture and refactor verification"

git add docs/architecture-refactor.md
git commit -m "Record real PCSX2 save verification"
```

## Changed files

| File | Reason |
|---|---|
| `AGENTS.md` | Record ownership and the approved risk-based testing policy. |
| `README.me` | Document the renderer layout and test command. |
| `docs/architecture-refactor.md` | Record checkpoints, checks and fixture limits. |
| `package.json` | Expose the Node regression suite through npm test. |
| `scripts/discover_layout.js` | Point the layout discovery and generation script at the decoder and recruiting rules. |
| `scripts/re_bowl_bruteforce.js` | Point the bowl analysis script at the relocated decoder. |
| `src/App.jsx` | Replaced by the composition module under src/app and its owners. |
| `src/app/App.jsx` | Compose the shell, routes, search and dynasty workflows. |
| `src/components/AppFrame.jsx` → `src/app/AppFrame.jsx` | Place existing app presentation or navigation under the app owner. |
| `src/app/AppLayout.jsx` | Own desktop and mobile shell markup and drawer lifecycle. |
| `src/app/AppRoutes.jsx` | Own route declarations, routed card sizing and profile overlays. |
| `src/components/BackBreadcrumb.jsx` → `src/app/BackBreadcrumb.jsx` | Place existing app presentation or navigation under the app owner. |
| `src/app/GlobalSearch.jsx` | Render search controls and preserve profile background navigation. |
| `src/app/NavigationLinks.jsx` | Share the alphabetical desktop and mobile navigation links. |
| `src/app/useGlobalSearch.js` | Own the debounce, snapshot queries and result ranking. |
| `src/components/HeaderLogo.jsx` → `src/components/football/HeaderLogo.jsx` | Place existing shared UI under its owner and update imports. |
| `src/components/MatchupTeamLink.jsx` → `src/components/football/MatchupTeamLink.jsx` | Place existing shared UI under its owner and update imports. |
| `src/components/ProfileLink.jsx` → `src/components/football/ProfileLink.jsx` | Place existing shared UI under its owner and update imports. |
| `src/components/football/TeamCell.jsx` | Reuse the matching team name and logo cell. |
| `src/components/football/teamLogoFallback.js` | Share the existing fallback logo URL. |
| `src/components/ModalOverlay.jsx` → `src/components/modals/ModalOverlay.jsx` | Place existing shared UI under its owner and update imports. |
| `src/components/ProfilePageModal.jsx` → `src/components/modals/ProfilePageModal.jsx` | Place existing shared UI under its owner and update imports. |
| `src/components/modals/portalModal.css` | Own this existing CSS section at its original cascade position. |
| `src/components/modals/profileDialog.css` | Own this existing CSS section at its original cascade position. |
| `src/backup.js` → `src/database/backup.js` | Group existing persistence code and update its imports. |
| `src/db.js` → `src/database/db.js` | Group existing persistence code and update its imports. |
| `src/latestSnapshots.js` → `src/database/latestSnapshots.js` | Group existing persistence code and update its imports. |
| `src/persistence.js` → `src/database/persistence.js` | Group existing persistence code and update its imports. |
| `src/coachRecords.js` → `src/domain/coaches/coachRecords.js` | Make this football rule available independently of a page. |
| `src/conferences.js` → `src/domain/games/conferences.js` | Make this football rule available independently of a page. |
| `src/gameResults.js` → `src/domain/games/gameResults.js` | Make this football rule available independently of a page. |
| `src/postseasonMeta.js` → `src/domain/games/postseasonMeta.js` | Make this football rule available independently of a page. |
| `src/runningRecords.js` → `src/domain/games/runningRecords.js` | Make this football rule available independently of a page. |
| `src/archetype.js` → `src/domain/players/archetype.js` | Make this football rule available independently of a page. |
| `src/playerMeasurements.js` → `src/domain/players/playerMeasurements.js` | Make this football rule available independently of a page. |
| `src/playerRosterIds.js` → `src/domain/players/playerRosterIds.js` | Make this football rule available independently of a page. |
| `src/playerStatsUtils.js` → `src/domain/players/playerStatsUtils.js` | Make this football rule available independently of a page. |
| `src/prlu.js` → `src/domain/recruiting/prlu.js` | Make this football rule available independently of a page. |
| `src/recruitTendency.js` → `src/domain/recruiting/recruitTendency.js` | Make this football rule available independently of a page. |
| `src/recruiting.js` → `src/domain/recruiting/recruiting.js` | Make this football rule available independently of a page. |
| `src/recruitingClassScores.js` → `src/domain/recruiting/recruitingClassScores.js` | Make this football rule available independently of a page. |
| `src/recruitingClassYear.js` → `src/domain/recruiting/recruitingClassYear.js` | Make this football rule available independently of a page. |
| `src/dynasty/DatabaseMaintenanceDialogs.jsx` | Render backup and optimization dialogs. |
| `src/dynasty/DynastyDialogs.jsx` | Render create, options and delete dialogs. |
| `src/dynasty/DynastyModal.jsx` | Keep dynasty modal markup on the existing portal primitive. |
| `src/dynasty/DynastyRefreshDialog.jsx` | Render refresh progress, errors and confirmation. |
| `src/dynasty/useDatabaseMaintenance.js` | Own backup mutations and database optimization. |
| `src/dynasty/useDynasties.js` | Own dynasty loading, creation, switching and deletion. |
| `src/dynasty/useDynastyRefresh.js` | Own folder selection and the click-to-refresh workflow. |
| `src/pages/Award.jsx` → `src/features/awards/Award.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/awards/AwardResults.jsx` | Render awards tables, showcase cards and All-American groups. |
| `src/pages/PlayerAwards.jsx` → `src/features/awards/PlayerAwards.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/awards/awardLabels.js` | Share award naming and sort rules in the awards feature. |
| `src/awardWinnerStats.js` → `src/features/awards/awardWinnerStats.js` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/awards/awards.css` | Own this existing CSS section at its original cascade position. |
| `src/features/coaches/Coach.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/coaches/CoachHistoryTable.jsx` | Render the coach season history. |
| `src/features/coaches/CoachHonors.jsx` | Render the coach trophy room. |
| `src/features/coaches/CoachTendencies.jsx` | Render coach schemes, tendencies and their labels. |
| `src/pages/Coaches.jsx` → `src/features/coaches/Coaches.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/coaches/CoachesTable.jsx` | Render and format the coaches list. |
| `src/features/coaches/coachApproval.js` | Share identical approval labels between coach list and profile. |
| `src/features/coaches/useCoachProfileData.js` | Own coach profile queries and aggregation. |
| `src/features/players/Player.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/players/PlayerHonors.jsx` | Render player trophies, honors and badges. |
| `src/features/players/PlayerRatings.jsx` | Render ratings and progression with the existing rating colors. |
| `src/features/players/PlayerSeasonStatsTable.jsx` | Render player season and career totals. |
| `src/pages/PlayerStats.jsx` → `src/features/players/PlayerStats.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/players/PlayerStatsTable.jsx` | Render statistics category tables and the pagination control. |
| `src/features/players/playerProfileStats.js` | Share the profile statistic calculation with its table. |
| `src/features/players/playerStatValues.js` | Share stat selection rules between the stats page and its table. |
| `src/features/players/usePlayerProfileData.js` | Load identity, season stats, awards and team data. |
| `src/pages/BowlResults.jsx` → `src/features/postseason/BowlResults.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/postseason/PlayoffBracket.jsx` | Render the playoff bracket. |
| `src/pages/Postseason.jsx` → `src/features/postseason/Postseason.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/postseason/PostseasonResults.jsx` | Render postseason cards and configurable tables. |
| `src/pages/CoachesPollRankings.jsx` → `src/features/rankings/CoachesPollRankings.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/rankings/PollRankingsTable.jsx` | Render the coaches poll table. |
| `src/features/recruiting/RecruitProfile.jsx` | Render recruit details and embedded transfer-player profiles. |
| `src/features/recruiting/Recruiting.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/recruiting/RecruitingTables.jsx` | Render prospects and class rankings and expose the school drill-down. |
| `src/features/recruiting/recruitProfile.css` | Own this existing CSS section at its original cascade position. |
| `src/features/recruiting/recruiting.css` | Own this existing CSS section at its original cascade position. |
| `src/features/recruiting/recruitingViewModel.js` | Decorate, rank and sort recruiting data. |
| `src/transferPlayerIdentity.js` → `src/features/recruiting/transferPlayerIdentity.js` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/recruiting/useRecruitingData.js` | Load class years and snapshots with the existing request cleanup. |
| `src/pages/Home.jsx` → `src/features/schedule/Home.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/schedule/ScheduleViews.jsx` | Render weekly schedule cards and the table view. |
| `src/pages/ConferenceStandings.jsx` → `src/features/standings/ConferenceStandings.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/standings/conferenceRecords.js` | Calculate conference records from season games. |
| `src/pages/Team.jsx` → `src/features/teams/Team.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/teams/TeamResults.jsx` | Render team results in the single-season and grouped views. |
| `src/features/teams/TeamRosterTable.jsx` | Render roster rows, ratings and the pagination control. |
| `src/pages/TeamRosters.jsx` → `src/features/teams/TeamRosters.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/pages/TeamStats.jsx` → `src/features/teams/TeamStats.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/teams/TeamStatsTable.jsx` | Render team statistics and the rank-aware team cell. |
| `src/pages/TeamsIndex.jsx` → `src/features/teams/TeamsIndex.jsx` | Place the page or helper under its feature and update its imports or extracted view calls. |
| `src/features/teams/teamStatValues.js` | Share case-sensitive stat lookup between sorting and rendering. |
| `src/csvImport.js` → `src/import/csvImport.js` | Group the existing save pipeline and update references. |
| `src/tdb/db08.js` → `src/import/decoder/db08.js` | Group the existing save pipeline and update references. |
| `src/tdb/decodeWithLayout.js` → `src/import/decoder/decodeWithLayout.js` | Group the existing save pipeline and update references. |
| `src/tdb/dynastyImportWorker.js` → `src/import/decoder/dynastyImportWorker.js` | Group the existing save pipeline and update references. |
| `src/tdb/dynastySaveToCsvFiles.js` → `src/import/decoder/dynastySaveToCsvFiles.js` | Group the existing save pipeline and update references. |
| `src/tdb/extractDynastyDb.js` → `src/import/decoder/extractDynastyDb.js` | Group the existing save pipeline and update references. |
| `src/tdb/layouts/ncaa_next_required_layout.json` → `src/import/decoder/layouts/ncaa_next_required_layout.json` | Group the existing save pipeline and update references. |
| `src/dynastyProgress.js` → `src/import/dynastyProgress.js` | Group the existing save pipeline and update references. |
| `src/dynastySource.js` → `src/import/dynastySource.js` | Group the existing save pipeline and update references. |
| `src/tdbCsvBridge.js` → `src/import/tdbCsvBridge.js` | Group the existing save pipeline and update references. |
| `src/main.jsx` | Update renderer imports and load the ordered stylesheet. |
| `src/pages/Coach.jsx` | Replace the old location with its feature owner. |
| `src/pages/Player.jsx` | Replace the old location with its feature owner. |
| `src/pages/Recruiting.jsx` | Replace the old location with its feature owner. |
| `src/abbreviationService.js` → `src/services/abbreviationService.js` | Group existing shared data access or lookups. |
| `src/coachQuotes.js` → `src/services/coachQuotes.js` | Group existing shared data access or lookups. |
| `src/dynastyGames.js` → `src/services/dynastyGames.js` | Group existing shared data access or lookups. |
| `src/hometownService.js` → `src/services/hometownService.js` | Group existing shared data access or lookups. |
| `src/logoService.js` → `src/services/logoService.js` | Group existing shared data access or lookups. |
| `src/teamColorService.js` → `src/services/teamColorService.js` | Group existing shared data access or lookups. |
| `src/styles.css` | Split the monolithic file into ordered style modules. |
| `src/styles/base.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/controls.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/feedbackAndResponsive.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/footballTables.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/gameViews.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/index.css` | Load each CSS section in its original cascade order. |
| `src/styles/profiles.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/scrollbars.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/shell.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/statsControls.css` | Own this existing CSS section at its original cascade position. |
| `src/styles/tables.css` | Own this existing CSS section at its original cascade position. |
| `src/previousRoute.js` → `src/utils/previousRoute.js` | Group existing route, season and view preference helpers. |
| `src/seasonFilter.js` → `src/utils/seasonFilter.js` | Group existing route, season and view preference helpers. |
| `src/viewPreference.js` → `src/utils/viewPreference.js` | Group existing route, season and view preference helpers. |
| `tests/recruiting.test.js` | Protect recruiting class-year lookup and ranking score correction. |
| `tests/save-container.test.js` | Protect primary and offseason DB08 parsing and truncation handling. |
