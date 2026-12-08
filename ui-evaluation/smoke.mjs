import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { demos } from "./registry.js";

const root = dirname(fileURLToPath(import.meta.url));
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
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Accessing element.ref was removed in React 19")) {
      errors.push(message.text());
    }
  });

  await page.goto(origin, { waitUntil: "domcontentloaded" });
  const selector = page.getByLabel("Choose a design");
  const viewport = page.getByLabel("Choose preview viewport");
  const frameElement = page.locator("#preview");
  const frame = page.frameLocator("#preview");
  const results = [];

  for (const demo of demos) {
    await selector.selectOption(demo.id);
    const body = frame.locator("body");
    await body.waitFor({ state: "visible" });
    await page.waitForFunction(() => {
      const body = document.querySelector("#preview")?.contentDocument?.body;
      return body && body.innerText.trim().length > 40;
    });
    const display = await body.evaluate((element) => ({
      textLength: element.innerText.trim().length,
      width: element.scrollWidth,
      viewportWidth: element.ownerDocument.documentElement.clientWidth,
    }));
    assert.ok(display.textLength > 40, `${demo.label} displays its preview`);

    await viewport.selectOption("tablet");
    await page.waitForFunction(() => {
      const doc = document.querySelector("#preview")?.contentDocument;
      return doc?.documentElement.clientWidth === 1024 && doc.body?.innerText.trim().length > 40;
    });
    const tablet = await frame.locator("body").evaluate((element) => ({
      textLength: element.innerText.trim().length,
      width: element.scrollWidth,
      viewportWidth: element.ownerDocument.documentElement.clientWidth,
    }));
    assert.ok(tablet.textLength > 40, `${demo.label} remains visible at the tablet preview width`);

    const host = await frameElement.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, hostWidth: window.innerWidth };
    });
    assert.ok(host.width > 0 && host.height > 0, `${demo.label} preview frame is visible`);
    results.push({ demo: demo.id, desktop: display, tablet, host });
    await viewport.selectOption("desktop");
  }

  assert.deepEqual(errors, [], "no obvious browser errors");
  console.log(JSON.stringify({ checked: results.length, results, browserErrors: errors }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
