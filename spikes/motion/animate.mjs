// SPIKE, not library code. A design's moving version: the still drawing with a style sheet.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createGenerator, loadFont } from "../../src/index.js";

/** a generator from a config file, fonts and images read beside it */
export function load(file) {
  const config = JSON.parse(readFileSync(file, "utf8"));
  const dir = dirname(file);
  for (const [name, f] of Object.entries(config.fonts || {})) {
    const path = typeof f === "string" ? f : f.path;
    config.fonts[name] = loadFont(
      readFileSync(resolve(dir, path)),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  }
  return {
    gen: createGenerator(config),
    config,
    dir,
    images: (path) => new Uint8Array(readFileSync(resolve(dir, path))),
  };
}

export { animate } from "./core.mjs";
