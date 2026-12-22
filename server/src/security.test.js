import test from "node:test";
import assert from "node:assert/strict";
import { detectMedia, safeUploadPath } from "./security.js";

test("reject executable and misleading upload paths", () => {
  for (const path of ["/2026-01-01/test.html","/2026-01-01/test.svg","/2026-01-01/../file.png","/2026-01-01/%2e%2e.png","/2026-01-01/.secret.png"]) {
    assert.equal(safeUploadPath(path), false, path);
  }
  assert.equal(safeUploadPath("/2026-01-01/abc123.jpg"), true);
});

test("derive extension from bytes instead of caller filename", () => {
  const png = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
  assert.deepEqual(detectMedia(png), {type:"image/png",ext:"png"});
  assert.equal(detectMedia(Buffer.from("<html><script>alert(1)</script></html>")), null);
  assert.equal(detectMedia(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")), null);
});
