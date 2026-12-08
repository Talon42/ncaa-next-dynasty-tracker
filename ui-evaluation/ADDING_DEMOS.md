# Adding another UI evaluation demo

The playground is a small MPA: the parent shell is `index.html`, each preview is a separate document under `previews/<id>/`, and `registry.js` is the single list read by the selector. This keeps resets and providers isolated while one Vite server serves all entries.

1. Review the template’s upstream source, demo, license, current version and actual free scope. Record the source URL, pinned commit, attribution and any dependency limitations in `PROVENANCE.md`.
2. Add `previews/<id>/index.html`, `main.jsx` and a template-owned stylesheet. Use a native shell, typography, palette, sidebar and controls. Import its provider/reset only in this document. Do not use a production route, CDN, production database, or user IndexedDB.
3. Read the shared dataset with `import dataset from "../../data/2026.json"` or use `usePassingData()` from `shared/use-passing-data.js` for season, conference/team filters, search, sort and reset. Keep filtering and formatting source-neutral; implement the table markup and application shell for the new template itself.
4. Register `{ id, label, entry: "/previews/<id>/index.html", themes, source }` in `registry.js`. Only list themes actually supported by the preview. Parent selection and filter persistence are handled by `shell.js`.
5. If new npm packages are required, add and lock them only in `ui-evaluation/package.json` / `package-lock.json`. Keep one Vite server and the existing React 19 evaluation runtime unless a demonstrated conflict requires another isolated boundary.
6. Run `node ui-evaluation/smoke.mjs`, inspect the new and neighboring previews, and review the new screenshot in `ui-evaluation/reports/screenshots/`. The smoke uses the same fixture snapshot and exercises sorting, filtering, reset, theme, switching, local assets and narrow width.

Root launch: `npm run dev:ui` (after `npm ci` and `npm --prefix ui-evaluation ci`). Snapshot regeneration: `node ui-evaluation/scripts/generate-snapshot.mjs` then `node ui-evaluation/scripts/download-logos.mjs`. The regression fixture is immutable; do not edit it or change its manifest hash.
