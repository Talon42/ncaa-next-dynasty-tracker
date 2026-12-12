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


## School hero secondary colors

The shared My School / full Team Page hero uses the football `alternateColor` from the [ESPN college football team directory snapshot](https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams?limit=1000), checked into `src/services/athleticSecondaryColors.json` so the app does not call ESPN at runtime. The lookup uses full school and mascot names, with explicit catalog aliases. Oregon uses the requested `#FEE123`; App State and ULM use [App State Gold](https://gocollege.appstate.edu/sites/default/files/brand_kit_gear_up_updated_2022.pdf#page=7) and [ULM Heritage Gold](https://www.ulm.edu/pharmacy/currents.html). A white secondary uses the app’s configured primary instead. Unknown/custom identities get a neutral accent. Dark accents use a light backing rather than replacing the team's color. The main team gradient, logo artwork, and team popup styles are unchanged.
