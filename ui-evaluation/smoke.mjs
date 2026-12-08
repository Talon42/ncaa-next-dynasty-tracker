import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { demos } from "./registry.js";
import { displayStat } from "./shared/display-stat.js";

const root = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = dirname(root);
const dataset = JSON.parse(await readFile(join(root, "data", "2026.json"), "utf8"));
const screenshots = join(root, "reports", "screenshots");
const reports = join(root, "reports");
await mkdir(screenshots, { recursive: true });

const server = await createServer({ configFile: join(root, "vite.config.js"), server: { host: "127.0.0.1", port: 5176, strictPort: true } });
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.DYNASTY_CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
const compatibilityWarnings = [];
const externalRequests = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  if (message.text().includes("Accessing element.ref was removed in React 19")) compatibilityWarnings.push(message.text());
  else errors.push(message.text());
});
await page.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== origin) { externalRequests.push(url.href); await route.abort(); return; }
  await route.continue();
});

const frame = page.frameLocator("#preview");
const dataRowSelector = 'tbody tr:not([aria-hidden="true"])';
const rowCount = () => frame.locator(dataRowSelector).count();
const firstRowText = () => frame.locator(dataRowSelector).first().innerText();
const search = frame.getByLabel("Search player");
const waitForPreview = async () => { await frame.locator(dataRowSelector).first().waitFor({ state: "visible" }); };
const setSelect = async (label, value, optionName) => {
  const select = frame.getByRole("combobox", { name: label, exact: true });
  const tagName = await select.evaluate((element) => element.tagName);
  if (tagName === "SELECT") await select.selectOption(value);
  else if (tagName === "INPUT") {
    const antSelect = select.locator("xpath=ancestor::*[contains(@class, 'ant-select')][1]");
    if (await antSelect.count()) {
      await antSelect.evaluate((element) => element.querySelector(".ant-select-selector")?.click());
      await select.fill(optionName ?? value);
      await select.press("ArrowDown");
      await select.press("Enter");
    } else {
      await select.click();
      const option = frame.getByRole("option", { name: optionName ?? value, exact: true });
      await option.click();
    }
  }
  else if (tagName === "INPUT") {
    await select.click();
    const option = frame.getByRole("option", { name: optionName ?? value, exact: true });
    await option.click();
  }
  else {
    await select.click();
    const option = frame.getByRole("option", { name: optionName ?? value, exact: true });
    await option.evaluate((element) => element.scrollIntoView({ block: "nearest" }));
    await option.focus();
    await page.keyboard.press("Enter");
  }
};
const selectDemo = async (id) => {
  const start = performance.now();
  await page.getByLabel("Choose a design").selectOption(id);
  try { await waitForPreview(); }
  catch (error) {
    const frameState = await page.locator("#preview").evaluate((element) => ({ src: element.src, status: element.contentDocument?.readyState, text: element.contentDocument?.body?.innerText?.slice(0, 1200) }));
    console.error(JSON.stringify({ frameState, errors }, null, 2));
    throw error;
  }
  return Number((performance.now() - start).toFixed(1));
};
const sortButton = (key) => frame.locator(`button[data-sort-key="${key}"], th[data-sort-key="${key}"] button, th[data-sort-key="${key}"]:not(:has(button))`).first();
const awaitRows = async (count) => { await page.waitForFunction((expected) => document.querySelector("#preview")?.contentDocument?.querySelectorAll('tbody tr:not([aria-hidden="true"])').length === expected, count); };

const longPlayer = dataset.rows.find((row) => row.playerName.length >= 20);
const longTeam = dataset.rows.find((row) => row.teamName.length >= 20);
const zeroRow = dataset.rows.find((row) => row.passTd === 0);
const yardsLeader = [...dataset.rows].sort((a,b) => b.passYds - a.passYds || a.playerSortName.localeCompare(b.playerSortName))[0];
const nameLeader = [...dataset.rows].sort((a,b) => a.playerSortName.localeCompare(b.playerSortName))[0];
const nameTrailer = [...dataset.rows].sort((a,b) => b.playerSortName.localeCompare(a.playerSortName))[0];
const qualifierCount = dataset.rows.filter((row) => row.teamGames > 0 && row.passAtt / row.teamGames >= 14).length;
const conference = dataset.rows.find((row) => row.conference !== "Unknown")?.conference;
const position = dataset.rows.find((row) => row.position)?.position;
const positionGroup = (value) => ({ LE: "Edge", RE: "Edge", LOLB: "LB", MLB: "LB", ROLB: "LB", LT: "OT", RT: "OT", LG: "OG", RG: "OG" })[value] || value;
const selectedPosition = positionGroup(position);
const positionCount = dataset.rows.filter((row) => positionGroup(row.position) === selectedPosition).length;
assert.ok(longPlayer && longTeam && zeroRow && yardsLeader && nameLeader && conference && position, "fixture covers the representative UI checks");
assert.equal(displayStat(null), "", "production formatter leaves unavailable stat values empty");
assert.equal(displayStat("0"), "0", "production formatter preserves zero stat values");
assert.equal(displayStat("174.9"), "174.9", "production one-decimal display value is retained");

const metrics = {
  browser: "",
  viewportPresets: { desktop: [1920, 1080], compact: [1366, 768], tablet: [1024, 768] },
  rowCount: dataset.meta.rowCount,
  fixture: `${dataset.meta.fixture} / ${dataset.meta.sha256}`,
  initialLoadMs: null,
  switches: [],
  responsive: [],
  screenshots: [],
  screenshotState: { season: "2026", conference: "All", team: "All", position: "All", search: "", qualifier: false, sort: "passYds", direction: "desc" },
  checks: [],
  compatibilityWarnings,
};

function capture(name) {
  const path = join(screenshots, name);
  return page.locator("#preview").screenshot({ path }).then(() => metrics.screenshots.push(join("ui-evaluation", "reports", "screenshots", name)));
}

async function checkControlContrast(demoId) {
  const input = frame.getByLabel("Search player");
  const result = await input.evaluate((element) => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const color = (value) => {
      const oklab = value.match(/^oklab\(\s*([\d.]+)%?\s+([\d.-]+)\s+([\d.-]+)(?:\s*\/\s*([\d.]+))?\s*\)$/);
      if (oklab) {
        const L = Number(oklab[1]);
        const a = Number(oklab[2]), b = Number(oklab[3]), alpha = oklab[4] === undefined ? 1 : Number(oklab[4]);
        const l0 = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
        const m0 = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
        const s0 = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
        const encode = (linear) => Math.max(0, Math.min(255, 255 * (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055)));
        return { r: encode(4.0767416621*l0 - 3.3077115913*m0 + 0.2309699292*s0), g: encode(-1.2684380046*l0 + 2.6097574011*m0 - 0.3413193965*s0), b: encode(-0.0041960863*l0 - 0.7034186147*m0 + 1.7076147010*s0), a: alpha };
      }
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: alpha / 255 };
    };
    const toLinear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    let background = null;
    for (let current = element; current; current = current.parentElement) {
      const candidate = color(getComputedStyle(current).backgroundColor);
      if (candidate && candidate.a > 0.95) { background = candidate; break; }
    }
    const foreground = color(getComputedStyle(element).color);
    if (!foreground || !background) return { foreground: getComputedStyle(element).color, background: background && `rgb(${background.r}, ${background.g}, ${background.b})`, ratio: 0 };
    const lum = (c) => 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
    const l1 = lum(foreground), l2 = lum(background);
    return { foreground: getComputedStyle(element).color, background: `rgb(${background.r}, ${background.g}, ${background.b})`, ratio: (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05) };
  });
  assert.ok(result.ratio >= 4.5, `${demoId} readable search text contrast: ${JSON.stringify(result)}`);
  return result;
}

try {
  metrics.browser = browser.version();
  const started = performance.now();
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  try { await waitForPreview(); }
  catch (error) {
    const frameState = await page.locator("#preview").evaluate((element) => ({ src: element.src, status: element.contentDocument?.readyState, text: element.contentDocument?.body?.innerText?.slice(0, 1200) }));
    console.error(JSON.stringify({ frameState, errors }, null, 2));
    throw error;
  }
  metrics.initialLoadMs = Number((performance.now() - started).toFixed(1));
  assert.equal(await rowCount(), dataset.meta.rowCount, "baseline row count follows the generated fixture");
  assert.match(await firstRowText(), new RegExp(nameLeader.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), "production default alphabetical Player Stats order");
  const expectedTeams = new Set(dataset.rows.map((row) => row.tgid));
  const logoPaths = [...new Set(dataset.rows.map((row) => row.logoUrl).filter(Boolean))];
  const logoStatuses = await Promise.all(logoPaths.map(async (path) => (await page.request.get(new URL(path, origin).href)).status()));
  assert.equal(logoPaths.length, expectedTeams.size, "snapshot contains a local logo for every represented team");
  assert.ok(logoStatuses.every((status) => status === 200), `all ${logoPaths.length} referenced local team logos load`);
  let comparableTable = null;

  for (const demo of demos) {
    const switchMs = demo.id === "original" ? metrics.initialLoadMs : await selectDemo(demo.id);
    await page.getByLabel("Choose preview viewport").selectOption("desktop");
    await page.setViewportSize({ width: 1920, height: 1080 });
    metrics.switches.push({ to: demo.id, ms: switchMs });
    assert.equal(await rowCount(), dataset.meta.rowCount, `${demo.id} renders the same eligible row count`);
    const headers = await frame.locator("thead tr:last-child th").count();
    assert.equal(headers, 6 + dataset.meta.columns.length, `${demo.id} uses the common player metadata and stat columns`);
    assert.equal(await frame.locator(dataRowSelector).first().locator("td").count(), headers, `${demo.id} table cells align to the shared headers`);
    assert.ok(await frame.getByLabel("Season").count(), `${demo.id} exposes season control`);
    assert.ok(await frame.getByLabel("Conference").count(), `${demo.id} exposes conference control`);
    assert.ok(await frame.getByLabel("Team").count(), `${demo.id} exposes team control`);
    assert.ok(await frame.getByLabel("Position").count(), `${demo.id} exposes production position grouping`);
    assert.ok(await frame.getByLabel("Qualified leaders only").count(), `${demo.id} exposes the production passing qualifier`);

    await search.fill(longPlayer.playerName);
    await awaitRows(1);
    assert.match(await firstRowText(), new RegExp(longPlayer.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${demo.id} resolves long player names`);
    await search.fill("");
    await setSelect("Team", longTeam.tgid, longTeam.teamName);
    const teamCount = dataset.rows.filter((row) => row.tgid === longTeam.tgid).length;
    await awaitRows(teamCount);
    assert.equal(await rowCount(), teamCount, `${demo.id} team filter returns the exact matching rows`);
    if (demo.id === "original") assert.equal(await frame.locator(dataRowSelector).first().locator("img.teamLogo").evaluate((image) => image.closest("a")?.title), longTeam.teamName, "original production logo title retains the full team identity");
    else assert.match(await firstRowText(), new RegExp(longTeam.teamName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${demo.id} displays long team identity`);
    await frame.getByRole("button", { name: "Reset", exact: true }).click();
    assert.equal(await rowCount(), dataset.meta.rowCount, `${demo.id} reset restores the same row set`);

    await setSelect("Conference", conference, conference);
    const conferenceCount = dataset.rows.filter((row) => row.conference === conference).length;
    await awaitRows(conferenceCount);
    assert.equal(await rowCount(), conferenceCount, `${demo.id} conference filter matches source data`);
    await frame.getByRole("button", { name: "Reset", exact: true }).click();
    await setSelect("Position", selectedPosition, selectedPosition);
    await awaitRows(positionCount);
    assert.equal(await rowCount(), positionCount, `${demo.id} position group filter matches source data`);
    await frame.getByRole("button", { name: "Reset", exact: true }).click();

    const qualifier = frame.getByLabel("Qualified leaders only");
    if (demo.id === "carbon") await frame.locator('label[for="carbon-qualified"]').click();
    else await qualifier.check();
    assert.equal(await qualifier.isChecked(), true, `${demo.id} qualifier control turns on`);
    await awaitRows(qualifierCount);
    assert.equal(await rowCount(), qualifierCount, `${demo.id} applies production's 14 attempts per team-game passing qualifier`);
    if (demo.id === "carbon") await frame.locator('label[for="carbon-qualified"]').click();
    else await qualifier.uncheck();
    assert.equal(await qualifier.isChecked(), false, `${demo.id} qualifier control turns off`);
    await awaitRows(dataset.meta.rowCount);

    const touchdownCell = frame.locator(dataRowSelector).filter({ hasText: zeroRow.playerName }).locator("td").nth(6 + dataset.meta.columns.findIndex((column) => column.key === "passTd"));
    assert.equal(await touchdownCell.innerText(), "0", `${demo.id} preserves an explicit production zero value`);

    if (demo.id === "original") {
      await frame.getByRole("button", { name: "Reset", exact: true }).click();
      await sortButton("playerName").focus();
      await page.keyboard.press("Enter");
      assert.match(await firstRowText(), new RegExp(nameTrailer.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), "production name sorting switches to descending when selected");
    }
    await frame.getByRole("button", { name: "Reset", exact: true }).click();
    const sortableHeader = sortButton("passYds");
    const hasNativeSortButton = await sortableHeader.locator("button").count() > 0;
    await (hasNativeSortButton ? sortableHeader.locator("button").first() : sortableHeader).focus();
    await page.keyboard.press("Enter");
    await awaitRows(dataset.meta.rowCount);
    assert.match(await firstRowText(), new RegExp(yardsLeader.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${demo.id} keyboard sorting ranks the same passing leader`);
    const sortAria = await sortButton("passYds").getAttribute("aria-sort")
      || await sortButton("passYds").evaluate((element) => element.closest("th")?.getAttribute("aria-sort"));
    if (sortAria) assert.equal(sortAria, "descending", `${demo.id} announces descending sort state`);
    else assert.match(await sortButton("passYds").innerText(), /(?:↓|â†“)/, `${demo.id} selected sort state is visible`);
    const selectedNavigation = demo.id === "original" ? frame.locator('.sideNav a[aria-current="page"]') : demo.id === "tabler" ? frame.locator(".tb-sidebar .nav-link.active") : frame.locator('[aria-current="page"]');
    assert.ok(await selectedNavigation.count() > 0, `${demo.id} shows a selected navigation state`);

    // Capture the identical production-compatible YDS-desc ordering and default filters in each theme.
    await frame.getByRole("button", { name: "Reset", exact: true }).click();
    await sortButton("passYds").click();
    assert.match(await firstRowText(), new RegExp(yardsLeader.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    const renderedTable = await frame.locator(dataRowSelector).evaluateAll((rows) => rows.map((row) => {
      const cells = [...row.cells];
      const player = cells[2];
      const logo = player.querySelector("img");
      const playerNameNode = player.querySelector("b, strong, .ma-player-name") || [...player.querySelectorAll("a")].find((link) => !link.querySelector("img"));
      const playerName = playerNameNode?.textContent?.trim() ?? "";
      const teamName = logo?.closest("a")?.title || player.querySelector("small, .ma-team-name")?.textContent?.trim() || "";
      const teamId = logo?.src.split("/").at(-1)?.replace(/\.png$/, "") ?? "";
      return [cells[0].innerText.trim(), cells[1].innerText.trim(), playerName, teamName, teamId,
        cells[3].innerText.trim(), cells[4].innerText.trim(), cells[5].innerText.trim(), ...cells.slice(6).map((cell) => cell.innerText.trim())];
    }));
    if (comparableTable === null) comparableTable = renderedTable;
    else {
      const mismatch = renderedTable.findIndex((row, index) => JSON.stringify(row) !== JSON.stringify(comparableTable[index]));
      assert.equal(mismatch, -1, `${demo.id} matches baseline row identity, metadata, logo, rank and stats at row ${mismatch}`);
    }
    for (const theme of demo.themes) {
      if (demo.id !== "original") {
        await page.getByLabel("Choose theme").selectOption(theme);
        await waitForPreview();
        const appliedTheme = demo.id === "tabler"
          ? await frame.locator("html").getAttribute("data-bs-theme")
          : demo.id === "patternfly"
            ? (await frame.locator("html").evaluate((element) => element.classList.contains("pf-v6-theme-dark")) ? "dark" : "light")
            : demo.id === "carbon"
              ? (await frame.locator("html").getAttribute("data-theme") === "g100" ? "dark" : "light")
              : demo.id === "tremor"
                ? (await frame.locator("html").evaluate((element) => element.classList.contains("dark")) ? "dark" : "light")
              : await frame.locator("html").getAttribute("data-theme");
        assert.equal(appliedTheme, theme, `${demo.id} applies ${theme} theme`);
      } else assert.ok(await page.getByLabel("Choose theme").isDisabled(), "original remains on its native dark-only theme");
      const contrast = await checkControlContrast(demo.id);
      const hoverControl = frame.getByRole("button", { name: "Reset", exact: true });
      const hoverState = async () => hoverControl.evaluate((node) => {
        const style = getComputedStyle(node);
        return [node.matches(":hover"), style.backgroundColor, style.backgroundImage, style.boxShadow, style.borderColor, style.color];
      });
      const beforeHover = await hoverState();
      await hoverControl.hover();
      await page.waitForTimeout(180);
      const afterHover = await hoverState();
      assert.notDeepEqual(afterHover, beforeHover, `${demo.id} ${theme} table hover state responds`);
      await page.mouse.move(1600, 12);
      await capture(`${demo.id}-${theme}.png`);
      metrics.checks.push(`${demo.id} ${theme}: readable inputs (${contrast.ratio.toFixed(2)}:1), selected nav, hover state, comparable sorted table screenshot.`);
    }

    if (demo.id === "original") assert.ok(await selectedNavigation.count() > 0, "production Player Stats navigation remains selected");
    await frame.locator("tbody img").first().waitFor({ state: "visible" });
    const logos = await frame.locator("tbody img").evaluateAll((images) => images.map((image) => ({
      loaded: image.complete && image.naturalWidth > 0,
      fit: getComputedStyle(image).objectFit,
      ratio: image.naturalWidth / image.naturalHeight,
    })));
    assert.equal(logos.length, dataset.meta.rowCount, `${demo.id} includes one local team logo per player row`);
    assert.ok(logos.every((image) => image.fit === "contain"), `${demo.id} team marks preserve their source aspect ratio: ${JSON.stringify(logos.find((image) => image.fit !== "contain"))}`);
    const loadedTeams = await frame.locator("tbody img").evaluateAll((images) => new Set(images.map((image) => image.src.split("/").at(-1))).size);
    assert.ok(loadedTeams > 0 && loadedTeams <= expectedTeams.size, `${demo.id} references only local team mark assets`);

    for (const [preset, width, height] of [["desktop",1920,1080],["compact",1366,768],["tablet",1024,768]]) {
      await page.getByLabel("Choose preview viewport").selectOption(preset);
      await page.setViewportSize({ width, height });
      const dimensions = await frame.locator("html").evaluate((element) => ({ width: innerWidth, height: innerHeight, scrollWidth: element.scrollWidth, bodyWidth: document.body.scrollWidth }));
      assert.equal(dimensions.width, width, `${demo.id} ${preset} preserves the selected iframe viewport width`);
      assert.equal(dimensions.height, height, `${demo.id} ${preset} preserves the selected iframe viewport height`);
      assert.ok(dimensions.scrollWidth <= dimensions.width + 1 && dimensions.bodyWidth <= dimensions.width + 1, `${demo.id} ${preset} outer page avoids horizontal overflow: ${JSON.stringify(dimensions)}`);
      const tableOverflow = await frame.locator("table").evaluate((table) => {
        let excess = 0;
        let scrollable = false;
        for (let node=table.parentElement;node;node=node.parentElement) {
          const style = getComputedStyle(node);
          if (style.overflowX === "auto" || style.overflowX === "scroll") {
            scrollable = true;
            excess = Math.max(excess, node.scrollWidth-node.clientWidth);
          }
        }
        return { excess: Math.max(0,excess), scrollable };
      });
      if (preset === "tablet") {
        assert.ok(tableOverflow.scrollable, `${demo.id} ${preset} table has a horizontal scroll container`);
        assert.ok(tableOverflow.excess > 0, `${demo.id} tablet table remains horizontally scrollable`);
      }
      await capture(`${demo.id}-${preset}-dark.png`);
      metrics.responsive.push({ demo: demo.id, preset, ...dimensions, tableOverflow: tableOverflow.excess });
      if (preset === "tablet" && demo.id === "patternfly") {
        const toggle = frame.getByRole("button", { name: "Global navigation" });
        const before = await toggle.getAttribute("aria-expanded");
        await toggle.focus();
        await page.keyboard.press("Enter");
        assert.notEqual(await toggle.getAttribute("aria-expanded"), before, "PatternFly managed Page navigation responds to keyboard input at tablet width");
        await page.keyboard.press("Enter");
      }
      if (preset === "tablet" && demo.id === "carbon") {
        const toggle = frame.locator(".cds--header__menu-toggle");
        const before = await frame.locator("#carbon-nav").getAttribute("class");
        await toggle.focus();
        await page.keyboard.press("Enter");
        assert.notEqual(await frame.locator("#carbon-nav").getAttribute("class"), before, "Carbon HeaderContainer navigation responds to keyboard input at tablet width");
        await page.keyboard.press("Enter");
      }
    }
    if (demo.id !== "original") await page.getByLabel("Choose theme").selectOption("dark");
    await waitForPreview();
  }

  for (const id of ["original", "tabler", "lightence", "patternfly", "carbon", "tremor", "tailadmin", "shadcn-admin", "mantine", "tabler"]) {
    const ms = await selectDemo(id);
    metrics.switches.push({ to: `${id} repeated persisted state`, ms });
    assert.equal(await rowCount(), dataset.meta.rowCount, `${id} repeated switch preserves unfiltered row count`);
    assert.equal(await sortButton("passYds").count(), 1, `${id} passes the sort key through the iframe switch`);
    assert.match(await firstRowText(), new RegExp(yardsLeader.playerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${id} retains the sorted player leader across repeated switching`);
  }

  await setSelect("Position", selectedPosition, selectedPosition);
  await awaitRows(positionCount);
  const positionSwitch = await selectDemo("mantine");
  metrics.switches.push({ to: "mantine persisted position filter", ms: positionSwitch });
  assert.equal(await rowCount(), positionCount, "position filter survives template switching");
  await frame.getByRole("button", { name: "Reset", exact: true }).click();

  await page.getByLabel("Choose preview viewport").selectOption("desktop");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByLabel("Choose a design").selectOption("shadcn-admin");
  await waitForPreview();
  await search.fill("Noah Kim");
  await awaitRows(1);
  const warmStart = performance.now();
  await page.getByLabel("Choose a design").selectOption("tailadmin");
  await waitForPreview();
  assert.equal(await rowCount(), 1, "search state persists across repeated template switches");
  metrics.switches.push({ to: "tailadmin warm filtered switch", ms: Number((performance.now() - warmStart).toFixed(1)) });
  await frame.getByRole("button", { name: "Reset", exact: true }).click();
  await awaitRows(dataset.meta.rowCount);
  metrics.checks.push("Season, conference, team, production position groups, qualified leaders, jersey/class/games, nine passing stats, sorting and reset match across demos.");
  metrics.checks.push("Repeated iframe switching preserves filter and sort state; all demos use exact Desktop, Compact Desktop and Tablet iframe dimensions with native responsive table scrolling.");

  const relativeFsPath = repositoryRoot.replaceAll("\\", "/");
  const rawFixtureUrl = `${origin}/@fs/${relativeFsPath}/tests/fixtures/saves/03_week6`;
  const rawSaveStatus = (await page.request.get(rawFixtureUrl)).status();
  assert.notEqual(rawSaveStatus, 200, "raw fixture bytes remain blocked from the evaluation Vite server");
  assert.deepEqual(externalRequests, [], "previews do not request external runtime assets");
  assert.deepEqual(errors, [], "no unhandled browser errors");
  metrics.checks.push(`All referenced local team marks loaded; no external runtime requests, raw fixture access or unhandled browser errors.${compatibilityWarnings.length ? ` ${compatibilityWarnings.length} known React 19 element.ref deprecation warnings originated in Lightence's upstream Ant Design 4 components.` : ""}`);
  await writeFile(join(reports, "smoke.json"), `${JSON.stringify(metrics, null, 2)}\n`);
  console.log(JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
  await server.close();
}
