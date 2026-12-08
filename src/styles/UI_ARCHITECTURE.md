# UI architecture

This document describes the production UI. `src/styles/index.css` is its stylesheet entry point; preserve its import order because later feature and responsive selectors intentionally override shared rules.

## Ownership

- `src/styles/base.css` owns resets, global element defaults, the dark surface, and shared `--app-*` tokens. Tokens represent repeated design decisions (such as table typography and control height), not individual one-off values. Keep feature-only values with the feature.
- `src/styles/shell.css` owns the desktop and mobile application shell foundations. `src/app/` owns routes, navigation, global search, and shell interactions. Keep route destinations and layout class selection in the app layer.
- `src/styles/controls.css`, `tables.css`, `gameViews.css`, and `statsControls.css` own shared controls, table defaults, game presentation, and statistics controls respectively. Football-specific table renderers remain feature components; do not force them through a generic data table.
- Dialog styles are owned by their dialog components under `src/components/modals/`. Recruiting styles remain under `src/features/recruiting/` because they describe recruiting views.
- `feedbackAndResponsive.css` and `footballTables.css` still contain cross-feature responsive overrides, including some shell rules. Their late position in `index.css` is intentional for now. When moving a rule, compare the full affected cascade before and after; do not move selectors based only on their names.
- `profiles.css`, `scrollbars.css`, and `features/awards/awards.css` own profile, scrollbar, and award presentation.

## Shared components and interactions

Put a component in `src/components/` when multiple features share the same presentation or interaction contract. Keep data loading, football rules, calculations, URL state, and feature-specific filter controls in `src/features/` and `src/domain/`. A shared wrapper should remove repeated behavior or markup; avoid pass-through wrappers and speculative configuration APIs.

`CompactFilterMenu` owns only the repeated compact breakpoint, outside-click and Escape dismissal behavior, and common popover frame. The three pages continue to own their filter controls and filtering logic. Preserve its 1440 px breakpoint and existing filter classes unless a separately reviewed UI change intentionally changes them.

Use existing shared primitives where their behavior matches the feature. Keep specialized empty states, award showcases, player/team identity renderers, and football tables specialized where their data contracts differ.

## Responsive layout and cascade

The responsive shell currently has legacy overrides in more than one stylesheet. Treat the current cascade as part of the visual contract: update `index.css` deliberately and verify desktop, tablet, and mobile widths after moving responsive rules. Do not change sidebar width or breakpoints as part of an organizational edit.

An audit found a filter visibility mismatch between 1025 px and 1440 px: the feature switches to compact filter markup at 1440 px, but `feedbackAndResponsive.css` only reveals `.filterMenuBtn` at 1024 px. At those intermediate widths the regular filters are hidden while the menu button is also hidden. This predates the consolidation and is left unchanged to preserve the current UI in this phase; regression coverage exercises the menu at 1024 px.

## Reference patterns reviewed

These source implementations informed the production choices; no template packages or styles were copied:

- [Carbon DataTable composition](https://github.com/carbon-design-system/carbon/blob/main/packages/react/src/components/DataTable/DataTable.mdx) shows that table composition can remain flexible while sharing table primitives. Production keeps its football-specific table components instead of adopting Carbon's row/header data model.
- [PatternFly Table examples](https://github.com/patternfly/patternfly-react/blob/main/packages/react-table/src/components/Table/examples/Table.md) describe explicit nested table parts and responsive data labels. This supports composable ownership, but NCAA dense statistical rows retain their existing layout and behavior.
- [Mantine AppShell source](https://github.com/mantinedev/mantine/blob/master/packages/%40mantine/core/src/components/AppShell/AppShell.tsx) separates shell composition from application content. The existing `AppLayout` already has that responsibility, so no shell dependency or provider was added.
- The pinned [evaluation provenance](../../ui-evaluation/PROVENANCE.md) records reviewed source revisions and adaptations for the other evaluated templates. That branch is a research reference only; its components, styling, dependencies, and fixtures do not belong in production.

The adopted principles are clear ownership, explicit composition, and shared behavior only where the production contract is already common. Framework-specific token catalogs, utility systems, providers, universal tables, and template dependencies were rejected because they would add infrastructure without improving this application's existing architecture.
