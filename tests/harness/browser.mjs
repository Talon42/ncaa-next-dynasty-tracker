import assert from "node:assert/strict";
import { dirname } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { timed } from "./report.mjs";

const databaseName = "dynasty-tracker-v1";
const check = (name, actual, expected) => assert.deepEqual(actual, expected, name);

async function migrate(context, base) {
  const page = await context.newPage();
  try {
    await page.goto(base + "__regression/blank");
    return await page.evaluate(async ({ base, databaseName }) => {
      await new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, 240);
        request.onerror = () => reject(request.error);
        request.onupgradeneeded = () => {
          const rankings = request.result.createObjectStore("recruitingClassRankings",
            { keyPath: ["dynastyId", "seasonYear", "tgid"] });
          rankings.createIndex("[dynastyId+seasonYear]", ["dynastyId", "seasonYear"]);
          for (const key of ["dynastyId", "seasonYear", "tgid"]) rankings.createIndex(key, key);
          rankings.put({ dynastyId: "legacy", seasonYear: 2026, tgid: 1, recruitingPointsHundredths: 18000 });
          request.result.createObjectStore("settings", { keyPath: "key" }).put({ key: "unrelatedPreference", value: "table" });
        };
        request.onsuccess = () => { request.result.close(); resolve(); };
      });
      const { db } = await import(base + "src/database/db.js");
      try {
        await db.open();
        const upgraded = await db.recruitingClassRankings.get(["legacy", 2026, 1]);
        const preference = await db.settings.get("unrelatedPreference");
        db.close();
        await db.open();
        return [db.verno, upgraded.originalRecruitingPointsHundredths, upgraded.recruitingPointsHundredths,
          preference.value, await db.recruitingClassRankings.count()];
      } finally {
        db.close();
      }
    }, { base, databaseName });
  } finally {
    await page.close();
  }
}

export async function testBrowser(report, fixtures, scenario = "full") {
  const scope = { scenario: scenario === "full" ? "Chromium refresh, persisted archive and v24 migration"
    : scenario === "filters" ? "Chromium fixture refresh, recruit profile and compact-filter interactions" : "Chromium application startup smoke",
    fixtures: fixtures.map(({ name, sha256 }) => ({ name, sha256 })) };
  const duration = report.step(scope);
  const server = await timed(duration, "startVite", async () => {
    const vite = await createServer({ server: { port: 0, host: "127.0.0.1", strictPort: false }, clearScreen: false });
    return vite.listen();
  });
  const { port } = server.httpServer.address();
  const base = `http://127.0.0.1:${port}${server.config.base}`;
  let browser;
  try {
    const executable = process.env.DYNASTY_CHROMIUM;
    browser = await timed(duration, "startChromium", () => chromium.launch({
      executablePath: executable || undefined,
      // An explicit serverless Chromium binary can ship SwiftShader alongside it.
      ...(executable ? { env: { ...process.env, LD_LIBRARY_PATH: [dirname(executable), process.env.LD_LIBRARY_PATH].filter(Boolean).join(":") } } : {}),
    }));
    report.browser = browser.version();
    const pageContext = await browser.newContext();
    pageContext.setDefaultTimeout(12_000);
    const files = new Map(fixtures.map((f) => [f.name, f.bytes]));
    const [first, rollover] = fixtures;
    let fixture = first?.name;
    await pageContext.route("**/*", async (route) => {
      const url = route.request().url();
      if (url === base + "__regression/fixture") {
        if (!fixture || !files.has(fixture)) return route.abort();
        await route.fulfill({ contentType: "application/octet-stream", body: files.get(fixture) });
      } else if (url === base + "__regression/blank") {
        await route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Isolated IndexedDB test</title>" });
      } else if (new URL(url).origin === new URL(base).origin) await route.continue();
      else await route.abort();
    });
    await pageContext.addInitScript((fixtureUrl) => {
      window.dynastyImport = {
        pickFolder: async () => ({ token: "test-fixture", name: "Regression fixture" }),
        readFolder: async () => {
          const response = await fetch(fixtureUrl);
          if (!response.ok) throw new Error("Fixture response failed");
          return new Uint8Array(await response.arrayBuffer());
        },
      };
    }, base + "__regression/fixture");
    const page = await pageContext.newPage();
    await page.setViewportSize({ width: 1600, height: 1000 });
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      // Cross-origin requests are deliberately blocked by the harness and Chromium reports each abort as ERR_FAILED.
      if (message.type() === "error" && message.text() !== "Failed to load resource: net::ERR_FAILED") {
        pageErrors.push(message.text());
      }
    });
    const button = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true });
    const dialog = (heading) => page.locator(".modalCard").filter({ has: page.getByRole("heading", { name: heading, exact: true }) });
    const refresh = async () => {
      await button("Refresh Dynasty").first().click();
      await dialog("Refresh Dynasty").waitFor({ state: "visible" });
    };
    const waitForRefreshClose = async () => {
      try {
        // Real fixture parsing runs in browser workers and can outlast the native replay.
        // The importer allows 60 seconds per CSV; leave headroom for the complete refresh.
        await dialog("Refresh Dynasty").waitFor({ state: "hidden", timeout: 90_000 });
      } catch (error) {
        const details = await dialog("Refresh Dynasty").innerText().catch(() => "dialog content unavailable");
        throw new Error(`${error.message}\nRefresh dialog: ${details}`);
      }
    };
    const archived = () => page.evaluate(async (url) => {
      const { db } = await import(url + "src/database/db.js");
      const dynasty = (await db.dynasties.toArray())[0];
      return { currentYear: dynasty.currentYear, week: dynasty.lastDynastyImport.week,
        games: await db.games.count(), status: dynasty.loadedSaveStatus };
    }, base);

    if (scenario === "startup") {
      await timed(duration, "startup", async () => {
        await page.goto(base);
        await page.locator("#root").locator(":scope > *").first().waitFor({ state: "attached" });
        check("application root mounted", await page.locator("#root").locator(":scope > *").count() > 0, true);
      });
      check("unexpected browser errors", pageErrors, []);
      report.check("UI-STARTUP", scope, true);
    } else await timed(duration, "workerRefresh", async () => {
      await page.goto(base);
      const createDialog = page.getByRole("dialog", { name: "Create New Dynasty" });
      await createDialog.waitFor({ state: "visible" });
      check("dynasty dialog has its management context", await createDialog.getByText("Dynasty Management", { exact: true }).count(), 1);
      await page.setViewportSize({ width: 320, height: 568 });
      const closeBounds = await createDialog.locator(".dynastyModalClose").evaluate((button) => {
        const { left, top, right, bottom, width, height } = button.getBoundingClientRect();
        const frame = button.closest(".modalCard").getBoundingClientRect();
        return {
          visible: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight,
          overlappingCorner: Math.abs(right - frame.right - 18) < 2 && Math.abs(top - frame.top + 18) < 2,
          position: getComputedStyle(button).position,
          width,
          height,
        };
      });
      check("dynasty close control remains visible at the upper-right corner on a narrow viewport", closeBounds,
        { visible: true, overlappingCorner: true, position: "absolute", width: 36, height: 36 });
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.keyboard.press("Escape");
      await createDialog.waitFor({ state: "hidden" });
      const managerTrigger = page.locator(".sidebar .dynastyActions").getByRole("button", { name: "Manage Dynasties", exact: true });
      const managerDialog = dialog("Manage Dynasties");
      await managerTrigger.click();
      await managerDialog.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await managerDialog.waitFor({ state: "hidden" });
      check("manager dialog restores focus to its opener", await managerTrigger.evaluate((element) => document.activeElement === element), true);
      await managerTrigger.click();
      await managerDialog.waitFor({ state: "visible" });
      await managerDialog.getByRole("button", { name: "+ New Dynasty", exact: true }).click();
      await createDialog.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await createDialog.waitFor({ state: "hidden" });
      await managerTrigger.click();
      await managerDialog.waitFor({ state: "visible" });
      await managerDialog.getByRole("button", { name: "+ New Dynasty", exact: true }).click();
      await createDialog.waitFor({ state: "visible" });
      await page.getByPlaceholder("e.g., My Dynasty").fill("Regression fixture");
      await button("Create Dynasty").click();
      await button("Select Dynasty Folder").click();
      await page.getByText("Save folder: Regression fixture", { exact: true }).waitFor();
      await button("Close modal").click();
      await page.setViewportSize({ width: 810, height: 1080 });
      await refresh();
      await waitForRefreshClose();
      await page.setViewportSize({ width: 1600, height: 1000 });
      const firstRefresh = await archived();
      check("first refresh", [firstRefresh.currentYear, firstRefresh.week, firstRefresh.games], [2026, 6, 897]);
      await page.locator(".sidebar .dynastyStatusCard").getByText("Week 6", { exact: true }).waitFor();
      check("loaded-save status is persisted and visible", await page.evaluate((status) => ({
        seasonYear: status?.seasonYear,
        phase: status?.label,
        hasUserTeam: Boolean(status?.userTeamIds?.length),
        hasRecord: /^\d+-\d+$/.test(status?.record || ""),
        cardContainsPhase: document.querySelector(".sidebar .dynastyStatusCard")?.innerText.includes(status?.label || "missing") || false,
      }), firstRefresh.status), { seasonYear: 2026, phase: "Week 6", hasUserTeam: true, hasRecord: true, cardContainsPhase: true });
      // The real Week 6 save contains both its cover and previous editions.
      const home = page.locator(".dynastyHome");
      const editionSelect = home.getByRole("combobox", { name: "Edition" });
      await home.getByRole("heading", { name: "Battle for the Big Ten", exact: true }).waitFor();
      check("home defaults to the loaded edition", await editionSelect.inputValue(), "6");
      const sidebarNavigation = page.locator(".sidebar").getByRole("navigation", { name: "Primary navigation" });
      const sidebarRowGap = async (first, next) => {
        const a = await sidebarNavigation.getByRole("link", { name: first, exact: true }).boundingBox();
        const b = await sidebarNavigation.getByRole("link", { name: next, exact: true }).boundingBox();
        return Math.round(b.y - a.y - a.height);
      };
      check("Dynasty Home and My School use the standard sidebar row gap",
        await sidebarRowGap("Dynasty Home", "My School"), await sidebarRowGap("Schedule / Results", "Conference Standings"));
      const team = home.getByRole("region", { name: "Your dynasty team" });
      const teamHomeLink = team.getByRole("heading", { name: "Michigan", exact: true }).getByRole("link");
      await teamHomeLink.waitFor();
      const linkStyle = (locator) => locator.evaluate((link) => {
        const css = getComputedStyle(link);
        return { color: css.color, decoration: css.textDecorationLine, outlineWidth: css.outlineWidth };
      });
      const teamLinkDefault = await linkStyle(teamHomeLink);
      await teamHomeLink.hover();
      const teamLinkHover = await linkStyle(teamHomeLink);
      check("home links are underline-free and use a distinct hover color",
        [teamLinkDefault.decoration, teamLinkHover.decoration, teamLinkDefault.color !== teamLinkHover.color],
        ["none", "none", true]);
      await teamHomeLink.click();
      const teamProfile = page.getByRole("dialog", { name: "Team profile", exact: true });
      await teamProfile.getByRole("heading", { name: /^Michigan Wolverines/, level: 2 }).waitFor();
      const teamHeader = teamProfile.locator(".brandedProfileHeaderTeam");
      await teamHeader.getByText("4-1", { exact: true }).waitFor();
      await teamHeader.getByText("2-0 Big Ten", { exact: true }).waitFor();
      const watermarkStyle = (root) => root.locator(".teamLogoWatermark").evaluate((node) => {
        const css = getComputedStyle(node);
        const transform = new DOMMatrixReadOnly(css.transform);
        return [css.opacity, css.aspectRatio, Math.round(Math.atan2(transform.b, transform.a) * 180 / Math.PI)];
      });
      const profileWatermark = await watermarkStyle(teamHeader);
      const magazineWatermark = await watermarkStyle(home.locator(".dynastyHomeCover"));
      // External logos are blocked in the harness. A hidden failed image has no
      // resolved transform matrix; the branded profile still exercises the tilt.
      check("team and magazine use the same watermark treatment",
        [profileWatermark, magazineWatermark.slice(0, 2)],
        [["0.12", "350 / 290", -10], profileWatermark.slice(0, 2)]);
      const profileSchool = teamHeader.getByRole("region", { name: "School summary", exact: true });
      for (const detail of ["Michigan Stadium", "Ann Arbor, MI", "112,402", "#10"]) {
        await profileSchool.getByText(detail, { exact: true }).waitFor();
      }
      for (const rating of ["Program prestige 5 out of 6", "Academic prestige 6 out of 6", "Coach prestige 5 out of 6"]) {
        await profileSchool.getByLabel(rating, { exact: true }).waitFor();
      }
      check("team profile venue and attendance glyphs are decorative",
        await profileSchool.locator("svg[aria-hidden=true]").count(), 4);
      check("team modal uses the shared profile shell", await teamProfile.locator(".profilePageModalContent").count(), 1);
      check("team popup has no season filter", await teamProfile.getByRole("combobox", { name: "Season" }).count(), 0);
      await teamProfile.getByRole("link", { name: "Team Page", exact: true }).waitFor();
      const teamScore = teamProfile.getByRole("button", { name: /Open box score.*Western Michigan/ }).first();
      await teamScore.click();
      const nestedScore = page.getByRole("dialog", { name: "Game box score", exact: true });
      await nestedScore.getByRole("table", { name: "Line score" }).waitFor();
      check("a score opened from a team popup replaces it in the same dialog",
        await page.locator("dialog[open]").count(), 1);
      await nestedScore.getByRole("button", { name: "Back", exact: true }).click();
      await teamProfile.getByRole("heading", { name: /^Michigan Wolverines/, level: 2 }).waitFor();
      check("Back restores focus inside the previous detail", await teamScore.evaluate((button) => document.activeElement === button), true);
      await teamScore.click();
      await nestedScore.getByRole("table", { name: "Line score" }).waitFor();
      await page.keyboard.press("Escape");
      await nestedScore.waitFor({ state: "hidden" });
      check("closing a nested detail restores the Home edition and original focus",
        [await editionSelect.inputValue(), await teamHomeLink.evaluate((link) => document.activeElement === link)], ["6", true]);
      const lastGame = team.getByRole("region", { name: "Last game" });
      const upcomingGame = team.getByRole("region", { name: "Next game preview" });
      check("Michigan's last game shows its final score",
        await lastGame.getByRole("listitem").evaluateAll((rows) => rows.map((row) => [
          row.querySelector(".matchupTeamName").textContent, row.querySelector("strong").textContent,
        ])), [["Michigan", "28"], ["Minnesota", "21"]]);
      check("last game omits redundant outcome text", await lastGame.getByText(/^(Win|Loss|Tie)$/).count(), 0);
      check("last game uses the saved kickoff clock",
        await lastGame.locator('time[datetime="15:30"]').innerText(), "3:30 PM");
      check("last game omits unavailable broadcast coverage", await lastGame.getByLabel("Broadcast not listed").count(), 0);
      check("only the winning score gets the chevron",
        await lastGame.locator(".winnerCaret").evaluateAll((carets) => carets.map((caret) => caret.parentElement.textContent.trim())), ["28"]);
      await upcomingGame.getByRole("link", { name: /Penn State/ }).waitFor();
      await team.getByText("No game this week", { exact: true }).waitFor();
      await upcomingGame.getByText("Week 7 ·", { exact: true }).waitFor();
      await upcomingGame.getByRole("link", { name: /Michigan/ }).getByText("(4-1, 2-0 Big Ten)", { exact: true }).waitFor();
      await upcomingGame.getByRole("link", { name: /Michigan/ }).getByText("15", { exact: true }).waitFor();
      check("next game shows pregame records for both teams", await upcomingGame.locator(".dynastyHomeScoreIdentity .playerIdentitySecondary").count(), 2);
      await lastGame.getByText("Battle for the Little Brown Jug", { exact: true }).waitFor();
      const rivalryModal = page.getByRole("dialog", { name: "Game box score", exact: true });
      const lastGameDetails = lastGame.getByRole("button", { name: /Open box score/ });
      await lastGameDetails.focus();
      await page.keyboard.press("Enter");
      const rivalryTiming = rivalryModal.locator(".dynastyHomeGameTiming");
      await rivalryTiming.getByText("Battle for the Little Brown Jug", { exact: true }).waitFor();
      await rivalryTiming.getByText("Kickoff · 3:30 PM", { exact: true }).waitFor();
      check("a rivalry box score does not show a postseason logo", await rivalryModal.locator(".gameBoxScoreEventLogo").count(), 0);
      check("the matchup label is kept for screen readers without a visible heading",
        await rivalryModal.locator("h2").evaluate((heading) => heading.classList.contains("profileScreenReaderOnly")), true);
      const standoutPanel = rivalryModal.getByRole("region", { name: "Player standouts", exact: true });
      await standoutPanel.getByText("Andrew Marsh", { exact: true }).waitFor();
      await standoutPanel.getByText("Grant Washington", { exact: true }).waitFor();
      await page.keyboard.press("Escape");
      await rivalryModal.waitFor({ state: "hidden" });
      const rivalryScoreCard = home.locator(".dynastyHomeScoreCard").filter({ hasText: "Red River Shootout" });
      await rivalryScoreCard.locator(".dynastyHomeGameTiming").getByText("Red River Shootout", { exact: true }).waitFor();
      await rivalryScoreCard.getByText("Kickoff · 3:30 PM", { exact: true }).waitFor();
      check("league game names appear in kickoff details only", await rivalryScoreCard.locator(".dynastyHomeGameEvent").count(), 0);
      check("game cards omit generic week and final captions",
        await team.getByText(/^Week \d+$|^Final$/).count(), 0);
      check("a routine matchup has no event caption",
        await upcomingGame.locator(".dynastyHomeGameEvent").count(), 0);
      await upcomingGame.locator('time[datetime="15:30"]').waitFor();
      check("next game omits unavailable broadcast coverage", await upcomingGame.getByLabel("Broadcast not listed").count(), 0);
      check("Home leaves the detailed team panes to My School", await team.locator(".dynastyHomeTeamPane").count(), 0);
      const mySchoolAction = team.getByRole("link", { name: "My School", exact: true });
      const scheduleAction = home.getByRole("link", { name: "Schedule / Results", exact: true });
      const cardActionStyle = (link) => link.evaluate((node) => {
        const { fontSize, fontWeight, padding, gap, backgroundColor } = getComputedStyle(node);
        return { shared: node.classList.contains("cardActionLink"), fontSize, fontWeight, padding, gap, backgroundColor };
      });
      const schoolStyle = await cardActionStyle(mySchoolAction);
      check("Home card actions share typography and spacing",
        [schoolStyle.shared, schoolStyle], [true, await cardActionStyle(scheduleAction)]);
      await editionSelect.selectOption("2");
      await home.getByRole("heading", { name: "Big First Win", exact: true }).waitFor();
      await mySchoolAction.click();
      await page.waitForURL("**/my-school");
      await home.getByRole("heading", { name: "My School", exact: true }).waitFor();
      const schoolWeek = home.locator(".dynastyHomeHeading .pageHeaderContext");
      await schoolWeek.filter({ hasText: /2026 Season · Week 6/i }).waitFor();
      check("My School shows the current save without archive filters", await home.locator(".dynastyHomeControls").count(), 0);
      const gameRow = home.locator(".schoolGameRow");
      const schoolScout = gameRow.getByRole("region", { name: "Upcoming game", exact: true });
      await schoolScout.getByText("Home · Week 7", { exact: true }).waitFor();
      check("My School puts schedule, previous game, and scouting in reading order",
        await gameRow.locator(":scope > section").evaluateAll((cards) => cards.map((card) => card.getAttribute("aria-label"))),
        ["Team schedule", "Previous game", "Upcoming game"]);
      const schoolPrevious = gameRow.getByRole("region", { name: "Previous game", exact: true });
      const schoolLineScore = schoolPrevious.getByRole("table", { name: "Line score" });
      await schoolLineScore.getByRole("columnheader", { name: "Q4", exact: true }).waitFor();
      await schoolLineScore.getByRole("link", { name: "Minnesota", exact: true }).waitFor();
      await schoolLineScore.getByText("(4-1, 2-0 Big Ten)", { exact: true }).waitFor();
      check("My School shows the previously saved line score and winner inline",
        await schoolLineScore.locator(".gameBoxScoreFinal").evaluateAll((scores) => scores.map((score) =>
          [score.textContent.trim(), Boolean(score.querySelector(".winnerCaret"))])), [["28", true], ["21", false]]);
      await schoolPrevious.getByText("Battle for the Little Brown Jug", { exact: true }).waitFor();
      await schoolPrevious.getByText("Kickoff · 3:30 PM", { exact: true }).waitFor();
      await schoolPrevious.getByRole("region", { name: "Player standouts" })
        .getByText("Andrew Marsh", { exact: true }).waitFor();
      check("My School removes only the Previous game box score action",
        await schoolPrevious.getByRole("button", { name: /Open box score/ }).count(), 0);
      await schoolScout.getByText("Nittany Lions", { exact: true }).waitFor();
      await schoolScout.getByText("4-1, 1-1 Big Ten", { exact: true }).waitFor();
      await schoolScout.getByRole("link", { name: "Matt Campbell", exact: true }).waitFor();
      await schoolScout.getByText("Spread Pro", { exact: true }).waitFor();
      await schoolScout.getByText("4-2-5", { exact: true }).waitFor();
      await home.locator(".schoolSpotlightMascot").getByText("Wolverines", { exact: true }).waitFor();
      check("My School omits national coverage", await home.getByRole("heading", { name: "Top 25 around the league" }).count(), 0);
      const school = home.getByRole("region", { name: "School summary" });
      await school.getByText("Michigan Stadium", { exact: true }).waitFor();
      const schoolCoach = home.locator(".schoolSpotlightCoach");
      await schoolCoach.getByRole("link").waitFor();
      await schoolCoach.getByText("Contract: Year 1 of 3", { exact: true }).waitFor();
      await school.getByText("Ann Arbor, MI", { exact: true }).waitFor();
      await school.getByText("112,402", { exact: true }).waitFor();
      await school.getByText("#10", { exact: true }).waitFor();
      await school.getByLabel("Academic prestige 6 out of 6").waitFor();
      await page.locator(".sidebar .dynastyStatusCard").getByLabel("Program prestige 5 out of 6").waitFor();
      const schoolImpactPlayers = home.getByRole("region", { name: "Impact players", exact: true });
      const watchPlayer = schoolImpactPlayers.getByRole("link", { name: "Andrew Marsh", exact: true });
      await watchPlayer.click();
      const watchProfile = page.getByRole("dialog", { name: "Player profile", exact: true });
      await watchProfile.locator(".brandedProfileHeader").getByText("Andrew Marsh", { exact: true }).waitFor();
      const ratingSeason = watchProfile.getByRole("combobox", { name: "Season", exact: true });
      const progression = watchProfile.getByRole("button", { name: "Prog", exact: true });
      const controlAppearance = (control) => control.evaluate((element) => {
        const { width, height, fontSize, fontWeight, fontFamily, padding, borderRadius, backgroundColor } = getComputedStyle(element);
        return { width, height, fontSize, fontWeight, fontFamily, padding, borderRadius, backgroundColor };
      });
      check("Season and Prog use the same rating control style", await controlAppearance(progression), await controlAppearance(ratingSeason));
      await progression.click();
      check("Prog remains a toggle", await progression.getAttribute("aria-pressed"), "true");
      await watchProfile.getByRole("button", { name: "Close profile", exact: true }).click();
      await watchProfile.waitFor({ state: "hidden" });
      await schoolWeek.filter({ hasText: /2026 Season · Week 6/i }).waitFor();
      const schoolUrl = page.url();
      await watchPlayer.click();
      await watchProfile.locator(".brandedProfileHeader").waitFor();
      const desktopWidth = await watchProfile.evaluate((dialog) => dialog.getBoundingClientRect().width);
      await page.setViewportSize({ width: 920, height: 720 });
      const compactBounds = await watchProfile.evaluate((dialog) => {
        const box = dialog.getBoundingClientRect();
        const close = dialog.querySelector(".profilePageModalClose").getBoundingClientRect();
        return { width: box.width, fits: box.left >= 0 && box.bottom <= innerHeight &&
          close.top >= 0 && close.right <= innerWidth };
      });
      check("profile popup shrinks within the viewport and has a fixed maximum",
        [desktopWidth <= 1040, compactBounds.width < desktopWidth, compactBounds.fits], [true, true, true]);
      const playerUrl = page.url();
      await page.setViewportSize({ width: 750, height: 720 });
      await watchProfile.waitFor({ state: "hidden" });
      await page.locator(".main .brandedProfileHeader").getByText("Andrew Marsh", { exact: true }).waitFor();
      await page.setViewportSize({ width: 1600, height: 1000 });
      check("resizing back up leaves the full profile open",
        [page.url(), await watchProfile.count()], [playerUrl, 0]);
      await page.goBack();
      await page.waitForURL(schoolUrl);
      await schoolWeek.filter({ hasText: /2026 Season · Week 6/i }).waitFor();
      await page.setViewportSize({ width: 1024, height: 540 });
      await watchPlayer.click();
      await page.locator(".main .brandedProfileHeader").getByText("Andrew Marsh", { exact: true }).waitFor();
      check("opening a profile in a short window goes straight to the full page", await watchProfile.count(), 0);
      await page.goBack();
      await page.waitForURL(schoolUrl);
      await page.setViewportSize({ width: 1600, height: 1000 });
      const scoutPlayers = schoolScout.locator(".schoolScoutPlayers");
      await scoutPlayers.getByRole("listitem").first().waitFor();
      check("opponent scouting lists roster metadata and earned season stats",
        (await scoutPlayers.locator(".playerIdentitySecondary").allTextContents()).some((line) => /#\d+ · \w+ · \w+/.test(line)) &&
        (await scoutPlayers.locator(".playerIdentitySecondary").allTextContents()).some((line) => /yds|tackles|sacks|int|catches/i.test(line)), true);
      const schoolDashboard = home.getByRole("region", { name: "My School dashboard", exact: true });
      const pane = (label) => schoolDashboard.locator(".dynastyHomeTeamPane").filter({ has: page.getByRole("heading", { name: label, exact: true, level: 4 }) });
      const passing = pane("Player leaders").getByRole("listitem").filter({ hasText: "Passing yards" });
      await passing.getByRole("link", { name: "Bryce Underwood" }).waitFor();
      await passing.getByText("1,403", { exact: true }).waitFor();
      const passingRank = passing.getByLabel(/^Rank \d+ among qualified players$/);
      await passingRank.waitFor();
      check("player leader rank is an ordinal and the jersey remains distinct",
        [/^\d+(st|nd|rd|th)$/.test(await passingRank.innerText()),
          /^#\d+ · QB · \w+$/.test(await passing.locator(".playerIdentitySecondary").last().innerText())], [true, true]);
      const impact = pane("Impact players");
      await impact.getByRole("link", { name: "Rod Moore", exact: true }).waitFor();
      check("My School uses the four saved impact designations rather than depth-chart ratings",
        (await impact.getByRole("link").allTextContents()).sort(),
        ["Andrew Marsh", "John Henry Daley", "Jyaire Hill", "Rod Moore"]);
      check("player leaders omit the season totals subtitle",
        await pane("Player leaders").getByText("Season totals", { exact: true }).count(), 0);
      const totalYards = pane("Team stats").getByRole("listitem").filter({ hasText: "Total yards" });
      await totalYards.getByText("414.6", { exact: true }).waitFor();
      await totalYards.getByLabel("FBS rank 53").waitFor();
      await totalYards.getByTitle("Total yards per game", { exact: true }).waitFor();
      check("team stats and upcoming schedule have no subtitles",
        await schoolDashboard.getByText(/Per game · FBS rank|After the next matchup/).count(), 0);
      check("players to watch has no subtitle",
        await scoutPlayers.getByText("OVR · Season stats", { exact: true }).count(), 0);
      await pane("Team stats").getByText("28.6", { exact: true }).waitFor();
      const injured = pane("Injuries").getByRole("listitem").filter({ hasText: "JJ Buchanan" });
      await injured.getByText("1 Week", { exact: true }).waitFor();
      await injured.getByText("#6 · WR · SO · 87 OVR", { exact: true }).waitFor();
      const upcomingSchedule = pane("Team schedule");
      const nextOpponents = upcomingSchedule.getByRole("listitem");
      check("all six remaining games follow the featured next matchup within the full schedule",
        (await nextOpponents.getByRole("link").allTextContents()).slice(-6),
        ["Indiana", "Rutgers", "Michigan State", "Oregon", "UCLA", "Ohio State"]);
      await nextOpponents.filter({ hasText: "Michigan State" }).getByText("Battle for the Paul Bunyan Trophy", { exact: true }).waitFor();
      await nextOpponents.filter({ hasText: "Rutgers" }).locator('time[datetime="18:00"]').waitFor();
      check("the team schedule has no disclosure", await upcomingSchedule.locator("details").count(), 0);
      await page.goBack();
      check("Back returns to the previously selected Dynasty Home edition", await editionSelect.inputValue(), "2");
      await editionSelect.selectOption("6");
      const coverRegion = home.getByRole("region", { name: "Athalon Sports · USC" });
      await coverRegion.waitFor();
      check("team preview precedes the magazine in the reading order",
        await coverRegion.evaluate((cover) => cover.previousElementSibling?.classList.contains("dynastyHomeTeam")), true);
      const injuries = home.getByRole("region", { name: "Notable injuries", exact: true });
      check("the notable-injuries title omits threshold and time subheaders",
        await injuries.locator(":scope > .kicker").count(), 0);
      await injuries.getByText("Jadan Baugh", { exact: true }).waitFor();
      check("injury report shows decoded overall", await injuries.getByLabel("96 overall").count(), 1);
      const showInjuries = injuries.getByText(/^Show \d+ more players$/);
      await showInjuries.click();
      await injuries.locator("details[open] li").first().waitFor();
      await injuries.getByRole("listitem").filter({ hasText: "Ethan O'Connor" })
        .getByText("Out for Season", { exact: true }).waitFor();
      await showInjuries.click();
      const featuredScore = home.getByRole("table", { name: "Featured game box score" });
      await coverRegion.locator('time[datetime="21:00"]').waitFor();
      await coverRegion.getByText("Kickoff · 9:00 PM", { exact: true }).waitFor();
      check("featured box score omits broadcast coverage", await coverRegion.getByLabel("Broadcast not listed").count(), 0);
      for (const [name, overall, points] of [["Washington", "4-1", "3,0,9,0,12"], ["USC", "6-0", "7,14,7,14,42"]]) {
        const row = featuredScore.getByRole("row").filter({ has: page.getByText(name, { exact: true }) });
        check(name + " records its quarter and final scores", (await row.getByRole("cell").allTextContents()).join(","), points);
        check(name + " records its postgame record", (await row.getByTitle("Record after this game").innerText()).startsWith(`(${overall}, `), true);
      }
      check("only the winning final score gets a chevron in a magazine box score",
        await featuredScore.locator(".winnerCaret").evaluateAll((carets) => carets.map((item) => item.parentElement.textContent.trim())),
        ["42"]);
      await coverRegion.getByText("#2 · HB · SR", { exact: true }).waitFor();
      await home.locator(".dynastyHomeCoverStats").getByText("565", { exact: true }).waitFor();
      await home.locator(".dynastyHomeCoverStats").getByLabel("2026 season totals", { exact: true }).waitFor();
      const apPoll = home.getByRole("region", { name: "AP Top 25" });
      await apPoll.getByRole("link", { name: "Ohio State", exact: true }).waitFor();
      check("all AP ranks are visible without expanding the poll",
        await apPoll.getByRole("listitem").count(), 25);
      await apPoll.getByText("#25", { exact: true }).waitFor();
      const pollColumns = () => apPoll.getByRole("listitem").evaluateAll((rows) =>
        new Set(rows.map((row) => Math.round(row.getBoundingClientRect().left))).size);
      check("wide layout fits the AP rankings in two columns", await pollColumns(), 2);
      check("AP ranks are still in numerical reading order",
        await apPoll.getByRole("listitem").locator("strong").allTextContents(),
        Array.from({ length: 25 }, (_, index) => `#${index + 1}`));
      await home.getByRole("region", { name: "Season leaders" }).getByRole("heading", { name: "Passing yards" }).waitFor();
      check("ranked team-season leader list is capped at three", await home.locator(".dynastyHomeLeaderGrid ol").first().locator("li").count(), 3);
      const passingLeader = home.locator(".dynastyHomeLeaderGrid ol").first().locator("li").first();
      await passingLeader.getByRole("link", { name: "Noah Kim", exact: true }).waitFor();
      check("season leaders show jersey, position, and class", /^#\d+ · QB · (FR|SO|JR|SR)\+?$/.test(
        await passingLeader.locator(".dynastyHomeLeaderRoster").innerText()), true);
      check("before Week 11 the AP tile does not offer an unreleased bowl poll",
        await home.getByRole("combobox", { name: "Ranking poll" }).count(), 0);
      const injuryRow = injuries.locator("li").filter({ hasText: "Jadan Baugh" });
      await injuryRow.getByText("1 Week", { exact: true }).waitFor();
      const league = home.getByRole("region", { name: "Top 25 around the league", exact: true });
      check("the league title has no visible subtitle", await league.getByText("Based on the latest Coaches Poll for this season.").count(), 0);
      const finals = league.getByRole("region", { name: /Final scores/ });
      check("the final-scores group has no visible heading", await finals.getByRole("heading").count(), 0);
      const schedule = league.getByRole("region", { name: /Upcoming games/ });
      const preview = (group) => group.locator("ul").first().locator("li");
      check("wide layout previews six finals", await preview(finals).count(), 6);
      check("each final shows both teams’ records through that result",
        await finals.getByTitle("Record after this game").count(), 12);
      check("the controlled team’s last game shows both postgame records",
        await lastGame.getByTitle("Record after this game").count(), 2);
      check("upcoming cards do not show a postgame record",
        await schedule.getByTitle("Record after this game").count(), 0);
      check("wide layout previews six upcoming games", await preview(schedule).count(), 6);
      check("both score grids start at the same height",
        Math.abs((await preview(finals).first().boundingBox()).y - (await preview(schedule).first().boundingBox()).y) <= 1, true);
      check("upcoming ranked games omit broadcast coverage", await schedule.getByLabel("Broadcast not listed").count(), 0);
      await schedule.locator("time").first().waitFor();
      const firstMarks = finals.locator(".dynastyHomeScoreCard").first().locator(".dynastyHomeScoreMark");
      check("both teams keep a reserved logo slot", await firstMarks.count(), 2);
      // The harness blocks external images; a failed logo must leave a readable mark.
      await firstMarks.first().locator("img").evaluate((img) => { img.loading = "eager"; });
      await firstMarks.first().locator(".dynastyHomeScoreInitials").waitFor({ state: "visible" });
      await page.setViewportSize({ width: 810, height: 1080 });
      await preview(finals).nth(5).waitFor({ state: "detached" });
      check("tablet layout previews four finals", await preview(finals).count(), 4);
      check("tablet layout previews four upcoming games", await preview(schedule).count(), 4);
      check("tablet layout keeps all AP rankings in two columns", await pollColumns(), 2);
      check("only one Schedule / Results action is offered in the league section",
        await league.getByRole("link", { name: /Schedule \/ Results/, exact: false }).count(), 1);
      check("the redundant previous-week link is gone",
        await league.getByRole("link", { name: /See Week .* results/ }).count(), 0);
      const showMore = league.getByRole("button", { name: /^Show \d+ more games$/ });
      const extra = Number((await showMore.innerText()).match(/\d+/)[0]);
      await showMore.click();
      check("the combined button reveals the rest of both groups",
        await preview(finals).count() + await preview(schedule).count(), 8 + extra);
      const scores = await league.locator('.dynastyHomeScoreCard[data-final="true"]').all();
      check("league has ranked finals", scores.length > 4, true);
      check("every league final has at least one Top 25 team",
        (await Promise.all(scores.map((score) => score.locator(".dynastyHomeRank").count()))).every(Boolean), true);
      await league.getByRole("button", { name: "Show fewer games", exact: true }).click();
      check("collapsing restores the tablet preview count", await preview(finals).count() + await preview(schedule).count(), 8);
      await page.setViewportSize({ width: 1600, height: 1000 });
      await preview(finals).nth(5).waitFor();
      await editionSelect.selectOption("2");
      const opener = home.getByRole("region", { name: "Athalon Sports · Louisville" });
      await opener.getByRole("heading", { name: "Big First Win" }).waitFor();
      check("an ordinary magazine matchup omits the generic caption",
        await opener.locator(".dynastyHomeCoverGame .dynastyHomeKicker").count(), 0);
      await opener.getByText("Ole Miss", { exact: true }).waitFor();
      await opener.getByText("39", { exact: true }).waitFor();
      const openerBox = opener.getByRole("table", { name: "Featured game box score" });
      await openerBox.getByRole("columnheader", { name: "OT", exact: true }).waitFor();
      const openBoxScore = opener.getByRole("button", { name: /Open box score/ });
      await openBoxScore.focus();
      await page.keyboard.press("Enter");
      const gameBoxScore = page.getByRole("dialog", { name: "Game box score" });
      await gameBoxScore.getByRole("table", { name: "Line score" }).getByRole("columnheader", { name: "OT", exact: true }).waitFor();
      await page.keyboard.press("Escape");
      await gameBoxScore.waitFor({ state: "hidden" });
      check("closing a box score restores focus to its card", await openBoxScore.evaluate((button) => document.activeElement === button), true);

      await openerBox.getByText("(1-0, 0-0 ACC)", { exact: true }).waitFor();
      await openerBox.getByText("(0-1, 0-0 SEC)", { exact: true }).waitFor();
      await page.setViewportSize({ width: 1920, height: 1080 });
      await preview(finals).nth(9).waitFor();
      check("a full-width score grid fits ten finals in five columns",
        await preview(finals).evaluateAll((items) => [items.length,
          new Set(items.map((item) => Math.round(item.getBoundingClientRect().left))).size]), [10, 5]);
      await page.setViewportSize({ width: 1600, height: 1000 });
      check("a road winner also gets the magazine chevron",
        await openerBox.locator(".winnerCaret").evaluateAll((carets) => carets.map((item) => item.parentElement.textContent.trim())), ["39"]);
      await editionSelect.selectOption("4");
      await upcomingGame.getByRole("link", { name: "Minnesota" }).waitFor();
      check("a future completed game stays score-free in a past edition",
        await upcomingGame.locator(".dynastyHomeGameTeams strong").count(), 0);
      await lastGame.getByText("40", { exact: true }).waitFor();
      await editionSelect.selectOption("5");
      await home.getByRole("heading", { name: "Needing Every Minute", exact: true }).waitFor();
      await injuries.getByText("No injury report was saved for this edition.", { exact: true }).waitFor();
      check("current injuries do not leak into an unsaved historical edition",
        await injuries.getByText("Jadan Baugh", { exact: true }).count(), 0);
      await page.reload();
      await home.getByRole("heading", { name: "Needing Every Minute", exact: true }).waitFor();
      await league.getByRole("link", { name: "Schedule / Results", exact: true }).click();
      await page.waitForURL("**/schedule?**");
      const scheduleWeek = page.getByRole("combobox", { name: "Week" });
      await scheduleWeek.locator('option[value="5"]').waitFor({ state: "attached" });
      check("home schedule link preserves the selected week", await scheduleWeek.inputValue(), "5");
      await page.goto(base + "?season=2026&week=5&view=cards");
      await page.waitForURL("**/schedule?**");
      check("legacy schedule links keep their week", new URL(page.url()).searchParams.get("week"), "5");
      await page.goto(base);
      await home.getByRole("heading", { name: "Battle for the Big Ten", exact: true }).waitFor();
      await page.evaluate(async (url) => {
        const { db } = await import(url + "src/database/db.js");
        const dynasty = (await db.dynasties.toArray())[0];
        await db.dynasties.update(dynasty.id, {
          loadedSaveStatus: { ...dynasty.loadedSaveStatus, seasonYear: 2028, week: 23, label: "Senior Bowl", record: "11-1" },
        });
      }, base);
      await page.reload();
      const statusText = page.locator(".sidebar .dynastyStatusCard");
      await statusText.getByText("Senior Bowl", { exact: true }).waitFor();
      check("sidebar card displays the saved Senior Bowl label", (await statusText.innerText()).includes("Senior Bowl"), true);
      await managerTrigger.click();
      await managerDialog.waitFor({ state: "visible" });
      check("Manage Dynasties uses the same Senior Bowl label",
        (await managerDialog.locator(".dynastyManagerRow").first().innerText()).includes("Senior Bowl"), true);
      await page.keyboard.press("Escape");
      await managerDialog.waitFor({ state: "hidden" });
      await page.goto(base + "schedule");
      await page.getByRole("heading", { name: /Schedule/ }).first().waitFor();
      await page.getByRole("combobox", { name: "Season" }).waitFor({ state: "visible" });
      await page.getByRole("combobox", { name: "Conference" }).waitFor({ state: "visible" });
      await page.getByRole("combobox", { name: "Week" }).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Cards", exact: true }).click();
      await page.locator(".matchupGrid .matchupCard").first().waitFor({ state: "visible" });
      for (const viewport of [
        { width: 2560, height: 1440, compact: false },
        { width: 1920, height: 1080, compact: false },
        { width: 1440, height: 900, compact: true, columns: 4 },
        { width: 1366, height: 768, compact: true, columns: 3 },
        { width: 1080, height: 810, compact: true, columns: 3 },
        { width: 810, height: 1080, compact: true, columns: 2 },
      ]) {
        await page.setViewportSize(viewport);
        const layout = await page.evaluate(() => {
          const visible = (element) => Boolean(element && getComputedStyle(element).display !== "none");
          const toolbar = document.querySelector(".mobileHeader");
          const toolbarBar = document.querySelector(".mobileHeaderBar");
          const groups = [...document.querySelectorAll(".mobileTitle, .compactCategoryNav, .compactGlobalSearch, .dynastyStatusToolbar, .compactToolbarActions")];
          const statusCard = document.querySelector(".dynastyStatusToolbar");
          const statusCardBox = statusCard?.getBoundingClientRect();
          const grid = document.querySelector(".matchupGrid");
          const gridBox = grid?.getBoundingClientRect();
          const cards = [...(grid?.querySelectorAll(".matchupCard") || [])].map((card) => card.getBoundingClientRect());
          return {
            documentFits: document.documentElement.scrollWidth <= innerWidth,
            toolbarVisible: visible(toolbar),
            sidebarVisible: visible(document.querySelector(".sidebar")),
            toolbarGroups: groups.length,
            groupsFit: !toolbarBar || groups.every((group) => {
              const box = group.getBoundingClientRect();
              const bar = toolbarBar.getBoundingClientRect();
              return box.left >= bar.left - 1 && box.right <= bar.right + 1;
            }),
            statusCardWidth: statusCardBox ? Math.round(statusCardBox.width) : 0,
            toolbarHasCompactActions: Boolean(toolbar?.querySelector(".compactToolbarActions [aria-label='Manage Dynasties']")),
            toolbarHasSearch: Boolean(toolbar?.querySelector(".compactGlobalSearch input[aria-label='Search teams, coaches, or players']")),
            toolbarTitlePresent: Boolean(toolbar?.querySelector(".mobileTitle")),
            gridFits: !gridBox || cards.every((card) => card.left >= gridBox.left - 1 && card.right <= gridBox.right + 1),
            compactColumns: grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length : null,
          };
        });
        check(`responsive shell and content containment at ${viewport.width}px`, layout.documentFits && layout.groupsFit && layout.gridFits,
          true);
        check(`shell mode at ${viewport.width}px`, [layout.toolbarVisible, layout.sidebarVisible],
          viewport.compact ? [true, false] : [false, true]);
        if (viewport.compact) {
          check(`compact toolbar groups fit in one row at ${viewport.width}px`, layout.toolbarGroups, 5);
          check(`compact toolbar actions and status alignment at ${viewport.width}px`, [
            layout.toolbarHasCompactActions,
            layout.toolbarHasSearch,
            layout.toolbarTitlePresent,
            layout.statusCardWidth <= 360,
          ], [true, true, true, true]);
        }
        if (viewport.compact) check(`matchup grid columns at ${viewport.width}px`, layout.compactColumns, viewport.columns);
      }
      await page.setViewportSize({ width: 810, height: 720 });
      check("compact dynasty actions use accessible SVG icon buttons",
        await page.locator(".compactToolbarActions button").evaluateAll((buttons) => buttons.map((button) => ({
          label: button.getAttribute("aria-label"),
          title: button.getAttribute("title"),
          viewBox: button.querySelector("svg")?.getAttribute("viewBox"),
          iconWidth: getComputedStyle(button.querySelector("svg")).width,
        }))),
        [
          { label: "Refresh Dynasty", title: "Refresh Dynasty", viewBox: "0 0 24 24", iconWidth: "19px" },
          { label: "Manage Dynasties", title: "Manage Dynasties", viewBox: "0 0 24 24", iconWidth: "19px" },
        ]);
      const compactNav = page.locator(".compactCategoryNav");
      const schoolShortcut = compactNav.getByRole("link", { name: "My School", exact: true });
      const homeShortcut = compactNav.getByRole("link", { name: "Dynasty Home", exact: true });
      check("My School is the icon immediately after Dynasty Home",
        await schoolShortcut.evaluate((link) => [link.previousElementSibling?.getAttribute("aria-label"), Boolean(link.querySelector("svg"))]),
        ["Dynasty Home", true]);
      await compactNav.getByRole("button", { name: "Personnel", exact: true }).click();
      const personnelMenu = compactNav.getByRole("menu");
      await personnelMenu.getByRole("menuitem", { name: "Teams", exact: true }).waitFor();
      check("Personnel does not duplicate My School", await personnelMenu.getByRole("menuitem", { name: "My School", exact: true }).count(), 0);
      await schoolShortcut.click();
      await page.waitForURL("**/my-school");
      check("My School highlights its shortcut and closes the menu",
        [await schoolShortcut.getAttribute("aria-current"), await personnelMenu.count()], ["page", 0]);
      await homeShortcut.click();
      await page.waitForURL(base);
      await compactNav.locator('.compactNavShortcut[aria-label="Dynasty Home"][aria-current="page"]').waitFor();
      check("Dynasty Home highlights its shortcut", await homeShortcut.getAttribute("aria-current"), "page");
      await page.goto(base + "postseason");
      await page.getByRole("heading", { name: "Postseason", exact: true }).waitFor();
      const scheduleCategory = button("Schedule");
      await scheduleCategory.click();
      const scheduleMenu = page.locator("#compact-menu-0");
      await scheduleMenu.waitFor({ state: "visible" });
      check("compact dropdown highlights selected destination with sidebar treatment", [
        await scheduleMenu.getByRole("menuitem", { name: "Postseason", exact: true }).getAttribute("aria-current"),
        /active/.test(await scheduleMenu.getByRole("menuitem", { name: "Postseason", exact: true }).getAttribute("class")),
        await scheduleCategory.getAttribute("class"),
      ], ["page", true, "compactCategoryButton isOpen"]);
      await page.keyboard.press("Escape");
      check("Escape dismisses compact navigation dropdown", await page.locator(".compactCategoryMenu").count(), 0);
      await scheduleCategory.click();
      await page.getByRole("heading", { name: "Postseason", exact: true }).click();
      check("outside click dismisses compact navigation dropdown", await page.locator(".compactCategoryMenu").count(), 0);
      await page.getByRole("button", { name: "Statistics", exact: true }).click();
      await page.locator("#compact-menu-1").waitFor({ state: "visible" });
      check("only one compact navigation dropdown is open", await page.locator(".compactCategoryMenu").count(), 1);
      await page.locator("#compact-menu-1").getByRole("menuitem", { name: "Player Records", exact: true }).click();
      await page.getByRole("heading", { name: "Player Records", exact: true }).waitFor();
      const book = page.locator(".playerRecordsPage");
      await book.getByRole("region", { name: "Offense", exact: true }).getByText("Passing yards", { exact: true }).waitFor();
      await book.getByRole("button", { name: "Career", exact: true }).click();
      await book.getByText("Case Keenum", { exact: true }).first().waitFor();
      await book.getByRole("button", { name: "Individual game", exact: true }).click();
      await book.getByText("Patrick Mahomes", { exact: true }).waitFor();
      check("team record tab is removed", await book.getByRole("button", { name: "Team", exact: true }).count(), 0);
      await book.getByRole("button", { name: "School", exact: true }).click();
      await book.getByText(/School records start in Year 2/).waitFor();
      check("year one does not show school marks", await book.locator(".playerRecordsGrid").count(), 0);
      await page.getByRole("button", { name: "Statistics", exact: true }).click();
      await page.locator("#compact-menu-1").getByRole("menuitem", { name: "Player Stats", exact: true }).click();
      await page.waitForURL("**/player-stats**");
      check("compact navigation closes dropdown after routing", await page.locator(".compactCategoryMenu").count(), 0);
      const compactSearch = page.getByRole("textbox", { name: "Search teams, coaches, or players" });
      await compactSearch.waitFor({ state: "visible" });
      await compactSearch.fill("Air Force");
      const compactSearchResults = page.locator(".compactGlobalSearchResults");
      const compactSearchResult = compactSearchResults.getByRole("link").first();
      await compactSearchResult.waitFor({ state: "visible" });
      check("inline global search returns shared search results", /Air Force/.test(await compactSearchResult.innerText()), true);
      await compactSearch.fill("");
      const compactManagerTrigger = button("Manage Dynasties");
      await compactManagerTrigger.click();
      await managerDialog.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await managerDialog.waitFor({ state: "hidden" });
      check("compact manage action restores focus", await compactManagerTrigger.evaluate((element) => document.activeElement === element), true);
      await page.goto(base + "postseason");
      await page.getByRole("heading", { name: "Postseason", exact: true }).waitFor();
      const bowlResultsTab = page.getByRole("button", { name: "Bowl Results", exact: true });
      await bowlResultsTab.waitFor({ state: "visible" });
      await bowlResultsTab.click();
      check("Postseason Bowl Results control activates", /\bactive\b/.test(await bowlResultsTab.getAttribute("class")), true);
      await page.goto(base + "recruiting");
      await page.getByRole("heading", { name: "Recruiting", exact: true }).waitFor();
      const firstRecruit = page.locator(".recruitName").first();
      await firstRecruit.waitFor({ state: "visible" });
      const recruitName = await firstRecruit.innerText();
      await firstRecruit.click();
      const recruitDialog = page.getByRole("dialog", { name: `${recruitName} recruit profile`, exact: true });
      await recruitDialog.waitFor({ state: "visible" });
      check("recruit profile shows one modernized identity header",
        await recruitDialog.locator(".recruitEditorialHeader, .brandedProfileHeaderCompact").count(), 1);
      await recruitDialog.getByRole("button", { name: "Close profile" }).click();
      await recruitDialog.waitFor({ state: "hidden" });
      if (scenario === "full") {
        await page.goto(base + "recruiting");
        await page.getByRole("heading", { name: "Recruiting", exact: true }).waitFor();
        const classYear = page.getByRole("combobox", { name: "Recruiting class year" });
        await classYear.locator("option").first().waitFor({ state: "attached" });
        check("visible class year", await classYear.inputValue(), "2027");
        await page.goto(base + "team/1");
        await page.getByRole("heading", { name: /^Air Force Falcons(?: #\d+)?$/ }).waitFor();
        const teamPrevious = home.getByRole("region", { name: "Previous game", exact: true });
        await teamPrevious.getByRole("table", { name: "Line score" }).waitFor();
        check("full Team Pages share the Previous game inline box score",
          await teamPrevious.getByRole("button", { name: /Open box score/ }).count(), 0);
        await page.goto(base);
        fixture = rollover.name;
        await refresh();
        await button("Import Anyway").click({ timeout: 30_000 });
        await waitForRefreshClose();
        const rolloverState = await archived();
        check("accepted rollover", [rolloverState.currentYear, rolloverState.week, rolloverState.games], [2027, 0, 1744]);
        check("next preseason resets the persisted user record", rolloverState.status?.record, "0-0");
        await page.reload();
        await page.locator(".dynastyHome").getByRole("heading", { name: "Preseason", exact: true }).waitFor();
        await page.locator(".dynastyHome").getByRole("combobox", { name: "Season" }).selectOption("2026");
        await page.locator(".dynastyHome").getByRole("combobox", { name: "Edition" }).selectOption("6");
        await page.locator(".dynastyHome").getByRole("heading", { name: "Battle for the Big Ten", exact: true }).waitFor();
        const reloaded = await archived();
        check("same native IndexedDB after reload", [reloaded.currentYear, reloaded.week, reloaded.games], [2027, 0, 1744]);
        check("status card remains at loaded preseason after reload",
          (await page.locator(".sidebar .dynastyStatusCard").innerText()).includes("Preseason"), true);
        await page.goto(base + "player-records");
        await book.getByRole("button", { name: "School", exact: true }).click();
        const school = book.getByRole("combobox", { name: "School", exact: true });
        await school.waitFor();
        check("Year 2 school records default to the controlled school", await school.locator("option:checked").textContent(), "Michigan Wolverines");
        await book.getByRole("combobox", { name: "School record period" }).selectOption("schoolCareer");
        await book.getByText(/Through 2026/).first().waitFor();
        await book.getByRole("combobox", { name: "School record period" }).selectOption("schoolGame");
        const schoolGame = book.getByRole("region", { name: "School individual-game records", exact: true });
        await schoolGame.locator('tbody[aria-label="Offense"]').getByText("Receiving yards", { exact: true }).waitFor();
        await schoolGame.locator('tbody[aria-label="Defense"]').getByText("Tackles", { exact: true }).waitFor();
        await schoolGame.getByText("Field goals made", { exact: true }).waitFor();
      }

      await page.goto(base + "team-stats?season=2026");
      const teamStatTable = page.locator(".teamStatsTable");
      await teamStatTable.getByRole("columnheader", { name: "RNK", exact: true }).waitFor();
      const tableTeamLink = teamStatTable.locator("tbody a").first();
      const tableLinkDefault = await linkStyle(tableTeamLink);
      await tableTeamLink.hover();
      const tableLinkHover = await linkStyle(tableTeamLink);
      check("table links share the home hover color without an underline",
        [tableLinkDefault.decoration, tableLinkHover.decoration, tableLinkHover.color], ["none", "none", teamLinkHover.color]);
      await page.keyboard.press("Tab");
      await tableTeamLink.focus();
      check("table links keep a keyboard focus outline", parseFloat((await linkStyle(tableTeamLink)).outlineWidth) > 0, true);
      const passingTdColumn = teamStatTable.getByTitle("Passing TD", { exact: true });
      await passingTdColumn.click();
      await page.waitForURL(/sort=tspt.*dir=desc/);
      const readTeamStatRanks = () => teamStatTable.locator("tbody tr").evaluateAll((rows) => rows.map((row) => {
        const value = row.querySelector('td[data-label="Passing TD"]').textContent.trim();
        return { value: value ? Number(value) : null, rank: row.querySelector('td[data-label="RNK"]').textContent.trim() };
      }));
      const verifyTeamStatRanks = async () => {
        const stats = await readTeamStatRanks();
        check("real team stat ranks leave repeated ties blank and skip their places",
          stats.map(({ rank }) => rank), stats.map(({ value }, index) =>
            value != null && (index === 0 || stats[index - 1].value !== value)
              ? String(1 + stats.filter((other) => other.value != null && other.value > value).length) : ""));
        check("real passing TD totals contain ties", stats.some(({ rank }) => !rank), true);
      };
      await verifyTeamStatRanks();
      await passingTdColumn.click();
      await page.waitForURL(/dir=asc/);
      await verifyTeamStatRanks();

      await page.goto(base + "player-stats?season=2026&tab=Passing&qual=1");
      const playerRankTable = page.locator(".playerStatsTable");
      await playerRankTable.getByRole("columnheader", { name: "RNK", exact: true }).waitFor();
      await playerRankTable.getByTitle("Passing TD", { exact: true }).click();
      await page.waitForURL(/sort=passTd.*dir=desc/);
      const playerRanks = await playerRankTable.locator("tbody tr").evaluateAll((rows) => rows.map((row) => ({
        stat: row.querySelector('td[data-label="Passing TD"]').textContent.trim(),
        rank: row.querySelector('td[data-label="RNK"]').textContent.trim(),
      })));
      check("player stats show a rank once per TD total and skip tied places",
        playerRanks.map(({ rank }) => rank), playerRanks.map(({ stat }, index) =>
          stat && (index === 0 || playerRanks[index - 1].stat !== stat) ? String(index + 1) : ""));
      check("real player stats contain ties", playerRanks.some(({ stat, rank }) => stat && !rank), true);

      await page.setViewportSize({ width: 1024, height: 768 });
      const verifyCompactFilters = async (path, heading, buttonName) => {
        await page.goto(base + path);
        await page.getByRole("heading", { name: heading }).first().waitFor();
        const filterButton = page.getByRole("button", { name: buttonName, exact: true });
        await filterButton.waitFor({ state: "visible" });
        await filterButton.click();
        const filters = page.getByRole("dialog", { name: "Filters" });
        await filters.waitFor({ state: "visible" });
        if (path === "player-awards") {
          check("Player Awards filter tooltip", await filterButton.getAttribute("title"), "Filters");
          check("Player Awards filter summary remains in the popover",
            await filters.locator(":scope > .kicker").innerText(), "No filters");
        }
        await page.keyboard.press("Escape");
        await filters.waitFor({ state: "hidden" });
        await filterButton.click();
        await filters.waitFor({ state: "visible" });
        await page.getByRole("heading", { name: heading }).first().click();
        await filters.waitFor({ state: "hidden" });
      };
      await verifyCompactFilters("player-stats", /Player .* Stats/, "Show filters");
      await verifyCompactFilters("team-rosters", /Team Rosters/, "Show filters");
      await verifyCompactFilters("player-awards", "Player Awards", "Filters");

      await page.setViewportSize({ width: 810, height: 1080 });
      await page.goto(base + "player-stats");
      await page.getByRole("heading", { name: /Player .* Stats/ }).first().waitFor();
      const playerStatsTableWrapper = page.locator(".statsTableWrap").first();
      await playerStatsTableWrapper.waitFor({ state: "visible" });
      const tableScrollState = await playerStatsTableWrapper.evaluate((wrapper) => ({
        focusable: wrapper.tabIndex === 0,
        overflow: getComputedStyle(wrapper).overflowX,
        tableOverflowsLocally: wrapper.scrollWidth > wrapper.clientWidth,
        documentFits: document.documentElement.scrollWidth <= innerWidth,
      }));
      check("player stats use local accessible horizontal scrolling at 810px", tableScrollState, {
        focusable: true,
        overflow: "auto",
        tableOverflowsLocally: true,
        documentFits: true,
      });
      const persistentTableScrollbar = page.locator(".tableScrollAssistBar").first();
      await persistentTableScrollbar.waitFor({ state: "visible" });
      const persistentScrollbarState = await persistentTableScrollbar.evaluate((bar) => {
        const wrapper = document.querySelector(".statsTableWrap");
        const wrapperRect = wrapper.getBoundingClientRect();
        const barRect = bar.getBoundingClientRect();
        const visibleWidth = Math.min(innerWidth, wrapperRect.right) - Math.max(0, wrapperRect.left);
        return {
          visible: getComputedStyle(bar).display !== "none",
          widthMatchesVisibleTable: Math.abs(barRect.width - visibleWidth) <= 1,
          nativeScrollbarBelowViewport: wrapperRect.bottom > innerHeight,
          canScroll: bar.scrollWidth > bar.clientWidth,
        };
      });
      check("persistent table scrollbar follows its visible table width", persistentScrollbarState, {
        visible: true,
        widthMatchesVisibleTable: true,
        nativeScrollbarBelowViewport: true,
        canScroll: true,
      });
      const scrollbarAppearance = await playerStatsTableWrapper.evaluate((wrapper) => {
        const bar = document.querySelector(".tableScrollAssistBar");
        const tokens = getComputedStyle(document.documentElement);
        return {
          nativeColors: getComputedStyle(wrapper).scrollbarColor,
          assistColors: getComputedStyle(bar).scrollbarColor,
          size: tokens.getPropertyValue("--table-scrollbar-size").trim(),
          track: tokens.getPropertyValue("--table-scrollbar-track").trim(),
          thumb: tokens.getPropertyValue("--table-scrollbar-thumb").trim(),
          activeThumb: tokens.getPropertyValue("--table-scrollbar-thumb-active").trim(),
        };
      });
      check("native and mirrored table scrollbars share visible colors and size tokens", scrollbarAppearance, {
        nativeColors: "rgb(119, 119, 119) rgb(41, 41, 41)",
        assistColors: "rgb(119, 119, 119) rgb(41, 41, 41)",
        size: "12px",
        track: "#292929",
        thumb: "#777777",
        activeThumb: "#AAAAAA",
      });
      await persistentTableScrollbar.evaluate((bar) => { bar.scrollLeft = 80; });
      await page.waitForFunction(() => document.querySelector(".statsTableWrap")?.scrollLeft > 0);
      check("persistent scrollbar synchronizes with the native table", await playerStatsTableWrapper.evaluate((wrapper) => wrapper.scrollLeft > 0), true);
      await playerStatsTableWrapper.evaluate((wrapper) => { wrapper.scrollLeft = wrapper.scrollWidth; });
      await page.waitForFunction(() => {
        const wrapper = document.querySelector(".statsTableWrap");
        const bar = document.querySelector(".tableScrollAssistBar");
        return wrapper && bar
          && wrapper.scrollLeft >= wrapper.scrollWidth - wrapper.clientWidth - 1
          && bar.scrollLeft >= bar.scrollWidth - bar.clientWidth - 1;
      });
      const endpointSync = await persistentTableScrollbar.evaluate((bar) => {
        const wrapper = document.querySelector(".statsTableWrap");
        return {
          barAtEnd: bar.scrollLeft >= bar.scrollWidth - bar.clientWidth - 1,
          tableAtEnd: wrapper.scrollLeft >= wrapper.scrollWidth - wrapper.clientWidth - 1,
          barProgress: Math.round((bar.scrollLeft / (bar.scrollWidth - bar.clientWidth)) * 100),
          tableProgress: Math.round((wrapper.scrollLeft / (wrapper.scrollWidth - wrapper.clientWidth)) * 100),
        };
      });
      check("native and persistent scrollbars reach the same horizontal boundary", endpointSync, {
        barAtEnd: true, tableAtEnd: true, barProgress: 100, tableProgress: 100,
      });
      await playerStatsTableWrapper.evaluate((wrapper) => { wrapper.scrollLeft = 0; });
      await page.evaluate(() => {
        const wrapper = document.querySelector(".statsTableWrap");
        window.scrollTo(0, window.scrollY + wrapper.getBoundingClientRect().bottom - innerHeight + 4);
      });
      await page.waitForFunction(() => document.querySelector(".statsTableWrap").getBoundingClientRect().bottom <= innerHeight);
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".tableScrollAssistBar")).display === "none");
      check("mirrored bar hides while the native scrollbar is visible",
        await persistentTableScrollbar.evaluate((bar) => getComputedStyle(bar).display === "none"), true);
      await playerStatsTableWrapper.focus();
      await page.keyboard.press("ArrowRight");
      // Chromium applies native keyboard scrolling on a later animation frame.
      await page.waitForFunction(() => document.querySelector(".statsTableWrap").scrollLeft > 0);
      check("player stats table wrapper responds to keyboard scrolling",
        await playerStatsTableWrapper.evaluate((wrapper) => wrapper.scrollLeft > 0), true);
      const firstPlayerProfileLink = page.locator('a[href*="/player/"]').filter({ visible: true }).first();
      await firstPlayerProfileLink.waitFor({ state: "visible" });
      const playerPath = await firstPlayerProfileLink.getAttribute("href");
      await page.evaluate(async ({ base, playerPath }) => {
        const { db, getActiveDynastyId } = await import(base + "src/database/db.js");
        const playerUid = decodeURIComponent(new URL(playerPath, base).pathname.split("/").at(-1));
        const playerKey = [await getActiveDynastyId(), playerUid];
        const identity = await db.playerIdentities.get(playerKey);
        if (!identity) throw new Error("Fixture player identity missing");
        // Reproduce a legacy archive that has player season ratings but no saved stars.
        for (const field of Object.keys(identity)) {
          if (field.startsWith("recruiting")) delete identity[field];
        }
        await db.playerIdentities.put(identity);

        const observer = new MutationObserver(() => {
          const header = document.querySelector('dialog.profilePageModal .brandedProfileHeader');
          if (!header) return;
          document.documentElement.dataset.firstPlayerProfileStars = String(Boolean(header.querySelector(".starGlyphsProfile")));
          observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }, { base, playerPath });
      await firstPlayerProfileLink.click();
      const playerProfileDialog = page.getByRole("dialog", { name: "Player profile" });
      await playerProfileDialog.locator(".brandedProfileHeader").waitFor({ state: "visible" });
      check("legacy player stars are present when the profile header first renders",
        await page.locator("html").getAttribute("data-first-player-profile-stars"), "true");
      const closeButton = playerProfileDialog.locator(
        ".profilePageModalToolbar > button.profilePageModalClose",
      );
      await closeButton.waitFor({ state: "visible" });
      check("profile uses the shared modal close toolbar", await closeButton.count(), 1);
      const originalProfileViewport = page.viewportSize();
      await page.setViewportSize({ width: 1080, height: 580 });
      const playerScrollHint = playerProfileDialog.getByText("Scroll for more");
      await playerScrollHint.waitFor({ state: "visible" });
      await playerProfileDialog.getByRole("region", { name: "Scrollable popup content" }).focus();
      await page.keyboard.press("End");
      await playerScrollHint.waitFor({ state: "hidden" });
      await page.keyboard.press("Home");
      await playerScrollHint.waitFor({ state: "visible" });
      await page.setViewportSize(originalProfileViewport);
      await closeButton.click();
      await playerProfileDialog.waitFor({ state: "hidden" });

      await page.goto(base + "teams");
      const directoryViewport = page.viewportSize();
      await page.setViewportSize({ ...directoryViewport, height: 480 });
      const teamDirectory = page.locator(".teamsPage");
      const michiganDirectoryLink = teamDirectory.getByRole("link", { name: "Michigan Wolverines", exact: true });
      await michiganDirectoryLink.waitFor();
      await michiganDirectoryLink.scrollIntoViewIfNeeded();
      check("scroll starts lower in the Teams directory", await page.evaluate(() => window.scrollY > 0), true);
      await michiganDirectoryLink.click();
      await page.waitForURL("**/team/51?season=2026");
      const directTeamPage = page.getByRole("region", { name: "Team dashboard", exact: true });
      await directTeamPage.getByRole("heading", { name: /Michigan Wolverines/ }).waitFor();
      check("the Teams directory opens the full selected-season Team Page, not a popup",
        await page.getByRole("dialog", { name: "Team profile" }).count(), 0);
      check("navigation from the scrolled directory starts at the top of the full Team Page",
        await page.evaluate(() => window.scrollY), 0);
      await page.setViewportSize(directoryViewport);

      await page.goto(base + "coaches");
      const firstCoachProfileLink = page.locator('a[href*="/coach/"]').filter({ visible: true }).first();
      await firstCoachProfileLink.waitFor({ state: "visible" });
      await firstCoachProfileLink.click();
      const coachProfileDialog = page.getByRole("dialog", { name: "Coach profile" });
      const coachProfileHeader = coachProfileDialog.locator(".brandedProfileHeader");
      await coachProfileHeader.waitFor({ state: "visible" });
      check("coach profile uses the shared branded header", await coachProfileHeader.count(), 1);
      const coachCloseButton = coachProfileDialog.locator(
        ".profilePageModalToolbar > button.profilePageModalClose",
      );
      await coachCloseButton.waitFor({ state: "visible" });
      await coachCloseButton.click();
      await coachProfileDialog.waitFor({ state: "hidden" });

      await firstCoachProfileLink.click();
      await coachProfileHeader.waitFor({ state: "visible" });
      const priorViewport = page.viewportSize();
      await page.setViewportSize({ width: 1024, height: 600 });
      const scrollHint = coachProfileDialog.getByText("Scroll for more", { exact: false });
      await scrollHint.waitFor({ state: "visible" });
      const scrollableCoachDetails = coachProfileDialog.locator(".profilePageModalContent");
      await scrollableCoachDetails.focus();
      await page.keyboard.press("End");
      await scrollHint.waitFor({ state: "hidden" });
      await page.keyboard.press("Home");
      await scrollHint.waitFor({ state: "visible" });
      const coachPageLink = coachProfileDialog.getByRole("link", { name: "Coach Page" });
      await coachPageLink.waitFor({ state: "visible" });
      const coachRoute = await coachPageLink.getAttribute("href");
      check("coach popup shows no more than one postseason result per season", await coachProfileDialog
        .locator('td[data-label="Postseason"]')
        .evaluateAll((cells) => cells.length > 0 && cells.every((cell) => cell.querySelectorAll("a").length <= 1)), true);
      await coachPageLink.click();
      await coachProfileDialog.waitFor({ state: "hidden" });
      await page.locator(".coachProfilePage .brandedProfileHeader").waitFor({ state: "visible" });
      check("Coach Page exits the popup into the matching full profile", new URL(page.url()).pathname, coachRoute);
      await page.setViewportSize(priorViewport);


      const desktopTables = [
        ["coaches", ".coachesTable"],
        ["player-stats?tab=Defense&season=2026", ".defenseStatsTable"],
        ["team-stats?tab=Efficiency&season=2026", ".teamStatsTable"],
        ["team-rosters?season=2026", ".teamRostersTable"],
        ["recruiting", ".recruitingTable"],
      ];
      for (const [route, selector] of desktopTables) {
        await page.goto(base + route);
        const fittedTable = page.locator(selector).first();
        await fittedTable.locator("tbody tr").first().waitFor();
        for (const width of [1025, 1441, 1920]) {
          await page.setViewportSize({ width, height: 1080 });
          await page.evaluate(() => document.fonts.ready);
          const fits = await fittedTable.evaluate((table) => ({
            tableFits: table.parentElement.scrollWidth <= table.parentElement.clientWidth + 1,
            documentFits: document.documentElement.scrollWidth <= innerWidth,
          }));
          check(`${route} fits without horizontal scrolling at ${width}px`, fits, { tableFits: true, documentFits: true });
        }
      }

      for (const viewport of [
        { width: 810, height: 1080 },
        { width: 1366, height: 768 },
        { width: 1920, height: 1080 },
      ]) {
        await page.setViewportSize(viewport);
        for (const pageCase of [
          { path: "standings", variant: "standard", max: 980 },
          { path: "team-stats", variant: "wide", max: 1500 },
        ]) {
          await page.goto(base + pageCase.path);
          const routedCard = page.locator(".routedCard");
          await routedCard.waitFor({ state: "visible" });
          if (pageCase.path === "team-stats") {
            await page.locator(".teamStatsTable").waitFor({ state: "visible" });
          }
          const bounds = await page.evaluate(() => {
            const card = document.querySelector(".routedCard");
            const main = document.querySelector(".main");
            const cardBox = card.getBoundingClientRect();
            const mainBox = main.getBoundingClientRect();
            const wrappers = [...card.querySelectorAll(".tableWrap, .statsTableWrap")];
            return {
              cardWidth: cardBox.width,
              mainWidth: mainBox.width,
              centered: Math.abs((cardBox.left + cardBox.right) / 2 - (mainBox.left + mainBox.right) / 2) <= 1,
              documentFits: document.documentElement.scrollWidth <= innerWidth,
              wrapperLocalOverflow: wrappers
                .every((wrapper) => wrapper.scrollWidth <= wrapper.clientWidth || getComputedStyle(wrapper).overflowX === "auto"),
              wrappersAreKeyboardScrollable: wrappers.every((wrapper) => wrapper.tabIndex === 0),
            };
          });
          check(`${pageCase.variant} routed layout at ${viewport.width}px`, {
            centered: bounds.centered,
            documentFits: bounds.documentFits,
            width: Math.round(bounds.cardWidth),
            wrapperLocalOverflow: bounds.wrapperLocalOverflow,
            wrappersAreKeyboardScrollable: bounds.wrappersAreKeyboardScrollable,
          }, {
            centered: true,
            documentFits: true,
            width: Math.round(Math.min(bounds.mainWidth, pageCase.max)),
            wrapperLocalOverflow: true,
            wrappersAreKeyboardScrollable: true,
          });
          check(`${pageCase.variant} page width token at ${viewport.width}px`,
            await routedCard.evaluate((element, variant) => element.classList.contains(`routedCard--${variant}`), pageCase.variant), true);
        }
      }
      check("unexpected browser errors", pageErrors, []);
    });
    if (scenario === "full") report.check("UI-03", scope, true);
    else if (scenario === "filters") report.check("UI-FILTERS", scope, true);
    await pageContext.close();

    if (scenario === "full") {
      const migrationContext = await browser.newContext();
      try {
        await migrationContext.route(base + "__regression/blank", (route) =>
          route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Isolated migration</title>" }));
        const result = await timed(duration, "nativeMigration", () => migrate(migrationContext, base));
        report.equal("STORE-02", { ...scope, table: "recruitingClassRankings" }, result, [25, 18000, 18000, "table", 1]);
      } finally {
        await migrationContext.close();
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}
