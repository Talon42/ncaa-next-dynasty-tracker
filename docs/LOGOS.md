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


## School colors

`src/services/teamBrandColors.json` is the shared palette for school banners,
profile headers, and other team accents. It covers all 136 FBS schools and the
other schools in the NCAA logo catalog. Each record stores an ordered primary,
secondary, and optional third hex color, plus the page used to verify it.

- The baseline is the [Team Color Codes NCAA directory](https://teamcolorcodes.com/ncaa-color-codes/).
  Use the published team palette, not image sampling. Where that site has no
  entry, use a school or athletics brand guide. If the order of co-primary colors
  is unclear, use the core school colors before alternate shades; field
  `authority` records a separate brand reference when used.
- Only record a third color if the source actually lists it. Never fabricate
  white or fill a slot with a duplicate.
- Match exact approved school/mascot names or explicit catalog aliases rather
  than guessing between similar schools. The old ESPN secondary snapshot is
  only a hero fallback for identities not covered by the verified catalog.
- If the secondary is white or repeats the primary, use a distinct non-white
  tertiary color before falling back to the primary. Otherwise the
  mascot and hero accents share the exact stored secondary color, without a
  white outline or a gray tint.
  The hero swaps their display roles when the accent is black or when the
  primary is light and the accent is dark. A black primary stays on the
  gradient. The stored colors, other team headers, and cards stay unchanged.
  Named banner-only overrides in `schoolHeroPalette.js` take precedence,
  including explicitly requested white accents. An accent-only override
  keeps the team’s primary gradient. No color data is fetched at runtime.
