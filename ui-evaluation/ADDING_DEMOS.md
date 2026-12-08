# Adding another UI evaluation demo

The playground uses a small multi-page Vite app: `index.html` hosts the selector, each preview is a separate document under `previews/<id>/`, and `registry.js` is the single list read by the shell. Keep the iframe boundary so framework resets, providers and themes stay isolated.

## Integrate a template, do not imitate it

1. Review the exact upstream revision and its free license and scope. Inspect its real dashboard, reusable shell, navigation, controls, table and theme configuration. Record the source URL, pinned commit, attribution, license and adaptations in `PROVENANCE.md`.
2. Reuse the template's actual component package or port only the relevant upstream components, tokens and layout files. Preserve their component API, typography, palette, spacing, interaction states and responsive behavior. Keep applicable upstream copyright/license notices under `licenses/`.
3. Make only small NCAA-specific adaptations for the Player Stats data and functionality. Do not hand-write CSS or bespoke components to reproduce a template's look, use a different template as a visual base, or import an entire application or unrelated pages. If the upstream is HTML/CSS rather than React, use its package stylesheet and established markup conventions.
4. Add `previews/<id>/index.html`, an entry point and only necessary NCAA-specific glue. Import framework providers, resets and theme tokens in that preview document only. Do not add production routes, CDN resources, live dynasty data, user IndexedDB access or raw save access.
5. Use `../../shared/use-passing-data.js` and `../../shared/display-stat.js` for the common 2026 fixture view, production Player Stats eligibility, sort/rank semantics, filters, qualifiers and display values. Every preview should show the same season, team/player identity, jersey, position, class, games played and production Passing columns. Mark visible but unsupported navigation/actions as preview-only and disabled.
6. Register `{ id, label, entry, themes, source }` in `registry.js`. List only themes the demo actually supports. Add any dependencies and lockfile changes only in `ui-evaluation/`.
7. Run `node ui-evaluation/smoke.mjs`. Inspect every supported theme and the Desktop (1920 × 1080), Compact Desktop (1366 × 768) and Tablet landscape (1024 × 768) screenshots at `reports/screenshots/`. Compare equivalent states, check keyboard access and contrast, verify local assets and ensure wide tables scroll horizontally at tablet width. Keep `smoke.mjs` paths repository-relative. The shell scales the exact-size iframe only when it cannot fit in the host window; never change a template's CSS viewport to achieve a visual fit.

## Run and update data

From the repository root: `npm ci`, `npm --prefix ui-evaluation ci`, then `npm run dev:ui`. To regenerate the tracked snapshot, run `npm --prefix ui-evaluation run snapshot` (or `node ui-evaluation/scripts/generate-snapshot.mjs`). It reads only the immutable `03_week6` regression fixture through the production decoder/importer in a disposable database. Do not change fixture bytes or hashes. Logo refresh is a separate optional step: `node ui-evaluation/scripts/download-logos.mjs`.

The root `.gitignore` keeps general `data/` directories private; it has an exception scoped only to `ui-evaluation/data/**` for this required fixture-derived snapshot.
