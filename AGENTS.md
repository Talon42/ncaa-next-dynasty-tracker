# AGENTS.md

## Project

NCAA Next Dynasty Tracker is a React/Vite application using Dexie/IndexedDB, supporting web and Electron deployments. It imports NCAA Next dynasty saves and maintains historical teams, players, coaches, statistics, recruiting, and results.

## Development

- Make focused, maintainable changes that satisfy the request without unnecessary refactoring or complexity.
- Preserve existing functionality, UI, and styling unless changes are intentional.
- Reuse existing components, helpers, and established patterns. Centralize genuinely shared logic without premature abstraction.
- Keep functions focused, separate business logic from side effects, and document non-obvious behavior.
- Plan complex changes briefly; proceed directly with straightforward tasks. Avoid unnecessary confirmation, research, and repeated work.

## Architecture

Maintain existing source ownership:

- `src/app/` — application shell, routes, and navigation.
- `src/dynasty/` — dynasty lifecycle, refresh, and backup workflows.
- `src/features/` — feature-specific pages, queries, calculations, and presentation.
- `src/components/` — shared UI components.
- `src/domain/` — shared football rules, independent of React and storage.
- `src/database/` — Dexie schema, migrations, persistence, and snapshots.
- `src/import/` — save decoding, CSV conversion, and archive import.
- `src/services/` and `src/utils/` — shared services and utilities.
- `src/styles/` — styles loaded through `index.css`, preserving cascade order.

## Data Integrity

- Preserve historical records, dynasty isolation, season boundaries, and permanent player identities. Never assume PGIDs uniquely identify players across seasons.
- Maintain compatibility with existing databases and backups. Use non-destructive migrations when required.
- When tracking additional save fields or tables, update the importer, decoder layout, persistence model, and relevant consumers as applicable. Regenerate decoder layouts through the existing tooling.
- Establish source-backed evidence before changing data interpretation. Do not guess at ambiguous game database behavior.
- Never use live user data for destructive testing.
- Treat committed dynasty save fixtures as immutable reference data. Never modify, overwrite, or regenerate fixture hashes to accommodate failing tests.

## Verification and Workflow

- Verification is mandatory for code changes without requiring a user request. Follow [TESTING.md](./TESTING.md) for test selection, execution, performance, and reporting requirements.
- Extend relevant regression coverage for new behavior and bug fixes. Never weaken tests merely to obtain passing results.
- Verify in proportion to change scope and risk: use targeted checks during iteration, batch related fixes and gather independent failures where practical, then run comprehensive verification at completion. Do not substitute manual instructions for available automated checks.
- Reuse running development servers, browser instances, and compilation caches where practical. Avoid repeating commands blocked by known sandbox or permission restrictions, and keep repetitive tool output concise without hiding actionable errors.
- Apply lightweight verification to the experimental `ui-evaluation` environment. Do not weaken meaningful coverage or sacrifice correctness for speed.
- Avoid unnecessary repository exploration, redundant documentation updates, and unrelated refactoring.
- Preserve unrelated work and the current branch. Commit, push, merge, or create branches only when authorized.
- After every completed file-changing task, provide exact, copy/paste-ready git add and git commit commands together in a fenced Markdown code block. Stage only task-related files and use a concise, descriptive commit message. If already committed, report the commit instead.
- Conclude with a concise summary of changes, actual verification results, and unresolved limitations. Do not claim unperformed checks passed.
