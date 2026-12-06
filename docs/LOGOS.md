# Logo Sources

All logo CSVs are registered in `public/logos/index.json`. Add new logo files there to make them available across the app.

Format:

```json
{
  "sources": [
    { "type": "team", "path": "logos/ncaa_team_logos.csv" },
    { "type": "conference", "path": "logos/conference_logos.csv" }
  ]
}
```

Notes:
- `path` can be a public relative path (recommended) or a full URL.
- `type` must be `team` or `conference`.

## NCAA team logos on dark backgrounds

The app displays a bundled PNG with a white interior and transparent exterior for the NCAA BYU catalog URL. All other team logos display from their configured URLs.

For future transparency fixes, edit and review each logo individually, then register its bundled asset against the exact catalog URL in `src/logoService.js`.
