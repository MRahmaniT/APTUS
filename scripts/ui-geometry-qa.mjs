import assert from "node:assert/strict";

export async function assertCenteredClose(button, label) {
  const geometry = await button.evaluate(el => {
    const icon = el.querySelector("svg.aptus-close-icon");
    if (!icon) return null;
    const b = el.getBoundingClientRect(), i = icon.getBoundingClientRect();
    return { dx: Math.abs(b.x + b.width / 2 - i.x - i.width / 2),
      dy: Math.abs(b.y + b.height / 2 - i.y - i.height / 2),
      bw: b.width, bh: b.height, iw: i.width, ih: i.height };
  });
  assert.ok(geometry && Math.abs(geometry.bw - geometry.bh) < .5 &&
    geometry.dx < .5 && geometry.dy < .5 &&
    Math.abs(geometry.iw - 20) < .5 && Math.abs(geometry.ih - 20) < .5,
    label + " centered cross: " + JSON.stringify(geometry));
}

export async function assertCompactHomeTypography(page, label) {
  const sizes = await page.evaluate(() => {
    const size = selector => parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
    const root = size("html"), width = innerWidth;
    const clamp = (lo, vw, hi) => Math.min(hi * root, Math.max(lo * root, width * vw / 100));
    return {
      actual: [size("#cover-title"), size(".home-showcase .ag-panel__text"),
        size("#system .section-head h2"), size("#system .system-copy > p"),
        size("#explore .explore-title h2"), size(".update-section--featured .update-heading h2")],
      expected: [clamp(1.5, 2.45, 2.85), clamp(.85, 1.18, 1.05),
        width <= 580 ? 1.65 * root : clamp(1.55, 2.4, 2.55), .875 * root,
        clamp(1.2, 1.75, 1.65), clamp(1.3, 2.3, 2)]
    };
  });
  for (let i = 0; i < sizes.actual.length; i++) {
    assert.ok(Math.abs(sizes.actual[i] - sizes.expected[i]) < .2,
      label + " homepage computed font " + i + ": " + JSON.stringify(sizes));
  }
  console.log("PASS computed typography", label, sizes.actual.join(", "));
}
