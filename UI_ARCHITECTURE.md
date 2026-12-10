# UI Architecture

## Responsive layout

The minimum supported viewport width is **810 CSS pixels**. Phone layouts and narrower widths are outside the supported design scope.

The application keeps three layout modes:

- **Full desktop: above 1440px.** The persistent sidebar remains visible beside the centered routed content. Existing sidebar dimensions, page maximum widths, typography, table density, and approved profile designs are preserved.
- **Compact desktop: above 1024px through 1440px.** Navigation and dynasty status move to the stacked mobile-header presentation, while routed content uses the available width subject to its existing page maximum. Compact filter menus replace inline filters at the 1440px transition.
- **Tablet: 810px through 1024px.** The compact shell remains in use. Existing table column/group adaptations and smaller header controls apply at 1024px and below. The minimum supported width is 810px.

At exactly 1440px, compact shell rules apply. Desktop drawer positioning begins above 1440px so the two shell modes do not overlap at the boundary.

## Shared table overflow

`.tableWrap` and `.statsTableWrap` are bounded by their parent and provide horizontal scrolling locally. This keeps wide columns available without creating document-level horizontal scrolling. Tables retain their existing column content and desktop density. Feature-specific table rules may define intentional column widths, group-row visibility, or compact layouts; shared wrapper overflow does not replace those rules.

## Compact filters

The shared `useCompactFilters` transition is `max-width: 1440px`. At that width and below, feature pages render the compact menu instead of inline filters, and its trigger is visible. Above 1440px, inline filter controls remain available. Filter consumers retain their own content/configuration, including solo filter menus.

## Profiles and dialogs

Profile headers should preserve their approved compositions, typography, logos, rating glyphs, and rating hierarchy. At constrained widths, use flexible grid tracks, wrapping, and bounded scrolling to prevent collisions and keep content reachable.

Dialogs retain their approved maximum widths and are bounded by the viewport. Long content scrolls inside the dialog content region; nested lists such as Dynasty Manager keep their own bounded scrolling where appropriate. Make responsive changes only to resolve demonstrated clipping, collisions, or inaccessible controls.

## Feature-specific exceptions

- Player and team stats use existing compact group-header and column adaptations at 1440px and 1024px as defined in shared table and feature styles.
- Team Stats retains its intentional team-column sizing and compact stat column behavior.
- Profile typography adaptations below 700px and 420px, and recruit profile adaptation below 480px, are outside the supported minimum-width range; they remain legacy rules and do not define supported tablet behavior.
- Awards, coaches, and game views retain their localized responsive rules where their feature structure requires them. Shared shell and table policies take precedence for overall layout and overflow.
