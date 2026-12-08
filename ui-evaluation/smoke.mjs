import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { demos } from "./registry.js";
import { displayStat } from "./shared/display-stat.js";

const root = dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(await readFile(join(root, "data", "2026.json"), "utf8"));
const screenshots = join(root, "reports", "screenshots");
const reports = join(root, "reports");
await mkdir(screenshots, { recursive: true });
const server = await createServer({ configFile: join(root, "vite.config.js"), server: { host: "127.0.0.1", port: 5176, strictPort: true } });
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.DYNASTY_CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
const errors = [];
const externalRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
await page.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== origin) { externalRequests.push(url.href); await route.abort(); return; }
  await route.continue();
});
const frame = page.frameLocator("#preview");
const rowCount = () => frame.locator("tbody tr").count();
const firstRowText = () => frame.locator("tbody tr").first().innerText();
const search = frame.getByLabel("Search player");
const waitForPreview = async () => { await frame.locator("tbody tr").first().waitFor({ state: "visible" }); };
const metrics = { browser: "", viewport: { width: 1680, height: 1050 }, rowCount: 294,
  fixture: "03_week6 / 0e6cfe46211c1e7da017c8579c6a04f71d5a81013b671e7d352883e2363c6dd3",
  initialLoadMs: null, switches: [], screenshots: [], checks: [] };
const longPlayer = dataset.rows.find((row) => row.playerName.length >= 20);
const longTeam = dataset.rows.find((row) => row.teamName.length >= 20);
const zeroRow = dataset.rows.find((row) => row.passTd === 0);
assert.ok(longPlayer && longTeam, "fixture contains long player and team names");
assert.equal(displayStat(null), "—", "missing values receive an empty-value marker");
assert.equal(displayStat("0"), "0", "zero stat values are preserved");
assert.ok(zeroRow, "fixture contains zero passing stats");

try {
  metrics.browser = browser.version();
  const started = performance.now();
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await waitForPreview();
  metrics.initialLoadMs = Number((performance.now() - started).toFixed(1));
  assert.equal(await rowCount(), 294, "baseline row count");
  assert.match(await firstRowText(), /Noah Kim/);
  assert.match(await firstRowText(), /1885/);
  metrics.checks.push("Original baseline renders 294 passing rows and the Noah Kim source-backed sample.");

  for (const demo of demos) {
    const time = performance.now();
    if (demo.id !== "original") await page.getByLabel("Choose a design").selectOption(demo.id);
    await waitForPreview();
    const elapsedMs = Number((performance.now() - time).toFixed(1));
    metrics.switches.push({ to: demo.id, ms: elapsedMs });
    assert.equal(await rowCount(), 294, `${demo.id} dataset row count`);
    assert.match(await firstRowText(), /Noah Kim/, `${demo.id} first row identity`);
    assert.match(await firstRowText(), /1885/, `${demo.id} first row passing yards`);
    const yardsHeader = frame.getByRole("columnheader", { name: /YDS/ });
    await yardsHeader.click();
    assert.doesNotMatch(await firstRowText(), /Noah Kim/, `${demo.id} ascending yards sort changes the first player`);
    await yardsHeader.click();
    assert.match(await firstRowText(), /Noah Kim/, `${demo.id} descending yards sort restores the leader`);
    await search.fill(longPlayer.playerName);
    assert.equal(await rowCount(), 1, `${demo.id} search finds a long player name`);
    assert.match(await firstRowText(), new RegExp(longPlayer.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    await search.fill("");
    const teamControl = frame.getByRole("combobox", { name: "Team" });
    if (demo.id === "mantine") {
      await teamControl.click();
      await frame.getByRole("option", { name: longTeam.teamName, exact: true }).click();
    } else {
      await teamControl.selectOption({ label: longTeam.teamName });
    }
    assert.ok(await rowCount() > 0, `${demo.id} long-name team filter finds fixture rows`);
    if (demo.id !== "original") assert.match(await firstRowText(), new RegExp(longTeam.teamName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    else assert.ok(await frame.locator(`img[title="${longTeam.teamName}"]`).count() > 0, "original baseline exposes the long team name in the logo title");
    await frame.getByRole("button", { name: demo.id === "tailadmin" ? "Reset filters" : "Reset", exact: true }).click();
    assert.equal(await rowCount(), 294, `${demo.id} reset after long-name filters`);
    const statOffset = demo.id === "original" ? 6 : 5;
    const touchdownCell = frame.locator("tbody tr").filter({ hasText: zeroRow.playerName }).locator("td")
      .nth(statOffset + dataset.meta.columns.findIndex((column) => column.key === "passTd"));
    assert.equal(await touchdownCell.innerText(), "0", `${demo.id} keeps zero values visible`);

    const images = frame.locator("tbody img");
    assert.ok(await images.count() > 0, `${demo.id} includes local team logos`);
    assert.ok(await images.first().evaluate((image) => image.complete && image.naturalWidth > 0), `${demo.id} first team logo loaded`);

    await search.fill("Noah Kim");
    assert.equal(await rowCount(), 1, `${demo.id} search filter`);
    await search.fill("");
    await waitForPreview();

    const conference = frame.getByRole("combobox", { name: "Conference" });
    if (demo.id === "mantine") {
      await conference.click();
      await frame.getByRole("option", { name: "Big Ten", exact: true }).click();
    } else {
      await conference.selectOption({ label: "Big Ten" });
    }
    assert.ok(await rowCount() > 0 && await rowCount() < 294, `${demo.id} conference filter`);
    const reset = frame.getByRole("button", { name: "Reset", exact: true });
    if (demo.id === "tailadmin") await frame.getByRole("button", { name: "Reset filters" }).click();
    else await reset.click();
    assert.equal(await rowCount(), 294, `${demo.id} reset restores complete dataset`);

    if (demo.id !== "original") {
      await page.getByLabel("Choose theme").selectOption("light");
      await waitForPreview();
      assert.equal(await frame.locator("html").getAttribute("data-theme"), "light", `${demo.id} light theme applied`);
      await page.getByLabel("Choose theme").selectOption("dark");
      await waitForPreview();
      assert.equal(await frame.locator("html").getAttribute("data-theme"), "dark", `${demo.id} dark theme applied`);
    } else assert.ok(await page.getByLabel("Choose theme").isDisabled(), "the original baseline exposes its native dark-only theme");
    const toolbarColor = await page.locator(".eval-toolbar").evaluate((element) => getComputedStyle(element).backgroundColor);
    assert.equal(toolbarColor, "rgb(255, 255, 255)", `${demo.id} CSS remains isolated from toolbar`);
    await page.screenshot({ path: join(screenshots, `${demo.id}-dark.png`) });
    metrics.screenshots.push(join("ui-evaluation", "reports", "screenshots", `${demo.id}-dark.png`));

    if (demo.id === "tabler") {
      await page.getByLabel("Choose preview viewport").selectOption("narrow");
      const dimensions = await frame.locator("html").evaluate((element) => ({ width: innerWidth, scrollWidth: element.scrollWidth }));
      assert.ok(dimensions.scrollWidth <= dimensions.width + 1, `narrow viewport page overflow: ${JSON.stringify(dimensions)}`);
      await page.screenshot({ path: join(screenshots, "tabler-narrow-dark.png") });
      metrics.screenshots.push(join("ui-evaluation", "reports", "screenshots", "tabler-narrow-dark.png"));
      await page.getByLabel("Choose preview viewport").selectOption("desktop");
    }
    metrics.checks.push(`${demo.label}: rows, source sample, sort, search, conference/team filters, reset, local logo${demo.id === "original" ? " and native theme support" : ", light and dark themes"}.`);
  }

  await page.getByLabel("Choose a design").selectOption("shadcn-admin");
  await waitForPreview();
  await frame.getByLabel("Search player").fill("Noah Kim");
  assert.equal(await rowCount(), 1, "set shared filter before switch");
  const warmStart = performance.now();
  await page.getByLabel("Choose a design").selectOption("tailadmin");
  await waitForPreview();
  assert.equal(await rowCount(), 1, "search state is retained across design switches");
  metrics.switches.push({ to: "tailadmin (warm, filtered)", ms: Number((performance.now() - warmStart).toFixed(1)) });
  await frame.getByRole("button", { name: "Reset filters" }).click();
  assert.equal(await rowCount(), 294, "reset after switch");
  metrics.checks.push("Filters persist across iframe switches and reset in the destination demo.");

  const rawSaveResponse = await page.request.get(`${origin}/@fs/F:/Dynasty%20Tracker/tests/fixtures/saves/03_week6`);
  const rawSaveStatus = rawSaveResponse.status();
  assert.notEqual(rawSaveStatus, 200, "raw fixture bytes are not exposed by the evaluation dev server");
  assert.deepEqual(externalRequests, [], "previews do not request external runtime assets");
  assert.deepEqual(errors, [], "no browser errors");
  metrics.checks.push("Long player/team names render; empty values use a dash and zero stats remain visible.");
  metrics.checks.push("No external runtime requests, raw save access, or browser errors.");
  await writeFile(join(reports, "smoke.json"), `${JSON.stringify(metrics, null, 2)}\n`);
  console.log(JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
  await server.close();
}
