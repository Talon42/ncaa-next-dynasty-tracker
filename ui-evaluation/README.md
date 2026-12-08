# NCAA Next UI Evaluation Playground

This is an isolated design experiment on the `ui-evaluation` branch. It compares the current Player Stats visual baseline with four free dashboard templates. All previews show Player Passing Stats from the same read-only fixture snapshot; navigation outside this page is intentionally marked preview-only.

## Run it

From the repository root, install the normal app dependencies and the evaluation-only dependencies once, then start the preview shell:

```powershell
npm ci
npm --prefix ui-evaluation ci
npm run dev:ui
```

Open the local address printed by Vite (normally `http://127.0.0.1:5174`). The selector changes the iframe preview immediately; no fixture import or app database is used. The toolbar remembers the selected template, theme, viewport and filters in browser-local storage. `Reset` clears those evaluation preferences. The original app baseline is dark-only, matching the current app palette; the four templates support light and dark.

## Data and assets

`data/2026.json` is a compact presentation snapshot generated from `tests/fixtures/saves/03_week6` after checking its committed manifest hash. The generator uses the existing regression decoder/importer in a disposable `fake-indexeddb` database, then the production player stats definitions, derived values, formatting, abbreviations and conference names. It exports 294 passing players from the 2026 season. One known source-backed row is Noah Kim (Eastern Michigan): 1,885 passing yards, 17 passing touchdowns and 188 attempts. The 138 team marks are copied locally from ESPN’s College Football directory/CDN; the runtime previews make no network requests.

To regenerate the snapshot after an intentional evaluation dataset change:

```powershell
node ui-evaluation/scripts/generate-snapshot.mjs
node ui-evaluation/scripts/download-logos.mjs
```

This reads the immutable regression fixture and never opens or writes to the normal app IndexedDB. The source fixture path, SHA-256, season, generator and asset source are included in the JSON metadata. Original saves are not served by the evaluation Vite server; its filesystem deny list blocks `tests/fixtures` and `.regression`.

## Layout

- `registry.js` is the single list of preview ids, labels, entry URLs, theme support and upstream provenance.
- `previews/<id>/` owns each template’s React entry and styles. Each preview is a separate HTML document in a same-origin iframe, so framework resets and providers stay inside that preview.
- `shared/use-passing-data.js` owns the immutable dataset view and common filter/sort state. `shared/PassingControls.jsx` supplies the control markup used by the original baseline and Tabler; the other templates use their native controls. Each table and application shell remains template-specific.
- `scripts/generate-snapshot.mjs` uses the repository’s production decoder/importer and stat helpers. `scripts/download-logos.mjs` creates local logo files.
- Dependencies and their lockfile are under `ui-evaluation`; no template dependencies were added to the production package.

## Upstream review and adaptations

All four upstreams are MIT licensed. Exact sources, reviewed revisions and template notices are in [PROVENANCE.md](./PROVENANCE.md) and the central registry. Tabler is a Bootstrap 5 HTML/Sass dashboard, not a React starter; this preview follows its light sidebar, compact utility navigation, restrained blue action color, small bordered cards and dense data table. The current shadcn-admin and TailAdmin releases are React 19/Tailwind 4 projects, and Mantine Analytics is Next 16/React 19/Mantine 9. Their React 19 and (for Mantine) Next application stacks are kept out of the production React 18 app; the isolated evaluation package uses React 19 and Vite, with the Mantine preview using the actual Mantine controls/provider. shadcn-admin and TailAdmin follow their respective source layouts and token conventions in their own isolated CSS documents. There are no template runtime CDN links.

The original baseline uses the repository’s current global/Player Stats styles inside its iframe and a read-only shell/table projection. The original page’s database, importer, router and production components are not mounted in this playground.

## Verification and screenshots

Run the evaluation smoke after installing dependencies and making Chromium available to Playwright:

```powershell
node ui-evaluation/smoke.mjs
```

It checks all five entry points, the fixture row/sample values, sort and filters/reset, preserved state while switching, theme selection, same-origin assets and narrow viewport overflow. It saves one common-viewport dark-theme comparison image per supported template (the original uses its native dark theme) under ignored `ui-evaluation/reports/screenshots/`, plus measured cold/warm switching times in `ui-evaluation/reports/smoke.json`.

## Remove the playground

Remove the `dev:ui` script from root `package.json` and delete `ui-evaluation/`. The production Vite entry and production output do not include this directory. No production migration is implied by this experiment.
