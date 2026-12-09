# UI architecture

`src/styles/index.css` is the single production stylesheet entry point. Its import sequence is the cascade contract: foundations first, shared layout and primitives next, followed by feature owners and the remaining cross-feature adaptations. Keep moved rules in the narrowest stylesheet that owns their rendered behavior. Automated UI verification is functional only; application owners review visual appearance. Screenshot capture, visual comparisons, pixel testing, screenshot matrices, and aesthetic evaluation are not routine requirements.

## Style ownership

- `base.css` owns resets, global element defaults, theme colors, page widths, type scale, and shared design tokens. `pageHeader.css` owns the shared two-level page header used by standard routed pages. Add a token when multiple components share a design decision; keep one-off measurements with their component.
- `shell.css` owns the base frame, desktop sidebar, header, routed-card variants, and base cards. `shellResponsive.css` is the authoritative owner for the 1440 px and 1024 px shell breakpoints and shared shell surfaces. Routes and route-specific card selection remain in `src/app/`; `navigation.css` owns breadcrumbs.
- `controls.css` owns shared button, file-button, input, select, and toggle presentation. `tables.css` owns common table and table-wrapper presentation. `statsControls.css` owns the shared statistics sub-tab treatment used by player stats, player profiles, and awards, plus filter primitives and the filter-menu presentation. Recruiting transfer tabs retain their feature button variant. `tableIdentity.css` owns reusable team and player identity treatments; `responsiveTables.css` owns cross-feature statistical-table adaptations.
- `gameViews.css` owns schedule, matchup, and postseason presentation. Feature-only team-statistics and conference-card rules live in `features/teams/teams.css`; coach profile and coach table rules live in `features/coaches/coaches.css`; recruiting remains under `features/recruiting/`; award presentation remains under `features/awards/awards.css`.
- Dialog structure is split by responsibility: `portalModal.css` owns the shared overlay and modal header, `profileDialog.css` owns the profile dialog frame and scrolling, and `modalSurfaces.css` gives the shared modal surfaces their common theme. `profiles.css` owns shared profile presentation. `feedback.css` contains loading feedback only. `scrollbars.css` owns scrollbar presentation.

The former broad `feedbackAndResponsive.css` and `footballTables.css` have been removed. Their shell, table, identity, team, coach, game-view, navigation, dialog-surface, and loading rules now live with those owners. The order in `index.css` remains explicit; avoid recreating broad catch-all stylesheets.

## Shared spacing and density

`base.css` defines the shared spacing scale as `--space-4`, `--space-8`, `--space-12`, `--space-16`, `--space-24`, and `--space-32` (pixel values matching their suffixes). Use these for shared component gaps and padding; keep exceptional measurements local. The shared control height is 36 px, and the shell's related-component gap uses 16 px.

For standard tables, target approximately 40 px body rows with 10 px vertical cell padding. Stacked player identity rows target approximately 48 px with `--space-8` vertical padding around the identity content. Profile-modal tables may retain compact vertical padding when that keeps player ratings, awards, and career statistics visible together. Sidebar navigation rows remain approximately 32 px; keep 8 px between an icon and its label, 12 px between filter controls, and 16 px between a toolbar and its table. Keep section spacing near 24 px and major section spacing near 32 px. Table rows should reach these dimensions through cell padding and natural content sizing, never fixed heights that can crop logos, text, or specialized content. Matchup cards, postseason brackets, profiles, and recruiting presentations retain their feature-specific spacing where it serves those layouts.

## Components and interactions

Place a component in `src/components/` when multiple features share its presentation or interaction contract. Keep feature queries, calculations, URL state, and domain rules with their feature or `src/domain/`. Preserve specialized football tables and identity renderers when their data contracts differ; sharing a CSS treatment does not require a generic renderer.

Standard routed pages use `PageHeader` with one of the sidebar categories (`Schedule`, `Statistics`, or `Personnel`), an optional selected season or class context, and a concise title. The contextual label is uppercase and muted; the title uses the shared header typography tokens. Keep 4 px between the label and title and 16 px between the header and following content. Do not repeat the season in the title. Team, conference, profile, award-logo, and postseason headers keep their specialized composition when their logos or other context call for it.

`CompactFilterMenu` owns the common compact breakpoint, outside-click and Escape dismissal, and popover frame. Player Stats, Team Rosters, and Player Awards retain their own filter controls and filter behavior. Its markup breakpoint remains 1440 px to preserve the existing UI contract.

Player and coach profiles use `BrandedProfileHeader` and the shared `.brandedProfile*` rules in `profiles.css` for their team-colored gradient, foreground logo, watermark, accent stripe, identity typography, responsive layout, and vertically centered, right-aligned status rail. Individual status content centers within that rail. Supply feature-specific identity content and right-side status through composition; resolve the primary team color through the component's existing team-color service lookup. `ProfileMetric` and `.profileMetric*` own the coach profile's shared label/value treatment; `ProfileTrophyBadge` owns shared award surfaces and optional season labels. Both profile Trophy Rooms use `.profileTrophyRoom`, `.profileTrophyBadges`, and related shared presentation classes, while player award ordering and coach postseason stacking/navigation remain feature-owned. Coach-specific profile cards and data logic remain in the coach feature. Shared modal surfaces use one common gradient rule, while each dialog component retains its own layout and lifecycle. Avoid pass-through wrappers and speculative configuration APIs.

## Responsive behavior and known defect

The application shell switches from the desktop sidebar to the mobile header and single-column content at 1440 px. The smaller 1024 px rules adjust header spacing and page/table sizing. Keep the effective values and breakpoints stable during organizational work. Functional browser checks should cover only interactions relevant to the code change; visual review belongs to the application owner.

Known pre-existing defect: between 1025 px and 1440 px, the three compact-filter pages render compact filter markup, but `.filterMenuBtn` is only revealed at 1024 px and below. At intermediate widths the regular controls are hidden and the compact menu trigger is also hidden. This phase preserves that behavior rather than making an unreviewed product change; browser interaction coverage exercises the menu at 1024 px.

## Research and adopted guidance

These source patterns informed ownership and composition; production code does not copy their components, dependencies, or styling systems:

- [Carbon DataTable composition](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.mdx) keeps flexible table composition alongside shared primitives. The tracker retains its football-specific tables and data contracts.
- [PatternFly Table examples](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/examples/Table.md) show explicit nested table parts and responsive data labels. Dense statistical rows retain their current layout and behavior.
- [Mantine AppShell source](https://github.com/mantinedev/mantine/blob/master/packages/%40mantine/core/src/components/AppShell/AppShell.tsx) separates shell composition from page content. Existing `AppLayout` already has that responsibility, so no provider or shell dependency was added.
- The pinned [evaluation provenance](https://github.com/Talon42/ncaa-next-dynasty-tracker/blob/3ff0abd09da5d88dc5d8a5fccc3791f9eb045ac1/ui-evaluation/PROVENANCE.md) records reviewed revisions and adaptations for the other evaluated templates. That branch remains a research reference; its components, styling, dependencies, and fixtures do not belong in production.

The resulting architecture uses explicit ownership, existing shell composition, common styling only where the visual contract is shared, and feature-specific renderers where data or behavior differs. Framework token catalogs, utility systems, providers, universal tables, and template dependencies would add infrastructure without reducing this application's complexity.
