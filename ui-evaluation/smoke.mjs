import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { demos } from "./registry.js";

const root = dirname(fileURLToPath(import.meta.url));
const [requestedDemoId, ...extraArgs] = process.argv.slice(2);
if (extraArgs.length) throw new Error("Pass at most one demo ID.");
const selectedDemos = requestedDemoId ? demos.filter(({ id }) => id === requestedDemoId) : demos;
if (!selectedDemos.length) throw new Error(`Unknown demo ID: ${requestedDemoId}`);

const server = await createServer({
  configFile: join(root, "vite.config.js"),
  server: { host: "127.0.0.1", port: 5176, strictPort: true },
});
await server.listen();

let browser;
try {
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.DYNASTY_CHROMIUM || undefined });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const singleDemo = Boolean(requestedDemoId);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Accessing element.ref was removed in React 19")) {
      errors.push(message.text());
    }
  });

  const initialDemo = selectedDemos[0];
  const initialUrl = singleDemo
    ? `${origin}${initialDemo.entry}?theme=${initialDemo.themes[0]}`
    : origin;
  await page.goto(initialUrl, { waitUntil: "domcontentloaded" });
  const selector = singleDemo ? null : page.getByLabel("Choose a design");
  const viewport = singleDemo ? null : page.getByLabel("Choose preview viewport");
  const frameElement = page.locator("#preview");
  const frame = page.frameLocator("#preview");
  const body = singleDemo ? page.locator("body") : frame.locator("body");
  const results = [];

  for (const demo of selectedDemos) {
    if (!singleDemo) await selector.selectOption(demo.id);
    await body.waitFor({ state: "visible" });
    await page.waitForFunction(() => {
      const body = document.querySelector("#preview")?.contentDocument?.body ?? document.body;
      return body && body.innerText.trim().length > 40;
    });
    const display = await body.evaluate((element) => ({
      textLength: element.innerText.trim().length,
      width: element.scrollWidth,
      viewportWidth: element.ownerDocument.documentElement.clientWidth,
    }));
    assert.ok(display.textLength > 40, `${demo.label} displays its preview`);
    assert.ok(display.width <= display.viewportWidth + 1, `${demo.label} has no obvious horizontal overflow`);

    if (singleDemo) await page.setViewportSize({ width: 1024, height: 768 });
    else await viewport.selectOption("tablet");
    await page.waitForFunction(() => {
      const doc = document.querySelector("#preview")?.contentDocument ?? document;
      return doc?.documentElement.clientWidth === 1024 && doc.body?.innerText.trim().length > 40;
    });
    const tablet = await body.evaluate((element) => ({
      textLength: element.innerText.trim().length,
      width: element.scrollWidth,
      viewportWidth: element.ownerDocument.documentElement.clientWidth,
    }));
    assert.ok(tablet.textLength > 40, `${demo.label} remains visible at the tablet preview width`);
    assert.ok(tablet.width <= tablet.viewportWidth + 1, `${demo.label} has no obvious tablet overflow`);

    const host = await (singleDemo ? page.locator("body") : frameElement).evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, hostWidth: window.innerWidth };
    });
    assert.ok(host.width > 0 && host.height > 0, `${demo.label} preview frame is visible`);
    results.push({ demo: demo.id, desktop: display, tablet, host });
    if (singleDemo) await page.setViewportSize({ width: 1280, height: 900 });
    else await viewport.selectOption("desktop");
  }

  assert.deepEqual(errors, [], "no obvious browser errors");
  console.log(JSON.stringify({ checked: results.length, results, browserErrors: errors }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
