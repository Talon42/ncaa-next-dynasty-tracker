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

The bundled NCAA light-background team catalog has local PNG variants for logos with enclosed transparency. The app fills those interiors with white and keeps the exterior transparent. Logo overrides still use their configured images.

After updating the NCAA team logo CSV, regenerate the variants with `python scripts/generate_team_logo_interiors.py` in a Python environment with Pillow and PyMuPDF installed.
