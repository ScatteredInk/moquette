// The package bundles for the browser with module-first resolution (esbuild, Rollup). Node only: esbuild is a Node tool.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const node = !(globalThis.Bun || globalThis.Deno);

test("the package bundles with module-first resolution", {
  skip: !node,
}, async () => {
  const { build } = await import("esbuild");
  const entry = fileURLToPath(new URL("../src/index.js", import.meta.url));
  for (const mainFields of [
    ["module", "main"],
    ["browser", "module", "main"],
  ]) {
    const out = await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: "esm",
      platform: "browser",
      mainFields,
      logLevel: "silent",
    });
    assert.ok(
      out.outputFiles[0].text.includes("createGenerator"),
      mainFields.join(","),
    );
  }
});
