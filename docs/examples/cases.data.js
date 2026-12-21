// The use-case examples pages: each set, its config's source, and the code that draws it.
import {
  exampleSource,
  highlight,
  artify,
  loadExample,
  lib,
  fluid,
  designsOf,
} from "../.vitepress/render.js";
import {
  records,
  pictures,
  books,
  posts,
  mark,
  concerts,
  BOOKS,
} from "../.vitepress/cases.js";
import { pathData, mul, translate, scale } from "../../src/geometry.js";

// Excerpts of a config for the examples pages: JSON as in the file, with short values kept on one line and the parts
// left out shown as …
const CUT = Symbol("cut");
function inline(v) {
  if (v === CUT) return "…";
  if (Array.isArray(v)) return `[${v.map(inline).join(", ")}]`;
  if (v && typeof v === "object")
    return `{ ${Object.entries(v)
      .map(([k, x]) => (k === "…" ? "…" : `${JSON.stringify(k)}: ${inline(x)}`))
      .join(", ")} }`;
  return JSON.stringify(v);
}
function excerpt(v, indent = "") {
  const one = inline(v);
  if (
    one.length + indent.length <= 84 ||
    v === CUT ||
    !v ||
    typeof v !== "object"
  )
    return one;
  const next = `${indent}  `;
  if (Array.isArray(v))
    return `[\n${v.map((x) => next + excerpt(x, next)).join(",\n")}\n${indent}]`;
  return `{\n${Object.entries(v)
    .map(
      ([k, x]) =>
        next + (k === "…" ? "…" : `${JSON.stringify(k)}: ${excerpt(x, next)}`),
    )
    .join(",\n")}\n${indent}}`;
}
const json = (v) => highlight(excerpt(v), "json");

/** the Records page's walk through its config: each part of the look with the lines that make it */
async function recordsParts() {
  const config = loadExample("records"),
    raw = JSON.parse(exampleSource("records"));
  const gen = lib.createGenerator(config);
  // the sleeve's right-hand layout, with the text inside its box left out
  const right = structuredClone(raw.layouts.sleeve.right);
  right.parts[1][1].parts[1][1].children[1].child = CUT;
  const disc = structuredClone(raw.layouts.disc);
  disc.children = disc.children
    .map((c) => (c.type === "box" ? CUT : c))
    .filter((c, i, a) => c !== CUT || a[i - 1] !== CUT);
  const picture = structuredClone(raw.layouts.picture);
  picture.children = picture.children
    .map((c) => (c.type === "box" ? CUT : c))
    .filter((c, i, a) => c !== CUT || a[i - 1] !== CUT);
  const titleNode =
    raw.layouts.sleeve.right.parts[1][1].parts[1][1].children[1].child
      .parts[0][1];
  // one pattern drawn for three releases: what once() and pick() vary
  const swatchGen = lib.createGenerator({
    ...config,
    layouts: { swatch: lib.fill("primary") },
    sizes: { swatch: [160, 160] },
  });
  // three releases whose fans differ, chosen from a run: two start from different corners, and the counts differ
  const fanOf = (d, i) =>
    fluid(
      swatchGen.draw(
        {
          id: `fan-${i}`,
          design: { ...d, layouts: undefined, patterns: { primary: "fan" } },
        },
        "swatch",
        { id: `rp-fan-${i}` },
      ).svg,
    );
  const runFans = designsOf(gen, [
    "Heat Wave",
    "Cold Snap",
    "Night Bus",
    "Sunday Best",
    "Brick Lane",
    "Last Orders",
    "Slow Burn",
    "Open Late",
    "Late Shift",
    "Blue Hour",
  ]).map((d, i) => {
    const svg = fanOf(d, i);
    return {
      svg,
      corner: /fill="#[0-9a-f]+"\/><path d="M(\d+) /.exec(svg)?.[1],
      rays: (svg.match(/<path /g) || []).length,
    };
  });
  const fan = [];
  for (const f of runFans)
    if (
      fan.length < 3 &&
      !fan.some((g) => g.corner === f.corner && g.rays === f.rays) &&
      (fan.length < 2 ||
        fan.some((g) => g.corner !== f.corner) ||
        f.corner !== fan[0].corner)
    )
      fan.push(f);
  const fanSvgs = fan.map((f) => f.svg);
  return {
    sleeve: await json({ sleeve: { right, left: CUT } }),
    disc: await json({ disc }),
    picture: await json({ picture }),
    text: await json({ fonts: raw.fonts, "…": CUT, text: titleNode }),
    draw: await highlight(
      "const item = {\n  id: 'for-auntie-lorna',\n  text: { title: 'For Auntie Lorna', artist: 'Winston Abara Quintet' },\n  design,\n};\ngen.draw(item, 'sleeve'); // at the look's sizes.sleeve, 600 × 600",
    ),
    fan: await json({ patterns: { fan: raw.patterns.fan, "…": CUT } }),
    fanPics: fanSvgs,
    slots: await json({ slots: raw.slots }),
    palette: await json({
      palette: {
        colours: {
          burnt: raw.palette.colours.burnt,
          mustard: raw.palette.colours.mustard,
          "…": CUT,
        },
        loud: raw.palette.loud,
        ink: raw.palette.ink,
        fixed: raw.palette.fixed,
      },
    }),
  };
}

const CODE = {
  records: `import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont, parseCollection } from 'moquette';

const look = JSON.parse(await readFile('examples/records.json', 'utf8'));
look.fonts.anton = loadFont(await readFile('examples/fonts/Anton-Regular.ttf'));
const gen = createGenerator(look);

// each item: { id, text: { title, artist }, content, design }
const collection = parseCollection(await readFile('examples/records.collection.json', 'utf8'));
// an item's photo is a path beside the collection: { photo: 'photos/botany-bay-1965.jpg' }
const images = (path) => readFileSync(\`examples/\${path}\`);
for (const item of gen.compose(collection).collection) {
  const sleeve = gen.draw(item, 'sleeve').svg; // at the look's sizes
  const disc = gen.draw(item, 'disc').svg;
  const picture = gen.draw(item, 'picture', { images }).svg;
}`,
  books: `import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont, parseCollection } from 'moquette';

const look = JSON.parse(await readFile('examples/books.json', 'utf8'));
look.fonts.gloock = loadFont(await readFile('examples/fonts/Gloock-Regular.ttf'));
const gen = createGenerator(look);

// each item: { id, text: { title, author }, design }
const collection = parseCollection(await readFile('examples/books.collection.json', 'utf8'));
for (const item of gen.compose(collection).collection) {
  const cover = gen.draw(item, 'cover').svg; // at the look's sizes
  const spine = gen.draw(item, 'spine').svg;
}`,
  socials: `import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont, parseCollection } from 'moquette';

const look = JSON.parse(await readFile('examples/socials.json', 'utf8'));
look.fonts.barlow = loadFont(await readFile('examples/fonts/Barlow-Black.ttf'));
const gen = createGenerator(look);

// each item: { id, text: { title, site }, content: { photo }, params: { photo }, design }
const collection = parseCollection(await readFile('examples/socials.collection.json', 'utf8'));
for (const item of gen.compose(collection).collection) {
  const formats = Object.fromEntries(['card', 'square', 'story', 'banner'].map((format) => [format, gen.draw(item, format).svg]));
}`,
  concerts: `import { readFile } from 'node:fs/promises';
import { createGenerator, loadFont, parseCollection } from 'moquette';

const look = JSON.parse(await readFile('examples/concerts.json', 'utf8'));
// the fonts are variable: each is drawn at the instance the look names
for (const [name, { path, variation }] of Object.entries(look.fonts)) look.fonts[name] = loadFont(await readFile(\`examples/\${path}\`), { variation });
const gen = createGenerator(look);

// each item: { id, text, content: { photo }, design }; the handout's fourth work is optional, so a programme of three
// works leaves its slot empty
const collection = parseCollection(await readFile('examples/concerts.collection.json', 'utf8'));
for (const item of gen.compose(collection).collection) {
  const pieces = Object.fromEntries(Object.keys(look.sizes).map((piece) => [piece, gen.draw(item, piece).svg]));
}`,
};

/** the ant drawn filled in its unit box, with the box's grid */
function antInBox(ant) {
  const S = 240,
    m = mul(translate(S / 2, S / 2), scale(S * 0.8)),
    INK = "#3c3a36",
    GRID = "#d9d4c7";
  let g = "";
  for (let k = 1; k < 10; k++) {
    const x = S * 0.1 + k * S * 0.08;
    g += `<path d="M${x} ${S * 0.1}V${S * 0.9}M${S * 0.1} ${x}H${S * 0.9}" stroke="${GRID}" stroke-width=".6"/>`;
  }
  g += `<rect x="${S * 0.1}" y="${S * 0.1}" width="${S * 0.8}" height="${S * 0.8}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img">${g}<path d="${pathData(ant, m)}" fill="${INK}"/></svg>`;
}

/** shapes drawn filled in their unit box, with the box's grid */
function shapesInBox(shapes, colour = "#3c3a36") {
  const S = 240,
    m = mul(translate(S / 2, S / 2), scale(S * 0.8)),
    GRID = "#d9d4c7";
  let g = "";
  for (let k = 1; k < 10; k++) {
    const x = S * 0.1 + k * S * 0.08;
    g += `<path d="M${x} ${S * 0.1}V${S * 0.9}M${S * 0.1} ${x}H${S * 0.9}" stroke="${GRID}" stroke-width=".6"/>`;
  }
  g += `<rect x="${S * 0.1}" y="${S * 0.1}" width="${S * 0.8}" height="${S * 0.8}" fill="none" stroke="#3c3a36" stroke-width="1" stroke-dasharray="3 3"/>`;
  return Object.entries(shapes).map(([name, cmds]) => ({
    name,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img">${g}<path d="${pathData(cmds, m)}" fill="${colour}"/></svg>`,
  }));
}

/** the Socials page's walk through its config */
async function socialsParts() {
  const config = loadExample("socials"),
    raw = JSON.parse(exampleSource("socials"));
  const gen = lib.createGenerator(config);
  const card = structuredClone(raw.layouts.card);
  const tagBox = card.children.find((c) => c.type === "box"),
    tag = structuredClone(tagBox.child);
  tagBox.child = CUT;
  const photo = raw.layouts.card.children.find((c) => c.type === "cutout");
  // the route pattern drawn for three posts
  const swatchGen = lib.createGenerator({
    ...config,
    layouts: { swatch: lib.fill("primary") },
    sizes: { swatch: [160, 160] },
  });
  const route = designsOf(gen, ["Crimp", "Sloper", "Pinch", "Dyno"])
    .slice(0, 3)
    .map((d, i) =>
      fluid(
        swatchGen.draw(
          {
            id: `route-${i}`,
            design: { ...d, patterns: { ...d.patterns, primary: "route" } },
          },
          "swatch",
          { id: `sp-route-${i}` },
        ).svg,
      ),
    );
  const { crimp, sloper, pinch } = raw.userShapes;
  return {
    card: await json({ card }),
    tag: await json({ tag }),
    mark: await json({ mark: raw.layouts.mark }),
    holds: await json({
      userShapes: { crimp, sloper: CUT, pinch: CUT, tile: CUT },
    }),
    holdPics: shapesInBox({ crimp, sloper, pinch }),
    route: await json({ patterns: { route: raw.patterns.route, "…": CUT } }),
    routePics: route,
    photo: await json({ cutout: photo }),
    palette: await json({
      palette: {
        colours: {
          blue: raw.palette.colours.blue,
          pink: raw.palette.colours.pink,
          "…": CUT,
        },
        loud: raw.palette.loud,
        ink: raw.palette.ink,
        fixed: raw.palette.fixed,
      },
      rules: raw.rules,
      slots: raw.slots,
    }),
  };
}

/** the Concerts page's walk through its config */
async function concertsParts() {
  const config = loadExample("concerts"),
    raw = JSON.parse(exampleSource("concerts"));
  const L = raw.layouts;
  // each layout with most of its text boxes left out: the structure, and one text box to show how text is placed
  const trim = (layout, keep) => ({
    ...layout,
    children: [...layout.children.slice(0, keep), CUT],
  });
  const photo = L.poster.children[1].child.children[1];
  // the notation patterns, each drawn in one concert's ink and stock
  const swatchGen = lib.createGenerator({
    ...config,
    layouts: { swatch: lib.fill("primary") },
    sizes: { swatch: [200, 126] },
  });
  const d = {
    base: "prussian",
    accents: ["sky"],
    patterns: { primary: "stave" },
    seed: 408479,
  };
  const notation = raw.slots.primary.map((name, i) => ({
    name,
    svg: fluid(
      swatchGen.draw(
        {
          id: name,
          design: { ...d, patterns: { ...d.patterns, primary: name } },
        },
        "swatch",
        { id: `cp-${i}` },
      ).svg,
    ),
  }));
  return {
    poster: await json({ poster: trim(L.poster, 3) }),
    handout: await json({ handout: trim(L.handout, 3) }),
    ticket: await json({ ticket: trim(L.ticket, 3) }),
    photo: await json({ windows: raw.windows, "…": CUT, cutout: photo }),
    metre: await json({ patterns: { metre: raw.patterns.metre, "…": CUT } }),
    notation,
    palette: await json({
      accents: raw.accents,
      palette: {
        colours: {
          oxblood: raw.palette.colours.oxblood,
          prussian: raw.palette.colours.prussian,
          "…": CUT,
          bone: raw.palette.colours.bone,
          mint: raw.palette.colours.mint,
        },
        loud: raw.palette.loud,
        fixed: raw.palette.fixed,
      },
      rules: raw.rules,
    }),
    fonts: await json({ fonts: raw.fonts }),
  };
}

/** the Books page's walk through its config */
async function booksParts() {
  const config = loadExample("books"),
    raw = JSON.parse(exampleSource("books"));
  const gen = lib.createGenerator(config);
  // the cover with its text boxes left out, and the spine's text nodes left out
  const cover = structuredClone(raw.layouts.cover);
  cover.children = cover.children
    .map((c) => (c.type === "box" ? CUT : c))
    .filter((c, i, a) => c !== CUT || a[i - 1] !== CUT);
  const titleBox = raw.layouts.cover.children.find((c) => c.type === "box");
  // moire drawn for three books: the second ring system's centre is picked per design
  const swatchGen = lib.createGenerator({
    ...config,
    layouts: { swatch: lib.fill("primary") },
    sizes: { swatch: [160, 160] },
  });
  const moire = designsOf(gen, ["Heat", "Signal", "Common Ground", "Feedback"])
    .slice(0, 3)
    .map((d, i) =>
      fluid(
        swatchGen.draw(
          {
            id: `moire-${i}`,
            design: { ...d, patterns: { primary: "moire" } },
          },
          "swatch",
          { id: `bp-moire-${i}` },
        ).svg,
      ),
    );
  const ant = raw.userShapes.ant;
  return {
    cover: await json({ cover }),
    spine: await json({ spine: raw.layouts.spine }),
    title: await json({ fonts: raw.fonts, "…": CUT, box: titleBox }),
    palette: await json({
      accents: raw.accents,
      palette: {
        colours: {
          blue: raw.palette.colours.blue,
          federal: raw.palette.colours.federal,
          "…": CUT,
        },
        loud: raw.palette.loud,
        ink: raw.palette.ink,
        fixed: raw.palette.fixed,
      },
      rules: raw.rules,
    }),
    moire: await json({ patterns: { moire: raw.patterns.moire, "…": CUT } }),
    moirePics: moire,
    targets: await json({
      patterns: {
        targets: raw.patterns.targets,
        "target-cell": raw.patterns["target-cell"],
        "…": CUT,
      },
    }),
    ant: await json({ userShapes: { ant: [...ant.slice(0, 4), CUT] } }),
    antInBox: antInBox(ant),
    // the tote bag for the last book shown (two inks: federal and orange)
    tote: (() => {
      const { text, design } = BOOKS.at(-1);
      return fluid(
        gen.draw({ id: text.title, design }, "tote", { id: "bp-tote" }).svg,
      );
    })(),
  };
}

export default {
  async load() {
    // each example's config, highlighted, and the code that draws it, by the config's name
    const config = {},
      code = {};
    for (const name of ["records", "books", "socials", "concerts"]) {
      config[name] = await highlight(exampleSource(name).trim(), "json");
      code[name] = await highlight(CODE[name]);
    }
    const parts = await recordsParts(),
      bookParts = await booksParts(),
      socialParts = await socialsParts(),
      concertParts = await concertsParts();
    return {
      ...artify({
        records: records(),
        pictures: pictures(),
        books: books(),
        posts: posts(),
        season: concerts(),
        recordsPics: { fan: parts.fanPics },
        booksPics: {
          moire: bookParts.moirePics,
          ant: bookParts.antInBox,
          tote: bookParts.tote,
        },
        socialsPics: {
          holds: socialParts.holdPics,
          route: socialParts.routePics,
        },
        notation: concertParts.notation,
      }),
      mark: mark(),
      recordsParts: parts,
      booksParts: bookParts,
      socialsParts: socialParts,
      concertsParts: concertParts,
      config,
      code,
    };
  },
};
