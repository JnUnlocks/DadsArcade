import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

// offline.ts builds its badge as it loads, so it gets just enough of a page to do that.
const stub = () => ({ append() {}, setAttribute() {}, style: {} });
(globalThis as Record<string, unknown>).document = { createElement: stub };
const { percentSaved } = await import("./offline.ts");

const files = [{ url: "/a", size: 900 }, { url: "/b", size: 99 }, { url: "/c", size: 1 }];

describe("saving for offline play", () => {
  it("counts by size", () => {
    assert.equal(percentSaved(files, new Set()), 0);
    assert.equal(percentSaved(files, new Set(["/a"])), 90);
  });
  it("never says 100 while a file is missing", () => {
    assert.equal(percentSaved(files, new Set(["/a", "/b"])), 99);
    assert.equal(percentSaved(files, new Set(["/a", "/b", "/c"])), 100);
  });
  it("has a first screen in the page itself, before any of the app arrives", () => {
    assert.match(readFileSync("index.html", "utf8"), /id="loading"/);
  });
});
