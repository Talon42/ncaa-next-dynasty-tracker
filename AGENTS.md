# AGENTS.md

## Project

NCAA Next Dynasty Tracker is a React/Vite application using Dexie/IndexedDB, supporting web and Electron deployments. It imports NCAA Next dynasty saves and maintains historical teams, players, coaches, statistics, recruiting, and results.

## Development

- Make focused, maintainable changes that satisfy the request without unnecessary refactoring or complexity.
- Preserve existing functionality, UI, and styling unless changes are intentional.
- Reuse existing components, helpers, and established patterns. Centralize genuinely shared logic without premature abstraction.
- Keep functions focused, separate business logic from side effects, and document non-obvious behavior.
- Plan complex changes briefly and proceed directly with straightforward tasks. Keep implementation within the request and leave unrelated findings out of scope.
- Use authoritative local evidence when available. Locate the relevant symbols, then read their definitions, call sites, and surrounding line ranges as needed. Reuse findings from earlier reads and keep command output focused on the question or failure.
- Review each changed diff or test report once per relevant revision. After Windows process startup errors, diagnose the error and change the invocation or runner if possible. Retry an identical command at most once when there is evidence the failure was transient.

### Implementation Efficiency

- Account for realistic data volumes when designing database operations, reconciliation routines, and bulk processing. Avoid repeated database queries inside loops, redundant full-table scans, and unnecessary recalculation.
- When implementation introduces computationally expensive behavior, use a representative, narrowly scoped check to establish correctness and reasonable performance before broader integration verification.
- Prefer simple, bounded solutions over speculative abstractions or optimizations. Scale implementation and investigation effort to the task's complexity and risk.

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

- Follow [TESTING.md](./TESTING.md) for required verification, coverage, and test troubleshooting.
- Preserve unrelated work and the current branch. Commit, push, merge, or create branches only when authorized.
- Consolidate final Git checks into one pass over branch and worktree status, the changed file summary, and whitespace errors.
- After every completed file-changing task, provide exact, copy/paste-ready git add and git commit commands together in a fenced Markdown code block. Stage only task-related files and use a concise, descriptive commit message. If already committed, report the commit instead.
- Once the requested changes and appropriate verification are complete, stop and report the changes, actual results, and unresolved limitations.
