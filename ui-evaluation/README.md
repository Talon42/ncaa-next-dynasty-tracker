# NCAA Next UI Evaluation Playground

This isolated playground compares the current production Player Stats presentation with twelve upstream dashboard systems. It uses the same read-only 2026 fixture snapshot for each preview. Preview navigation and controls outside this passing-stat view are disabled and identified as preview-only.

## Run

From the repository root:

```powershell
npm ci
npm --prefix ui-evaluation ci
npm run dev:ui
```

Open the local URL printed by Vite (normally `http://127.0.0.1:5174`). The parent shell switches between iframe-isolated previews and stores theme, viewport, filters and sorting in local storage. Viewport presets model exact preview CSS viewports: Desktop (1920 by 1080), Compact Desktop (1366 by 768) and Tablet landscape (1024 by 768). The preview is scaled uniformly only when the selected dimensions exceed the available host window; scaling does not change the iframe's responsive breakpoints. Desktop is the default. The Original baseline uses the application's native dark theme. Minimal UI exposes its upstream light theme; the other upstream demos support light and dark.

## Data and behavior

`data/2026.json` is a compact, committed snapshot based on save `03_week6`. It contains 294 eligible passing rows from the 2026 season, including jersey, position, class, games, team/conference identity, local logo paths and formatted Passing columns.

Use the committed snapshot as read-only. Do not regenerate or independently validate it unless explicitly requested. The root ignore rule excludes other `data/` directories; its narrow exception tracks only this required snapshot. The evaluation Vite server denies `tests/fixtures` and `.regression` so raw saves and verification reports are not served.

All 138 team marks are local files under `assets/team-logos/`. Previews do not request runtime data or fonts from the network.

## Template integrations

- **Tabler:** `@tabler/core` 1.8.1 stylesheet and native page, vertical navbar, card, form and table classes. Its upstream CSS supplies the visual system; `tabler.css` contains only evaluation density and mobile-sidebar behavior.
- **shadcn-admin:** pinned upstream sidebar and shadcn/Radix button, input, select, tabs and table source components, with its light/dark CSS token system and Tailwind 4 setup. Source attribution and notices are retained.
- **TailAdmin:** pinned upstream Base UI button, input, select, sidebar and table components, plus Tailwind 4 tokens and utilities. Its external font request is replaced by the same local Outfit font package.
- **Mantine Analytics:** Mantine's provider and native AppShell, navigation, controls, table, plus the pinned dashboard theme configuration and analytics layout rhythm.
- **Lightence:** Ant Design 4 components with Lightence's LESS token overrides and local Lato/Montserrat fonts.
- **PatternFly:** PatternFly's Page shell, managed PageSidebar navigation, Masthead, toolbar controls and composable responsive data table.
- **Carbon Design System:** Carbon's HeaderContainer, Header, fixed SideNav, responsive Grid, forms, tabs and DataTable components with Carbon's Sass design tokens.
- **Tremor:** the OSS dashboard template's shell, navigation and Tailwind tokens, with Tremor's documented reusable form/table components.
- **Minimal UI:** the upstream MUI theme modules, palette and typography with Material UI table and filter primitives. This reviewed theme provides light mode only.
- **Devias Kit:** the upstream MUI color schemes, typography, shadows and component theme with the responsive MUI table and controls.
- **CoreUI:** the upstream CoreUI React shell components and shell rules, including responsive sidebar occupancy, cards, forms and scrollable table.
- **Vital Admin:** the upstream native theme/layout/component styles and original app-shell, page, field and table conventions.
- **Original:** production `AppLayout`, `PlayerStatsTable`, shared Player Stats styles and production stat formatter render the real baseline. Its preview uses the fixture view instead of connecting to the live application database.

Exact revisions, source paths, MIT notices and required evaluation adaptations are in [PROVENANCE.md](./PROVENANCE.md) and `licenses/`.

## Verification

Verification is limited to the evaluation playground. The smoke script checks the selector iframe and all three child viewport presets. Pass one ID (for example `carbon`) to check one demo; omit the ID to check every registered demo:

```powershell
npm --prefix ui-evaluation run smoke -- carbon
```

The new demos' light/dark and viewport screenshot matrix is stored in `screenshots/`. Regenerate it with `node ui-evaluation/smoke.mjs --visual minimal-ui devias-kit coreui vital-admin` from the repository root.

For instructions on adding another authentic template integration, see [ADDING_DEMOS.md](./ADDING_DEMOS.md).
