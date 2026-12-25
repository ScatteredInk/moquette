// Shared by the perturb tests and the snapshot refresher: the drawings of test/perturb-cases.js, hashed per case.
import * as moquette from "../src/index.js";
import { darkened, darkenedCases } from "./darkness-cases.js";
import { digest } from "./draw-render.js";
import {
  cut,
  cutCases,
  holed,
  ownPerturbed,
  ownPerturbedCases,
  parted,
  perturbed,
  perturbedCases,
} from "./perturb-cases.js";

/** case → hash of its drawings, for the cases that `draw` gives */
const hashed = (draw) =>
  Object.fromEntries(
    Object.entries(draw(moquette)).map(([k, svgs]) => [k, digest(svgs)]),
  );
export const digests = () => hashed(perturbed);
/** [case, a function that gives the hash of its drawings], for the cases that `drawings` gives as functions */
const casesOf = (drawings) =>
  Object.entries(drawings(moquette)).map(([k, draw]) => [
    k,
    () => digest(draw()),
  ]);
export const digestCases = () => casesOf(perturbedCases);
export const ownDigests = () => hashed(ownPerturbed);
export const ownDigestCases = () => casesOf(ownPerturbedCases);
export const holedDigests = () => hashed(holed);
export const partedDigests = () => hashed(parted);
export const darkDigests = () => hashed(darkened);
export const darkDigestCases = () => casesOf(darkenedCases);
export const cutDigests = () => hashed(cut);
export const cutDigestCases = () => casesOf(cutCases);

// node test/perturb-render.js --refresh-perturb rewrites the snapshot after a deliberate change to bending
if (process.argv.includes("--refresh-perturb")) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(
    new URL("./perturb.snapshot.json", import.meta.url),
    `${JSON.stringify({ ...digests(), ...ownDigests(), ...holedDigests(), ...partedDigests(), ...darkDigests(), ...cutDigests() }, null, 2)}\n`,
  );
  console.log("perturb snapshot refreshed");
}
