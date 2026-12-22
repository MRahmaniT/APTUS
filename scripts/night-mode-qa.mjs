import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.WEB_BASE || "http://127.0.0.1:3000";
await mkdir("qa-artifacts", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.APTUS_CHROME || undefined });
try {
  for (const [name, viewport] of [["desktop", { width: 1440, height: 960 }], ["mobile", { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, colorScheme: "dark" });
    const page = await context.newPage();
    await page.goto(base);
    const toggle = page.getByRole("button", { name: "حالت شب" });
    await toggle.waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator("body").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(17, 22, 29)");
    await toggle.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    await page.reload();
    await toggle.waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    await toggle.click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    for (const route of ["/", "/types", "/components", "/about", "/news/latest", "/news/events", "/library/articles", "/about/contact", "/about/partners", "/about/memberships"]) {
      await page.goto(base + route);
      await toggle.waitFor();
      await page.locator("main").waitFor();
      assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 4), name + " " + route);
      await page.screenshot({path: "qa-artifacts/dark-" + name + "-" + (route.slice(1).replaceAll("/", "-") || "home") + ".png", fullPage: true});
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log("PASS: dark system preference, toggle, persistence, route layout and screenshots");
