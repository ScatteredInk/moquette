// Shared by the perturb tests and the snapshot refresher: the drawings of test/perturb-cases.js, hashed per case.
import * as moquette from "../src/index.js";
import { digest } from "./draw-render.js";
import { perturbed } from "./perturb-cases.js";

/** case → hash of its drawings */
export const digests = () =>
  Object.fromEntries(
    Object.entries(perturbed(moquette)).map(([k, svgs]) => [k, digest(svgs)]),
  );

// node test/perturb-render.js --refresh-perturb rewrites the snapshot after a deliberate change to bending
if (process.argv.includes("--refresh-perturb")) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(
    new URL("./perturb.snapshot.json", import.meta.url),
    `${JSON.stringify(digests(), null, 2)}\n`,
  );
  console.log("perturb snapshot refreshed");
}
