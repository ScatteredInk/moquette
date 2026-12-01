import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digests } from "./draw-render.js";

// every example config's layouts, drawn in full (layouts, borders, cutouts, text), must match the pinned hashes in every engine
test("example drawings match the pinned snapshot", () => {
  const snapshot = JSON.parse(
    readFileSync(new URL("./draw.snapshot.json", import.meta.url), "utf8"),
  );
  const now = digests();
  assert.deepEqual(
    Object.keys(now).sort(),
    Object.keys(snapshot).sort(),
    "the snapshot covers a different set of drawings",
  );
  for (const [k, v] of Object.entries(now))
    assert.equal(v, snapshot[k], `${k} has changed`);
});
