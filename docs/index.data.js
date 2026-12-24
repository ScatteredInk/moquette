// The home page: the wordmark, the four use cases, and one record followed from its look to its drawn sleeve and disc.
import { artify, svgOf, lib, run } from "./.vitepress/render.js";
import { readFileSync } from "node:fs";
import { wordmark } from "./.vitepress/wordmark.js";
import {
  records,
  books,
  posts,
  mark as siteMark,
  concerts,
  howItWorks,
  generatorDiagram,
  seriesDiagram,
  changesDiagram,
  annotatedDesign,
} from "./.vitepress/cases.js";

// the grammar at work, as steps: an action, the code that does it, and what it gives. Each step's picture is built by
// running its code, so the code shown is the code that draws it; "…" stands for the previous step's shape.
function grammar() {
  const { layers, ground, split, over, solid } = lib;
  const CODE = {
    shape: "shape('star(8,2)', {\n  colour: 'base',\n  size: 0.8,\n})",
    lattice: "repeat(\n  { lattice: 'square',\n    across: 3 },\n  …,\n)",
    vary: "colour: cycleBy(\n  'checker',\n  'base', 'c')",
    layout: "fill('main')",
  };
  // the parts of the varied star the vary step doesn't show
  const star = (opts) => lib.shape("star(8,2)", opts);
  const varied = layers(
    ground("b"),
    run(CODE.lattice.replace("…", "star"), {
      star: star({
        ...run(`({ ${CODE.vary} })`),
        rotate: lib.cycleBy("row", 0, 22.5),
        size: lib.cycleBy("column", 0.9, 0.62),
      }),
    }),
  );
  const steps = [
    ["Choose a shape", CODE.shape, layers(ground("b"), run(CODE.shape))],
    [
      "Repeat in a lattice",
      CODE.lattice,
      layers(
        ground("b"),
        run(CODE.lattice.replace("…", "star"), {
          star: star({ colour: "base" }),
        }),
      ),
    ],
    ["Vary by cell", CODE.vary, varied],
  ].map(([action, code, pattern], i) => ({
    action,
    code,
    svg: svgOf(pattern, 160, 160, { seed: `grammar-${i}` }),
  }));
  const main = run(CODE.layout);
  const gen = lib.createGenerator({
    palette: {
      colours: {
        navy: "#22356b",
        amber: "#e9a23b",
        cream: "#f3ecdc",
        red: "#d9452b",
        sky: "#7fa7c9",
        coal: "#14161b",
      },
    },
    roles: { base: {}, a: {}, b: {}, c: {}, ink: "#14161b" },
    patterns: { stars: varied },
    layouts: {
      card: split(
        "y",
        [
          [
            0.74,
            over(solid("a"), lib.cutout({ shape: "circle", size: 0.84 }, main)),
          ],
          ["*", main],
        ],
        { rule: 3 },
      ),
    },
    sizes: { card: [160, 160] },
  });
  // the item's stored design: navy, with amber, cream and red, the grammar's colours
  const item = {
    id: "grammar",
    design: {
      colours: { base: "navy", a: "amber", b: "cream", c: "red" },
      patterns: { main: "stars" },
      seed: 77207,
    },
  };
  steps.push({
    action: "Place in a layout",
    code: CODE.layout,
    svg: gen
      .draw(item, "card", { id: "grammar-layout" })
      .svg.replace(/ width="[\d.]+" height="[\d.]+"/, ""),
  });
  return steps;
}

// where it runs: each runtime's mark, inlined so it takes the text colour
const RUNTIMES = [
  ["nodedotjs", "Node.js"],
  ["bun", "Bun"],
  ["deno", "Deno"],
  ["browser", "browsers"],
  ["terminal", "command line"],
].map(([file, name]) => ({
  name,
  svg: readFileSync(
    new URL(`./.vitepress/logos/${file}.svg`, import.meta.url),
    "utf8",
  )
    .trim()
    .replace("<svg ", '<svg aria-hidden="true" fill="currentColor" '),
}));

export default {
  load() {
    return {
      mark: wordmark({ id: "hero" }),
      ...artify({
        records: records(),
        books: books(),
        posts: posts(),
        concerts: concerts(["poster", "handout", "ticket"]),
        how: {
          ...howItWorks(),
          generator: generatorDiagram(),
          generatorTall: generatorDiagram({ tall: true }),
          annotated: annotatedDesign(),
          series: seriesDiagram(),
          seriesTall: seriesDiagram({ tall: true }),
          changes: changesDiagram(),
          changesTall: changesDiagram({ tall: true }),
        },
        grammar: grammar(),
      }),
      siteMark: siteMark(),
      runtimes: RUNTIMES,
      enjoy: artify(wordmark({ word: "ENJOY!", seed: "enjoy", id: "enjoy" })),
    }; // the stored letters, chosen to read on the ink ground
  },
};
