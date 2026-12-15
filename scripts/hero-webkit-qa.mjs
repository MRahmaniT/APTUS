import { assertCenteredClose, assertCompactHomeTypography } from "./ui-geometry-qa.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { webkit } from "playwright";

await mkdir("qa-artifacts", { recursive: true });
const browser = await webkit.launch();
try {
  for (const [name, width, height] of [["desktop",1440,1000],["tablet",820,1180],["mobile",390,844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const heading = page.locator("#cover-title");
    const result = await heading.evaluate(el => {
      const css = getComputedStyle(el);
      const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const rect = el.getBoundingClientRect();
      return { size: parseFloat(css.fontSize), rootSize, x: rect.x, right: rect.right,
        width: innerWidth, height: rect.height, scrollWidth: document.documentElement.scrollWidth };
    });
    const expected = Math.min(2.85 * result.rootSize, Math.max(1.5 * result.rootSize, result.width * .0245));
    assert.ok(Math.abs(result.size - expected) < .15, name + " Persian hero font size: " + JSON.stringify(result));
    assert.ok(result.height > 0 && result.x >= -1 && result.right <= result.width + 1, name + " heading stays within viewport");
    assert.ok(result.scrollWidth <= result.width + 4, name + " no horizontal page overflow");
    const english = page.locator(width > 1000 ? ".cover-en--side" : ".cover-en--inflow");
    assert.ok(await english.isVisible(), name + " English branding retained");
    await page.locator(".update-section--featured").first().waitFor();
    await assertCompactHomeTypography(page, "WebKit " + name);
    await page.locator(".part-selector button").first().click();
    const dialog = page.locator("dialog.part-dialog[open]");
    await dialog.waitFor();
    await assertCenteredClose(dialog.locator(".dialog-close"), "WebKit " + name + " part modal");
    await dialog.screenshot({ path: "qa-artifacts/" + name + "-close-webkit.png" });
    await dialog.locator(".dialog-close").click();
    await dialog.waitFor({ state: "detached" });
    await page.locator("#cover").screenshot({ path: "qa-artifacts/" + name + "-hero-webkit.png" });
    console.log("PASS WebKit", name, result.size + "px");
    await context.close();
  }
} finally {
  await browser.close();
}
