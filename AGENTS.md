# AI Rules for This Repository
This is the active application under development.

## Rules
- You may modify files in this repo.
- Show a plan and a brief diff summary before applying large changes (avoid long inline code/diff snippets unless requested).

## General
- Avoid unnecessary or risky refactors
- Preserve existing behavior unless a change is explicitly intended
- Full-file rewrites are allowed when they simplify or improve consistency
- If behavior changes, explain what changed and why

## Code Changes
- Briefly explain or summarize code changes with reasoning before asking to apply changes.
- Prefer brief verbal summaries over long proposed diff/code snippets in chat (provide full diffs only if asked).
- Standardize existing patterns instead of introducing parallel ones
- For tasks, briefly outline the planned approach before making code changes

## Shared helpers
- Prefer centralized helpers when the same logic appears in 2+ places (parsing URL params, persistence, formatting, validation, etc.).
- Before adding new per-page logic, search for an existing helper in `src/` and reuse it if it fits.
- If you create a helper, keep it:
  - Small and focused (single responsibility)
  - Pure where possible (separate read/write side effects from selection logic)
  - Named and placed consistently (e.g., `src/utils/seasonFilter.js` for season filter behavior)
- When updating behavior, refactor existing callers to use the helper (don’t leave mixed patterns).
- Avoid helpers that hide important side effects; document any storage/URL mutations in the helper’s header comment.

## Source ownership
- Keep route composition, the shell, and global navigation in `src/app/`. Keep dynasty lifecycle, folder refresh, and backup dialogs in `src/dynasty/`.
- Keep each page and its query and presentation modules in `src/features/<feature>/`. Use `src/components/` for shared UI and `src/domain/` for football rules shared with the importer or schema. Preserve the explicit recruiting-to-player profile composition.
- Keep the Dexie singleton, migrations, backups, and snapshot rebuilds in `src/database/`. Keep decoding and archive import in `src/import/`. The database schema can import pure domain rules. Domain rules must stay independent of React and storage.
- Keep shared lookups in `src/services/` and navigation or preference utilities in `src/utils/`. Load CSS through `src/styles/index.css` and preserve its cascade order.

## UI & Styling
- Preserve existing UI, layout, and CSS unless explicitly asked
- Do not introduce visual changes as side effects of refactors

## Workflow & Git
- When adding a tracked field/table, update both CSV import (`src/import/csvImport.js`) and dynasty import (layout generation + regenerate `src/import/decoder/layouts/ncaa_next_required_layout.json`).
- After completing a task, ALWAYS provide Git instructions in chat:
  - Exact `git add`, and `git commit` commands
  - A clear, descriptive commit message

## Verification
- Clearly state how to verify the change is correct (what pages/actions to check)
- List all files changed and the reason for each
- Use targeted automated regression tests where they protect consequential real-world behavior, especially save decoding, dynasty progression, archive integrity, player identity, recruiting calculations, database migrations and backup/restore. Prefer a small set of deterministic tests for representative workflows and known failure cases. Avoid trivial component or helper tests, exhaustive permutations, snapshot churn, coverage quotas and unnecessary test dependencies. Use manual verification for UI appearance and routine interactions. Run affected tests before and after high-risk changes, report actual results and document any missing fixtures or unverified cases. Never use live user data for destructive tests.
