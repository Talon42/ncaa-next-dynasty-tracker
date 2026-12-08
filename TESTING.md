# UI Evaluation Checks

Keep verification brief and limited to affected demos. Confirm that each renders, has no obvious layout problems, and shows no obvious browser errors. A manual visual check is sufficient; automated checks are optional.

The optional smoke script accepts one demo ID to avoid loading unrelated templates:

```powershell
npm --prefix ui-evaluation run smoke -- carbon
```

Omit the ID to check all demos. Use the committed snapshot read-only; do not regenerate it unless explicitly requested. Do not run production builds, regression suites, data validation, or benchmarks for this disposable branch.
