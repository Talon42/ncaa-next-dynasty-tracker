import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { demos } from "./registry.js";

const root = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const visual = args.includes("--visual");
const ids = args.filter((arg) => arg !== "--visual");
const selectedDemos = ids.length ? demos.filter(({ id }) => ids.includes(id)) : demos;
const unknown = ids.filter((id) => !demos.some((demo) => demo.id === id));
if (unknown.length) throw new Error(`Unknown demo ID(s): ${unknown.join(", ")}`);

const server = await createServer({
  configFile: join(root, "vite.config.js"),
  // Keep browser verification from rewriting the dependency cache used by a
  // concurrently running `npm run dev` preview server.
  cacheDir: join(root, "node_modules/.vite-smoke"),
  server: { host: "127.0.0.1", port: 5176, strictPort: true },
});
await server.listen();

let browser;
try {
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.DYNASTY_CHROMIUM || undefined });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Accessing element.ref was removed in React 19")) {
      errors.push(message.text());
    }
  });
  const results = [];

  if (visual) {
    const screenshotDir = join(root, "screenshots");
    await mkdir(screenshotDir, { recursive: true });
    const presets = [["desktop", 1920, 1080], ["compact", 1366, 768], ["tablet", 1024, 768]];
    for (const demo of selectedDemos) {
      for (const theme of demo.themes) {
        for (const [preset, width, height] of presets) {
          await page.setViewportSize({ width, height });
          await page.goto(`${origin}${demo.entry}?theme=${theme}`, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(() => document.body?.innerText.trim().length > 40);
          const display = await page.evaluate(() => ({
            width: document.documentElement.clientWidth,
            height: document.documentElement.clientHeight,
            bodyWidth: document.body.scrollWidth,
            textLength: document.body.innerText.trim().length,
          }));
          assert.equal(display.width, width, `${demo.label} child width at ${preset}`);
          assert.equal(display.height, height, `${demo.label} child height at ${preset}`);
          assert.ok(display.bodyWidth <= width + 1, `${demo.label} has no page-level horizontal overflow at ${preset}`);
          await page.screenshot({ path: join(screenshotDir, `${demo.id}-${theme}-${preset}.png`) });
          results.push({ demo: demo.id, theme, preset, ...display });
        }
      }
    }
  } else {
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    const selector = page.getByLabel("Choose a design");
    const viewport = page.getByLabel("Choose preview viewport");
    const frameElement = page.locator("#preview");
    const frame = page.frameLocator("#preview");
    const body = frame.locator("body");
    for (const demo of selectedDemos) {
      await selector.selectOption(demo.id);
      await body.waitFor({ state: "visible" });
      await page.waitForFunction(() => {
        const previewBody = document.querySelector("#preview")?.contentDocument?.body;
        return previewBody && previewBody.innerText.trim().length > 40;
      });
      const desktop = await body.evaluate((element) => ({
        textLength: element.innerText.trim().length,
        width: element.scrollWidth,
        viewportWidth: element.ownerDocument.documentElement.clientWidth,
      }));
      assert.ok(desktop.textLength > 40, `${demo.label} renders in the selector iframe`);
      assert.ok(desktop.width <= desktop.viewportWidth + 1, `${demo.label} has no obvious desktop overflow`);

      for (const [preset, width, height] of [["compact", 1366, 768], ["tablet", 1024, 768], ["desktop", 1920, 1080]]) {
        await viewport.selectOption(preset);
        await page.waitForFunction(({ width, height }) => {
          const frame = document.querySelector("#preview");
          const doc = frame?.contentDocument;
          return frame?.dataset.viewportWidth === String(width)
            && frame?.dataset.viewportHeight === String(height)
            && doc?.documentElement.clientWidth === width
            && doc?.body?.innerText.trim().length > 40;
        }, { width, height });
        const frameState = await frameElement.evaluate((element) => ({
          width: element.contentDocument.documentElement.clientWidth,
          height: element.contentDocument.documentElement.clientHeight,
          bodyWidth: element.contentDocument.body.scrollWidth,
        }));
        assert.equal(frameState.width, width, `${demo.label} iframe width at ${preset}`);
        assert.equal(frameState.height, height, `${demo.label} iframe height at ${preset}`);
        assert.ok(frameState.bodyWidth <= width + 1, `${demo.label} has no page-level overflow at ${preset}`);
      }
      const host = await frameElement.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      results.push({ demo: demo.id, iframe: "renders", presets: ["desktop", "compact", "tablet"], host });
    }
  }

  assert.deepEqual(errors, [], "no obvious browser errors");
  console.log(JSON.stringify({ checked: results.length, screenshots: visual ? "ui-evaluation/screenshots/" : undefined, results, browserErrors: errors }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
