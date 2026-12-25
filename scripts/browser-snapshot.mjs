// Renders in real browsers and compares the hashes with the snapshots the tests pin: every built-in pattern
// (test/catalogue.snapshot.json), the example configs' layouts with their designs and text (test/draw.snapshot.json), and
// bent patterns (test/perturb.snapshot.json). It draws an ink that multiplies inside a bend, and reads its colour, looks
// for lines between faded colours, and between clipped pieces, that meet inside one, and compares bent drawings written
// small with the same written out in full (test/small-cases.js). It measures an image's
// darkness, which is the numbers the tests pin (test/darkness-cases.js).
// It checks that src/sums.js gives the bits the tests pin (test/sums-bits.js), that src/shared-paths.js puts the
// built-in patterns' shapes in the paths they pin (test/shared-shapes.js), and that src/moved-path.js writes the paths
// they pin (test/moved-outlines.js).
// It also runs changesSince on the records example against moquette 0.3.0, bundled from its alias moquette-0.3, which
// lists nothing. The look is compared without its picture layout, whose cutout `content` moquette 0.3 can't read, and
// moquette 0.3 is given its colours in the form it reads (test/look-roles.js).
// The font files are read here and passed to the page as base64, so text is set from the same bytes as in the tests.
// Run in CI: node scripts/browser-snapshot.mjs (needs playwright and its browsers installed).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, firefox, webkit } from "playwright";
import { inputs, digest } from "../test/draw-render.js";
import { CHECKSUMS as PATHS } from "../test/moved-outlines.js";
import { CHECKSUMS } from "../test/sums-bits.js";
import { CHECKSUMS as SHARED } from "../test/shared-shapes.js";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const catalogueSnapshot = JSON.parse(
  readFileSync(here("../test/catalogue.snapshot.json"), "utf8"),
);
const drawSnapshot = JSON.parse(
  readFileSync(here("../test/draw.snapshot.json"), "utf8"),
);
const perturbSnapshot = JSON.parse(
  readFileSync(here("../test/perturb.snapshot.json"), "utf8"),
);

// the page renders every built-in pattern at every size, as test/catalogue-render.js does, and every drawing of
// test/draw-cases.js, and returns the SVG strings
const entry = `
import { PATTERNS, PATTERN_SHAPES, patternNamed, isOpen } from ${JSON.stringify(here("../src/catalogue.js"))};
import { paint, region, fit } from ${JSON.stringify(here("../src/patterns.js"))};
import { createGenerator, loadFont } from ${JSON.stringify(here("../src/index.js"))};
import * as moquette from ${JSON.stringify(here("../src/index.js"))};
import { clippedPieces, cut, fadedFlat, holed, holesThatMeet, meetsWell, meetsWhole, multiplied, ownPerturbed, parted, perturbed, seams, seamsShow, strays } from ${JSON.stringify(here("../test/perturb-cases.js"))};
import { darkened, MEASURED, photograph } from ${JSON.stringify(here("../test/darkness-cases.js"))};
import { changes, pairs, SIZE, svgOf } from ${JSON.stringify(here("../test/small-cases.js"))};
import { drawings } from ${JSON.stringify(here("../test/draw-cases.js"))};
import { formerLook } from ${JSON.stringify(here("../test/look-roles.js"))};
import { checksums } from ${JSON.stringify(here("../test/sums-bits.js"))};
import { checksums as sharedPaths } from ${JSON.stringify(here("../test/shared-shapes.js"))};
import { checksums as pathChecksums } from ${JSON.stringify(here("../test/moved-outlines.js"))};
import { createGenerator as previousVersion } from "moquette-0.3";
const colours = { base: '#1d2a6b', a: '#ff9f1c', b: '#f2ee6a', c: '#e0368a', ink: '#000000' };
const SIZES = [[160, 160], [50, 160], [480, 20], [1200, 300]];
const names = Object.keys(PATTERNS).map((n) => (isOpen(n) ? n + '(triangle)' : n));
window.renderPatterns = () => Object.fromEntries(names.map((name) => [name,
  SIZES.map(([w, h]) => paint(fit(patternNamed(name), w, h), region(0, 0, w, h), { colours, seed: name, id: 'r', patterns: PATTERNS, shapes: PATTERN_SHAPES }))]));
window.checksums = checksums;
window.sharedPaths = sharedPaths;
window.pathChecksums = pathChecksums;
window.renderPerturbed = () => ({ ...perturbed(moquette), ...ownPerturbed(moquette), ...holed(moquette), ...parted(moquette), ...darkened(moquette), ...cut(moquette) });
window.toDarkness = async (wasm) => {
  const got = await moquette.toDarkness(photograph(), { across: 16, wasm: bytes(wasm) });
  return JSON.stringify(got) === JSON.stringify(MEASURED) ? null : got;
};
// a square drawing, painted
const penOf = async (svg, size = 160) => {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size }), pen = canvas.getContext('2d');
  pen.drawImage(image, 0, 0);
  return pen;
};
// the colours a browser draws at the points of test/perturb-cases.js's multiplied and holesThatMeet, beside those they should be
window.multiplied = () => Promise.all([...multiplied(moquette), ...holesThatMeet(moquette)].map(async ({ svg, points }) => {
  const pen = await penOf(svg);
  return points.map(([x, y, colour]) => ({ at: [x, y], colour, got: [...pen.getImageData(x, y, 1, 1).data].slice(0, 3) }));
}));
// how far a browser's pixels stray where clipped pieces of one colour meet inside a bend
window.clippedPieces = () => Promise.all(clippedPieces(moquette).map(async ({ name, svg, faulty }) => {
  const [drawn, lined] = await Promise.all([svg, faulty].map(async (s) =>
    strays((await penOf(s, 480)).getImageData(0, 0, 480, 480).data, 480, 1)));
  return { name, drawn, lined, well: meetsWhole(drawn, lined) };
}));
// how far the pixels where pieces of a cut meet are from their one colour, of 255, at one and at two pixels a unit
window.seams = () => Promise.all(Object.entries(seams(moquette)).map(async ([name, svg]) => ({ name, far: await Promise.all([240, 480].map(async (side) =>
  seamsShow((await penOf(svg.replace('width="240" height="240"', 'width="' + side + '" height="' + side + '"'), side)).getImageData(0, 0, side, side).data, side))) })));
// how far a browser's pixels stray where faded flat colours meet inside a bend
window.fadedFlat = () => Promise.all(fadedFlat(moquette).map(async (drawing) => {
  const strayed = async (svg) => strays((await penOf(svg, 480)).getImageData(0, 0, 480, 480).data, 480);
  const [drawn, faulty] = [await strayed(drawing.svg), await strayed(drawing.faulty)];
  return { name: drawing.name, drawn, faulty, well: meetsWell(drawing, drawn, faulty) };
}));
const pixelsOf = async (body, crisp, side) => {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([svgOf(body, crisp)], { type: 'image/svg+xml' }));
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side }), pen = canvas.getContext('2d');
  pen.drawImage(image, 0, 0, side, side);
  return pen.getImageData(0, 0, side, side).data;
};
// WebKit smooths edges it is asked to leave crisp, and a tip that several shapes share is then smoothed by each. So drawings
// that leave shapes out are compared at twice the size, where a gap is wider than any smoothing. So are a wrap's: a copy that is
// turned and scaled has its edges smoothed at another place in the pixel, and each browser does that in its own way
window.smallPictures = async () => {
  const counts = {};
  for (const { name, whole, small, crisp, turned } of pairs()) {
    const twice = crisp || turned, side = (twice ? 6 : 3) * SIZE;
    counts[name] = changes(await pixelsOf(whole, crisp, side), await pixelsOf(small, crisp, side), side, twice ? 3 : 2);
  }
  return counts;
};
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
window.changesSince = (config, collection, fonts) => {
  const { picture, ...layouts } = config.layouts;
  const { picture: size, ...sizes } = config.sizes;
  const look = { ...config, layouts, sizes, fonts: Object.fromEntries(Object.entries(config.fonts).map(([k, f]) => [k, loadFont(bytes(fonts[f]))])) };
  return createGenerator(look).changesSince(collection, previousVersion(formerLook(look)));
};
window.renderDrawings = (configs, fonts) => drawings({ createGenerator, loadFont }, configs, Object.fromEntries(Object.entries(fonts).map(([k, v]) => [k, bytes(v)])));
`;
const bundle = (
  await build({
    stdin: { contents: entry, resolveDir: here("."), loader: "js" },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
  })
).outputFiles[0].text;
const { configs, fonts } = inputs();
const records = JSON.parse(
  readFileSync(here("../examples/records.collection.json"), "utf8"),
);
const wasm64 = readFileSync(
  here("../node_modules/@resvg/resvg-wasm/index_bg.wasm"),
).toString("base64");
const fonts64 = Object.fromEntries(
  Object.entries(fonts).map(([k, v]) => [k, Buffer.from(v).toString("base64")]),
);

// the squares of a picture that may change, written small
const MAY_CHANGE = {
  "webkit: seigaiha, comb": 2,
};
let failed = 0;
const compare = (browser, what, renders, snapshot, hash = digest) => {
  const missing = Object.keys(snapshot).filter((k) => !(k in renders));
  for (const k of missing) {
    failed++;
    console.error(`${browser}: ${what} ${k} is missing`);
  }
  for (const [name, svgs] of Object.entries(renders)) {
    const got = hash(svgs);
    if (got !== snapshot[name]) {
      failed++;
      console.error(
        `${browser}: ${what} ${name} is ${got}, expected ${snapshot[name]}`,
      );
    }
  }
  console.log(`${browser}: ${Object.keys(renders).length} ${what} checked`);
};
for (const type of [chromium, firefox, webkit]) {
  const browser = await type.launch();
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle });
  const patterns = await page.evaluate(() => window.renderPatterns());
  const drawn = await page.evaluate(
    ([c, f]) => window.renderDrawings(c, f),
    [configs, fonts64],
  );
  const listed = await page.evaluate(
    ([c, r, f]) => window.changesSince(c, r, f),
    [configs.records, records, fonts64],
  );
  const sums = await page.evaluate(() => window.checksums());
  const shared = await page.evaluate(() => window.sharedPaths());
  const paths = await page.evaluate(() => window.pathChecksums());
  const perturbs = await page.evaluate(() => window.renderPerturbed());
  const inks = (await page.evaluate(() => window.multiplied())).flat();
  const faded = await page.evaluate(() => window.fadedFlat());
  const pieces = await page.evaluate(() => window.clippedPieces());
  const cuts = await page.evaluate(() => window.seams());
  const small = await page.evaluate(() => window.smallPictures());
  const measured = await page.evaluate((w) => window.toDarkness(w), wasm64);
  await browser.close();
  if (measured) {
    failed++;
    console.error(
      `${type.name()}: toDarkness gave ${JSON.stringify(measured)}`,
    );
  } else console.log(`${type.name()}: toDarkness gives the pinned numbers`);
  for (const [name, squares] of Object.entries(small)) {
    if (!squares.length) continue;
    const most = MAY_CHANGE[`${type.name()}: ${name}`] ?? 0;
    if (squares.length > most) failed++;
    const places = squares.slice(0, 10).map(({ at, by }) => `${at} by ${by}`);
    console.error(
      `${type.name()}: ${name} written small changes ${squares.length} squares of the picture, of ${most} allowed: ${places.join("; ")}`,
    );
  }
  console.log(
    `${type.name()}: ${Object.keys(small).length} drawings written small checked`,
  );
  compare(type.name(), "perturbs", perturbs, perturbSnapshot);
  const flat = inks.filter(({ colour, got }) =>
    colour.some((c, i) => Math.abs(c - got[i]) > 3),
  );
  failed += flat.length;
  for (const { at, colour, got } of flat)
    console.error(
      `${type.name()}: a bent drawing is ${got} at ${at}, expected ${colour}`,
    );
  if (!flat.length)
    console.log(
      `${type.name()}: ink multiplies inside a bend, and holes that meet are cut`,
    );
  // the pixels that stray most are listed: builds of one browser smooth edges differently
  const said = ({ bare, barest, twice, darkest }) =>
    `bare ${bare.toFixed(2)} at ${barest}, twice ${twice.toFixed(2)} at ${darkest}`;
  const seams = faded.filter(({ well }) => !well);
  failed += seams.length;
  for (const { name, drawn, faulty, well } of faded)
    if (!well || name.startsWith("ground"))
      (well ? console.log : console.error)(
        `${type.name()}: ${name}: ${said(drawn)}; faulty: ${said(faulty)}`,
      );
  if (!seams.length)
    console.log(`${type.name()}: faded colours meet inside a bend`);
  const apart = pieces.filter(({ well }) => !well);
  failed += apart.length;
  const lineOf = ({ line, bare, barest }) =>
    `${line.toFixed(2)}, at most ${bare.toFixed(3)} at ${barest}`;
  for (const { name, drawn, lined, well } of pieces)
    (well ? console.log : console.error)(
      `${type.name()}: ${name}: line between ${lineOf(drawn)}; faulty: ${lineOf(lined)}`,
    );
  if (!apart.length)
    console.log(`${type.name()}: clipped pieces meet inside a bend`);
  const lined = cuts.filter(({ far }) => far.some((n) => n > 16));
  failed += lined.length;
  for (const { name, far } of lined)
    console.error(
      `${type.name()}: ${name}: pieces meet with a line, ${far.join(" and ")} of 255`,
    );
  if (!lined.length)
    console.log(`${type.name()}: the pieces of a cut meet without a line`);
  compare(type.name(), "patterns", patterns, catalogueSnapshot);
  compare(type.name(), "layouts", drawn, drawSnapshot);
  compare(type.name(), "sums", sums, CHECKSUMS, (checksum) => checksum);
  compare(type.name(), "shared paths", shared, SHARED, (sum) => sum);
  compare(type.name(), "moved paths", paths, PATHS, (checksum) => checksum);
  if (
    listed.items.length ||
    Object.values(listed.fixed).some((list) => list.length)
  ) {
    failed++;
    console.error(
      `${type.name()}: changesSince against moquette 0.3.0 listed ${JSON.stringify(listed)}`,
    );
  } else
    console.log(
      `${type.name()}: changesSince against moquette 0.3.0 listed nothing`,
    );
}
if (failed) process.exit(1);
