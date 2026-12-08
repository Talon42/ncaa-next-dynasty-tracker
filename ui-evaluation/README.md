# NCAA Next UI Evaluation Playground

This isolated playground compares the current production Player Stats presentation with four upstream dashboard systems. It uses the same read-only 2026 fixture snapshot for each preview. Preview navigation and controls outside this passing-stat view are disabled and identified as preview-only.

## Run

From the repository root:

```powershell
npm ci
npm --prefix ui-evaluation ci
npm run dev:ui
```

Open the local URL printed by Vite (normally `http://127.0.0.1:5174`). The parent shell switches between iframe-isolated previews and stores theme, viewport, filters and sorting in local storage. The Original baseline uses the application's current native dark theme; the four templates support light and dark.

## Data and behavior

`data/2026.json` is a compact snapshot generated from immutable fixture `tests/fixtures/saves/03_week6`, after the existing regression loader verifies its manifest size and SHA-256. The generator uses the production decoder, importer, Player Stats row eligibility, permanent identity mapping, statistics definitions, display/derived-value formatters, position/class labels, completed-game counts and passing qualifier logic. It contains 294 eligible passing rows from the 2026 season, including jersey, position, class, games, team/conference identity, local logo paths and production-formatted Passing columns. Search, filters, sorting and tied ranking follow Player Stats behavior; smoke verification compares every rendered row across all demos.

Regenerate with `npm --prefix ui-evaluation run snapshot`. This uses a disposable `fake-indexeddb` database and does not open or write to the application's normal IndexedDB. The root ignore rule excludes other `data/` directories; its narrow exception tracks only this required snapshot. The evaluation Vite server denies `tests/fixtures` and `.regression` so raw saves and verification reports are not served.

All 138 team marks are local files under `assets/team-logos/`. Previews do not request runtime data or fonts from the network.

## Template integrations

- **Tabler:** `@tabler/core` 1.8.1 stylesheet and native page, vertical navbar, card, form and table classes. Its upstream CSS supplies the visual system; `tabler.css` contains only evaluation density and mobile-sidebar behavior.
- **shadcn-admin:** pinned upstream sidebar and shadcn/Radix button, input, select, tabs and table source components, with its light/dark CSS token system and Tailwind 4 setup. Source attribution and notices are retained.
- **TailAdmin:** pinned upstream Base UI button, input, select, sidebar and table components, plus Tailwind 4 tokens and utilities. Its external font request is replaced by the same local Outfit font package.
- **Mantine Analytics:** Mantine's provider and native AppShell, navigation, controls, table, plus the pinned dashboard theme configuration and analytics layout rhythm.
- **Original:** production `AppLayout`, `PlayerStatsTable`, shared Player Stats styles and production stat formatter render the real baseline. Its preview uses the fixture view instead of connecting to the live application database.

Exact revisions, source paths, MIT notices and required evaluation adaptations are in [PROVENANCE.md](./PROVENANCE.md) and `licenses/`.

## Verification and screenshots

```powershell
node ui-evaluation/smoke.mjs
```

The smoke compares equivalent sorted and filtered states at 1680×1050 in every supported theme, then captures all five demos at a true 430px browser viewport. It checks readable controls, navigation and button hover states, exact row parity, sorting/ranks, qualifiers, keyboard operation, narrow-page overflow, inner table scrolling, local logo loads, repeated switch persistence and blocked fixture access. Screenshots and measured switching timings are written beneath ignored `reports/`.

Representative captures are in `reports/screenshots/`. The smoke report at `reports/smoke.json` records the complete screenshot matrix and switch timings.

For instructions on adding another authentic template integration, see [ADDING_DEMOS.md](./ADDING_DEMOS.md).
