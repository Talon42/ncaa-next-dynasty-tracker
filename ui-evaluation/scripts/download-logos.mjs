import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const snapshotPath = join(dir, "..", "data", "2026.json");
const snapshot = JSON.parse(await readFile(snapshotPath, "utf8"));
const response = await fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams?limit=1000");
if (!response.ok) throw new Error(`ESPN team directory failed: ${response.status}`);
const directory = (await response.json()).sports[0].leagues[0].teams.map(({ team }) => team);
const byName = new Map(directory.map((team) => [team.displayName.toLowerCase(), team]));
const normalize = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const byNormalizedName = new Map(directory.map((team) => [normalize(team.displayName), team]));
const aliases = new Map([
  ["UCF Golden Knights", "UCF Knights"], ["USF Bulls", "South Florida Bulls"],
  ["UMass Minutemen", "Massachusetts Minutemen"], ["Florida Intl Golden Panthers", "Florida International Panthers"],
  ["Hawai'i Warriors", "Hawaii Rainbow Warriors"], ["Appalachian State Mountaineers", "App State Mountaineers"],
  ["Delaware Fightin' Blue Hens", "Delaware Blue Hens"],
]);
const teams = [...new Map(snapshot.rows.map((row) => [row.tgid, row])).values()];
const missing = [];
const assets = join(dir, "..", "assets", "team-logos");
await mkdir(assets, { recursive: true });
let index = 0;
const workers = Array.from({ length: 8 }, async () => {
  while (index < teams.length) {
    const row = teams[index++];
    const team = byName.get(row.teamName.toLowerCase()) || byNormalizedName.get(normalize(aliases.get(row.teamName) || row.teamName));
    const source = team?.logos?.find((logo) => logo.rel?.includes("default"))?.href || team?.logos?.[0]?.href;
    if (!source) { missing.push(row.teamName); for (const candidate of snapshot.rows) if (candidate.tgid === row.tgid) candidate.logo = ""; continue; }
    const image = await fetch(source);
    if (!image.ok || !image.headers.get("content-type")?.startsWith("image/")) {
      missing.push(`${row.teamName} (${image.status})`);
      for (const candidate of snapshot.rows) if (candidate.tgid === row.tgid) candidate.logo = "";
      continue;
    }
    const filename = `${row.tgid}.png`;
    await writeFile(join(assets, filename), Buffer.from(await image.arrayBuffer()));
    for (const candidate of snapshot.rows) if (candidate.tgid === row.tgid) {
      candidate.logo = `/assets/team-logos/${filename}`;
      delete candidate.logoUrl;
    }
  }
});
await Promise.all(workers);
snapshot.meta.logoSource = "ESPN College Football team directory and ESPN CDN; files copied locally by ui-evaluation/scripts/download-logos.mjs";
snapshot.meta.logoCount = new Set(snapshot.rows.filter((row) => row.logo).map((row) => row.tgid)).size;
snapshot.meta.logoMissingTeams = [...new Set(missing)].sort();
await writeFile(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Downloaded ${snapshot.meta.logoCount} of ${teams.length} team marks locally${missing.length ? `; unmatched: ${[...new Set(missing)].join(", ")}` : ""}`);
