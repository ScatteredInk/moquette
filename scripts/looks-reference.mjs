// Writes docs/reference/looks.md (npm run reference): everything a look can contain, from the JSDoc typedefs in src/types.js,
// read with the TypeScript compiler, and the defaults, from src/defaults.js. The page's text is the typedefs' descriptions;
// this script adds only headings, tables, readable types, the links below and the hand-written parts in
// scripts/looks-reference.md. test/looks-reference.test.js checks the typedefs against the validator's tables and the
// committed page against this output.
// Usage: node scripts/looks-reference.mjs [file]   (default: docs/reference/looks.md)

import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { DEFAULTS } from "../src/defaults.js";
import {
  ARITHMETIC,
  EACH,
  MOVES,
  PERTURBATIONS,
  RELIEFS,
} from "../src/perturbations.js";

const root = fileURLToPath(new URL("..", import.meta.url));

// the guide's section for each entry, as links relative to docs/reference/
const GUIDE = {
  look: ["Concepts", "../guide/concepts.html#generator"],
  palette: [
    ["Palette", "../guide/colour.html#palette"],
    [
      "A look without a palette",
      "../guide/concepts.html#a-look-without-a-palette",
    ],
  ],
  layouts: ["Layouts", "../guide/layouts.html"],
  patterns: ["Adding your own", "../guide/patterns.html#adding-your-own"],
  perturbations: [
    "Writing your own",
    "../guide/perturbations.html#writing-your-own",
  ],
  motifs: ["Patterns", "../guide/concepts.html#patterns"],
  windows: ["Using a shape", "shapes.html#using-a-shape"],
  fonts: ["Text", "../guide/layouts.html#text"],
  slots: ["Slots", "../guide/layouts.html#slots"],
  userShapes: ["Your own shapes", "shapes.html#your-own-shapes"],
  roles: ["Roles", "../guide/colour.html#roles"],
  spread: ["Spread", "../guide/designs.html#spread"],
  sizes: ["Size", "../guide/drawing.html#size"],
  fixed: ["Fixed designs", "../guide/layouts.html#fixed-designs"],
  variants: ["Variants", "../guide/variants.html"],
  defaultVariant: ["Variants", "../guide/variants.html#the-item-s-variant"],
  choices: ["Named choices", "../guide/choices.html"],
  moquette: ["The look's version", "../guide/designs.html#the-look-s-version"],
  colourSlots: ["Colour slots", "../guide/colour.html#roles"],
  builtShapes: ["Built shapes", "shapes.html#built-shapes"],
  patternNodes: ["Patterns", "../guide/patterns.html"],
  layoutNodes: ["Nodes", "../guide/layouts.html#nodes"],
  regions: ["Regions", "../guide/patterns.html#regions"],
  values: ["Values", "../guide/patterns.html#values"],
  ground: ["Paint nodes", "../guide/patterns.html#paint-nodes"],
  shape: ["Paint nodes", "../guide/patterns.html#paint-nodes"],
  line: ["Paint nodes", "../guide/patterns.html#paint-nodes"],
  layers: ["Paint nodes", "../guide/patterns.html#paint-nodes"],
  repeat: [
    "Repetition",
    "../guide/patterns.html#repetition-lattice-×-symmetry",
  ],
  concentric: [
    "Other repetition and frames",
    "../guide/patterns.html#other-repetition-and-frames",
  ],
  rays: [
    "Other repetition and frames",
    "../guide/patterns.html#other-repetition-and-frames",
  ],
  turn: [
    "Other repetition and frames",
    "../guide/patterns.html#other-repetition-and-frames",
  ],
  skew: [
    "Other repetition and frames",
    "../guide/patterns.html#other-repetition-and-frames",
  ],
  subdivide: ["Recursion", "../guide/patterns.html#recursion"],
  ref: ["Recursion", "../guide/patterns.html#recursion"],
  perturb: ["Perturbations", "../guide/perturbations.html"],
  split: [
    "A region sized by its text",
    "../guide/layouts.html#a-region-sized-by-its-text",
  ],
  fill: [
    ["A grid over a region", "../guide/layouts.html#a-grid-over-a-region"],
    ["Strips", "../guide/patterns.html#strips"],
  ],
  solid: ["Nodes", "../guide/layouts.html#nodes"],
  over: ["Nodes", "../guide/layouts.html#nodes"],
  around: [
    "Patterns that part round a cutout",
    "../guide/layouts.html#patterns-that-part-round-a-cutout",
  ],
  edge: ["Nodes", "../guide/layouts.html#nodes"],
  cutout: [
    ["Placing a cutout", "../guide/cutouts.html#placing-a-cutout"],
    [
      "A cutout sized by its text",
      "../guide/cutouts.html#a-cutout-sized-by-its-text",
    ],
    ["Cutout content", "../guide/cutouts.html#cutout-content"],
  ],
  panels: ["Nodes", "../guide/layouts.html#nodes"],
  border: ["Borders", "../guide/layouts.html#borders"],
  anchor: ["Anchors", "../guide/layouts.html#anchors"],
  text: [
    ["Text", "../guide/layouts.html#text"],
    [
      "Text that fills its region",
      "../guide/layouts.html#text-that-fills-its-region",
    ],
  ],
  box: ["Nodes", "../guide/layouts.html#nodes"],
  cycle: ["Values", "../guide/patterns.html#values"],
  pick: ["Values", "../guide/patterns.html#values"],
  range: ["Values", "../guide/patterns.html#values"],
  chance: ["Values", "../guide/patterns.html#values"],
  step: ["Values", "../guide/patterns.html#values"],
  once: ["Values", "../guide/patterns.html#values"],
  shared: ["Values", "../guide/patterns.html#values"],
  among: ["Copies of a part", "shapes.html#copies-of-a-part"],
  param: ["Values", "../guide/patterns.html#values"],
  lookup: [
    "Choosing by an item's params",
    "../guide/layouts.html#choosing-by-an-item-s-params",
  ],
  byVariant: [
    "Drawing by variant",
    "../guide/variants.html#drawing-by-variant",
  ],
  byChoice: ["Drawing by choice", "../guide/choices.html#drawing-by-choice"],
  byContrast: [
    "Drawing by contrast",
    "../guide/colour.html#drawing-by-contrast",
  ],
  shapes: ["Shape library", "shapes.html"],
  parametric: ["Parametric shapes", "shapes.html#parametric-shapes"],
  builtInPatterns: ["Pattern library", "patterns.html"],
};

/** what each perturbation of the library does, and what its strength is */
const LIBRARY = {
  tine: [
    "drags the drawing along one line, less the farther from it",
    "how far the line itself is dragged, of the shorter side",
  ],
  comb: [
    "a row of tines; with `alternate`, every other one goes the other way",
    "as `tine`'s, for each",
  ],
  wave: [
    "slides the drawing from side to side",
    "the wave's height, of the shorter side",
  ],
  stir: ["turns the drawing about a circle", "degrees turned on the circle"],
  fisheye: [
    "swells the middle of a disc and squeezes its rim",
    "how much larger the very middle is: `.8` is 1.8 times",
  ],
  tilt: [
    "tips the page away at the top",
    "how fast size changes up the page, counted in the region's height",
  ],
  curls: [
    "a `stir` at every cell of a square lattice, turning by turns one way and the other",
    "as `stir`'s, for each",
  ],
  drift: [
    "carries the drawing along slow currents, different for each seed",
    "about how far the farthest point goes, of the shorter side",
  ],
  drop: [
    "opens a hole: the drawing parts round the outline of `shape`, which is cut out of it, and shows in it the pattern node `holds`, or with `false` what lies under the pattern",
    "how much of what lies under the outline is pushed out, from 0 to 1; the rest isn't drawn",
  ],
  sprinkle: [
    "a `drop` at every cell of a hexagonal lattice; `size` and `reach` are of a cell",
    "as `drop`'s, for each",
  ],
  wrap: [
    "rolls a strip of the drawing, `round` shorter sides long, round `at`, from a circle of radius `inner` outward; its ends meet at the angle `from`",
    "none: a table turns it off",
  ],
  engrave: [
    "prints an image of the item: each stripe, dot or line is thicker where the image is dark and thinner where it is light",
    "how much of the way each goes, from `0`, as drawn, to `1`",
  ],
  lift: [
    "raises the drawing where an image of the item is dark",
    "how far black is raised, of the shorter side",
  ],
  slices: [
    "cuts the drawing into strips along `along`, `spacing` wide, two of them meeting on the line through `at`, and slides each along itself by a random length of its own",
    "how far a strip is slid at most, either way, of the shorter side",
  ],
  rings: [
    "cuts the drawing into rings round `at`, `spacing` wide, and turns them by turns clockwise and the other way",
    "how many degrees each is turned",
  ],
  bookmatch: [
    "shows one half of the drawing, on the right hand of the line through `at` along `along`, and mirrors it in that line; the drawing is first turned round `at` by `turn` degrees",
    "it has none",
  ],
  kaleidoscope: [
    "shows one wedge of the drawing between `mirrors` lines through `at`, 1 to 24 of them, evenly spread, the first along `along`, and mirrors it in each; the drawing is first turned round `at` by `turn` degrees",
    "it has none",
  ],
};
/** what each move of a perturbation does */
const MOVE_DOES = {
  push: "slides the drawing in the direction `along` by the length `by`",
  swell:
    "slides the drawing away from `at` by the length `by`, or towards it below 0",
  twist: "turns the drawing round `at` by `by` degrees, clockwise",
  flow: "carries the drawing along the level lines of the relief `by`, farther where it is steeper, in `steps` steps (8 if left out)",
  hole: "pushes the drawing out from under the outline of `shape`, by as much of it as `by` says and as far as `reach` past it, cuts the outline out, and draws there what `holds` is, clipped to it",
  wrap: "rolls a strip of the drawing round `at`, in which the moves before it are made, as the library's `wrap` does; an option left out is as there",
  thicken:
    "makes each piece of the drawing thicker or thinner about its own middle, until ink covers from `lightest` of the paper, where `to` is 0, to `darkest`, where it is 1",
  slip: "cuts the drawing into strips along `along`, `spacing` wide, two of them meeting on the line through `at`, and slides each along itself by the length `by`",
  spin: "cuts the drawing into rings round `at`, `spacing` wide, and turns each round `at` by `by` degrees, clockwise",
  reflect:
    "turns the drawing round `at` by `turn` degrees (0 if left out), and mirrors it in `mirrors` lines through `at`, evenly spread, the first along `along`: the wedge on the right hand of that one is shown in every wedge",
  use: "makes the moves of another perturbation, `name`, with the `settings` that differ from its defaults",
  each: "makes its `moves` once for every cell of a lattice, whose region is then the cell; its other options are a `repeat`'s",
};
/** what each relief is at a point */
const RELIEF_IS = {
  beside:
    "how far the point is from the line through `at` that runs `along`: above 0 on the right hand, facing along it; with `whole`, as a fraction of the region's whole length across the line, not of its shorter side",
  distance:
    "how far the point is from `at` or, with `radius`, from the circle round it, below 0 inside",
  bump: "1 where `of` is 0, a half where it is `reach`, and never quite 0",
  dome: "1 where `of` is 0, and 0 from `reach` outward",
  teeth:
    "a tooth, 1 high, at every `spacing` of `of`, a quarter as high at `reach` from it; with `alternate`, every other one is below 0",
  wave: "0, 1, 0 and −1 over each `length` of `of`",
  ramp: "0 where `of` is up to `from`, 1 once it is `to`, and smooth between; `from` may be above `to`, and then it falls",
  darkness:
    "how dark the item's image `image` is, 0 at white and 1 at black, laid over the region; it needs the image's `darkness`",
  add: "the sum of the list `of`",
  subtract: "the first of the list `of`, less each of the others",
  multiply: "the product of the list `of`",
  divide: "the first of the list `of`, divided by each of the others",
  largest: "the largest of the list `of`",
  smallest: "the smallest of the list `of`",
};

// options every node of a kind takes (an anchor, which draws nothing, takes no opacity), and the American spellings of options, described once, not per node
export const COMMON = {
  pattern: ["when", "opacity", "key"],
  layout: ["anchor", "when", "opacity"],
};
export const ALIASES = ["color", "ruleColor"];

/** the program of the package's source, to read its typedefs and exports */
function program() {
  const { config } = ts.readConfigFile(
    join(root, "tsconfig.json"),
    ts.sys.readFile,
  );
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root, {
    noEmit: true,
  });
  const p = ts.createProgram(parsed.fileNames, parsed.options);
  return { p, checker: p.getTypeChecker() };
}

const text = (parts) =>
  ts.displayPartsToString(parts).replace(/\s+/g, " ").trim();

/**
 * The typedefs of src/types.js by name: each one's description and properties, in the order written, with the type as
 * written, whether it is optional, its description and the literal values its type allows (for choices).
 */
export function typedefs() {
  const { p, checker } = program();
  const file = p.getSourceFile(join(root, "src", "types.js"));
  const out = {};
  for (const sym of checker.getExportsOfModule(
    checker.getSymbolAtLocation(file),
  )) {
    const type = checker.getDeclaredTypeOfSymbol(sym);
    const decl = sym.declarations?.[0];
    out[sym.name] = {
      doc: text(sym.getDocumentationComment(checker)),
      type:
        decl && ts.isJSDocTypedefTag(decl) && decl.typeExpression
          ? decl.typeExpression.getText().replace(/^\{|\}$/g, "")
          : undefined,
      props: type.getProperties().map((prop) => {
        const decl = prop.declarations?.[0],
          t = checker.getTypeOfSymbol(prop),
          members = t.isUnion() ? t.types : [t];
        return {
          name: prop.name,
          optional: !!(prop.flags & ts.SymbolFlags.Optional),
          type:
            decl && ts.isJSDocPropertyTag(decl) && decl.typeExpression
              ? decl.typeExpression.type.getText()
              : checker.typeToString(t),
          readable:
            decl && ts.isJSDocPropertyTag(decl) && decl.typeExpression
              ? readable(decl.typeExpression.type)
              : checker.typeToString(t),
          doc: text(prop.getDocumentationComment(checker)),
          literals: members
            .filter((m) => m.isStringLiteral() || m.isNumberLiteral())
            .map((m) => m.value),
          valueNode: members.some((m) => m.aliasSymbol?.name === "ValueNode"),
        };
      }),
    };
  }
  return out;
}

const link = (key) => {
  if (!GUIDE[key])
    throw new Error(
      `scripts/looks-reference.mjs: GUIDE has no entry for "${key}"; add the guide section that explains it`,
    );
  const links = Array.isArray(GUIDE[key][0]) ? GUIDE[key] : [GUIDE[key]];
  const all = links.map(([text, href]) => `[${text}](${href})`);
  return [all.slice(0, -1).join(", "), all.at(-1)]
    .filter(Boolean)
    .join(" and ");
};
const explained = (key) => `Explained in ${link(key)}.`;
/** a description ending with a full stop, so a link can follow it */
const full = (doc) => (!doc || /[.]$/.test(doc) ? doc : `${doc}.`);

/** a default as the page writes it: `.5`, `'ink'`, `[.5, .5]`, `{ 0: 3 }` */
export function written(x) {
  if (typeof x === "number") return String(x).replace(/^(-?)0\./, "$1.");
  if (typeof x === "string") return `'${x}'`;
  if (Array.isArray(x)) return `[${x.map(written).join(", ")}]`;
  if (x && typeof x === "object")
    return `{ ${Object.entries(x)
      .map(([k, v]) => `${k}: ${written(v)}`)
      .join(", ")} }`;
  return String(x);
}

// the words for the look's own types
const NAMED = {
  ColourSlot: "colour slot",
  Point: "point `[x, y]`",
  RegionChild:
    "pattern node, layout node, lookup, byVariant, byChoice or byContrast",
  LayoutNode: "layout node",
  PatternNode: "pattern node",
  MoveNode: "move",
  ValueNode: "value node",
  PlacedPattern: "`{ pattern, key }`",
  PerturbationSettings: "object",
  SplitPart: "`[size, child]` or `[size, child, { min }]`",
  Palette: "[palette](#palette)",
  ColourRole: "[role](#roles)",
  ShapeCommands: "path commands",
  BuiltShape: "built shape",
  ShapePart: "part",
  Design: "design",
  Font: "font from `loadFont`",
  UserShapes: "[object](#usershapes)",
  VariantPalette: "object, below",
};
// types too long to read as code, in words
const WORDS = {
  "[Value<number>, Value<number>] | Value<[number, number]>":
    "point `[x, y]`, or a value",
  "Value<number | [number, number]>": "number or `[least, most]`, or a value",
  "Value<number | [number, number]> | [Value<number>, Value<number>]":
    "number or `[w, h]`, or a value",
  "Value<[number, number]> | [Value<number>, Value<number>]":
    "`[columns, rows]`, or a value",
  "Value<number | [number, number]> | [Value<number>, Value<number>] | 'auto'":
    "number or `[w, h]`, or a value; or `'auto'`",
  "Value<Array<string | string[] | { darkFirst: string[] }> | false | null>":
    "list of two or more colour slots, `{ darkFirst: [slots] }` or a list of slots, or a value",
};

// the path commands of a shape; docs/reference/shapes.md gives the same table (test/looks-reference.test.js checks it)
export const SHAPE_COMMANDS = [
  "| command | draws |",
  "|---|---|",
  "| `['M', x, y]` | starts an outline at (x, y) |",
  "| `['L', x, y]` | a straight line to (x, y) |",
  "| `['A', r, large, sweep, x, y]` | a circular arc of radius r to (x, y): `large` 1 takes the longer of the two arcs, 0 the shorter; `sweep` 1 runs clockwise, 0 anticlockwise |",
  "| `['C', x1, y1, x2, y2, x, y]` | a cubic curve to (x, y), pulled towards (x1, y1), then (x2, y2) |",
  "| `['Q', x1, y1, x, y]` | a quadratic curve to (x, y), pulled towards (x1, y1) |",
  "| `['Z']` | closes the outline |",
].join("\n");
const KEYWORDS = {
  [ts.SyntaxKind.NumberKeyword]: "number",
  [ts.SyntaxKind.StringKeyword]: "string",
  [ts.SyntaxKind.BooleanKeyword]: "`true` or `false`",
  [ts.SyntaxKind.AnyKeyword]: "any value",
};
/** a list of words joined with commas and a last "or" */
const or = (xs) =>
  xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`;

/**
 * A type as words: `'x'` or `'y'`, number, colour slot, list of string, name → string; `Value<T>` as T "or a value".
 * A type with no words of its own is written as it is.
 */
export function readable(node) {
  const code = () => `\`${node.getText().replace(/\s+/g, " ")}\``;
  const words = WORDS[node.getText().replace(/\s+/g, " ")];
  if (words) return words;
  if (ts.isParenthesizedTypeNode(node)) return readable(node.type);
  if (KEYWORDS[node.kind]) return KEYWORDS[node.kind];
  if (ts.isLiteralTypeNode(node)) return `\`${node.getText()}\``;
  if (ts.isUnionTypeNode(node)) {
    // a child's place: a layout node, or a table standing for one
    if (node.getText().replace(/\s+/g, "") === "LayoutNode|ValueNode")
      return "layout node, lookup, byVariant, byChoice or byContrast";
    if (
      node.getText().replace(/\s+/g, "") ===
      "FillNode|LayoutPerturbNode|ValueNode"
    )
      return "fill, perturb, lookup, byVariant, byChoice or byContrast";
    const parts = node.types.map(readable);
    return parts.some((p) => p.includes(" or ")) ? code() : or(parts);
  }
  if (ts.isArrayTypeNode(node)) return `list of ${readable(node.elementType)}`;
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText(),
      args = node.typeArguments ?? [];
    if (name === "Value" && args.length === 1)
      return `${readable(args[0])}, or a value`;
    if (name === "Array" && args.length === 1)
      return `list of ${readable(args[0])}`;
    if (name === "Record" && args.length === 2) return "object";
    if (NAMED[name] && !args.length) return NAMED[name];
  }
  return code();
}

/** a table cell: one line, its pipes escaped; a backslash is refused, so no escape in a description is misread */
const cell = (x) => {
  if (x.includes("\\"))
    throw new Error(`a table cell can't hold a backslash: ${x}`);
  return x.replace(/\s+/g, " ").replace(/[\\|]/g, "\\$&").trim();
};

/**
 * A table of a typedef's properties, leaving out those named in `skip`: name, type, default (from `dflt`, or "required")
 * and what it does; `more` adds to a property's description
 */
function table(
  def,
  { skip = [], dflt = {}, head = "option", more = () => "" } = {},
) {
  const rows = def.props
    .filter((x) => !skip.includes(x.name))
    .map((x) =>
      [
        `\`${x.name}\``,
        x.readable,
        !x.optional
          ? "required"
          : Object.hasOwn(dflt, x.name)
            ? `\`${written(dflt[x.name])}\``
            : "",
        more(x) ? `${full(x.doc)}${more(x)}` : x.doc,
      ]
        .map(cell)
        .join(" | "),
    );
  if (!rows.length) return "";
  return [
    `| ${head} | type | default | what it does |`,
    "|---|---|---|---|",
    ...rows.map((r) => `| ${r} |`),
  ].join("\n");
}

/** the table of the library's perturbations */
function library() {
  const names = Object.keys(PERTURBATIONS);
  if (names.join() !== Object.keys(LIBRARY).join())
    throw new Error(
      `scripts/looks-reference.mjs: LIBRARY must describe ${names.join(", ")}`,
    );
  return [
    "| name | does | settings and defaults | strength is |",
    "|---|---|---|---|",
    ...names.map((name) => {
      const settings = Object.entries(PERTURBATIONS[name].settings)
        .map(([s, x]) => `\`${s}\` \`${written(x)}\``)
        .join(", ");
      const [does, strength] = LIBRARY[name];
      return `| ${[`\`${name}\``, does, settings, strength].map(cell).join(" | ")} |`;
    }),
  ].join("\n");
}

/**
 * the node typedef's name for a kind, e.g. ShapeNode for shape; `inLayout` for a layout node, as a perturb is another node
 * there
 */
export const nodeTypedef = (kind, inLayout = false) =>
  `${inLayout && kind === "perturb" ? "Layout" : ""}${kind[0].toUpperCase()}${kind.slice(1)}Node`;
/** the heading of a kind of node on the page */
export const nodeHeading = (kind, inLayout = false) =>
  `### \`${kind}\`${inLayout && kind === "perturb" ? " round a fill" : ""}`;
/** what an option of a move or a relief takes, in words */
const TAKEN = {
  varies: ({ relief }) => (relief ? "relief" : "number or relief"),
  place: () => "place",
  flag: () => "`true` or `false`",
  word: ({ words }) => or(words.map((w) => `\`'${w}'\``)),
  outline: () => "a setting that gives a shape's name",
  node: () => "a setting that gives a pattern node, or `false`",
  image: () => "an image's name",
  levels: ({ least, under }) =>
    `number, ${least} or more and less than ${written(under)}, or \`[white, black]\``,
  number: ({ plainly, piece, whole, ...bounds }) => {
    if (piece) return `number for each ${piece}`;
    const all = plainly ?? bounds,
      { above, least, most } = all,
      kind = (whole ?? all.whole) ? "whole number" : "number";
    if (least !== undefined && most !== undefined)
      return `${kind} from ${least} to ${written(most)}`;
    return `${kind}${above !== undefined ? ` above ${above}` : least !== undefined ? `, ${least} or more` : ""}${most !== undefined ? `, at most ${most}` : ""}`;
  },
};
/** the table of the moves, or of the reliefs, from the options each has and what each does */
function kinds(head, options, does) {
  if (Object.keys(options).join() !== Object.keys(does).join())
    throw new Error(
      `scripts/looks-reference.mjs: what each ${head} does must describe ${Object.keys(options).join(", ")}`,
    );
  return [
    `| ${head} | options | what it ${head === "move" ? "does" : "is"} |`,
    "|---|---|---|",
    ...Object.entries(options).map(([name, table]) => {
      const taken = Object.entries(table).map(([k, option]) =>
        typeof option === "string"
          ? `\`${k}\`: ${option}`
          : `\`${k}\`: ${TAKEN[option.kind](option)}${option.optional ? ", optional" : ""}`,
      );
      return `| ${[`[\`${name}\`](api/functions/${name}.html)`, taken.join("; "), does[name]].map(cell).join(" | ")} |`;
    }),
  ].join("\n");
}
/** the section on a look's own perturbations: the definition, its moves and its reliefs */
const definition = (def) =>
  [
    "### `perturbations`",
    "",
    `${def.doc} ${explained("perturbations")}`,
    "",
    table(def, { head: "key" }),
    "",
    "A move is `{ move: kind, … }`:",
    "",
    kinds(
      "move",
      {
        ...MOVES,
        use: { name: "a perturbation's name", settings: "object" },
        each: { ...EACH, moves: "list of moves" },
      },
      MOVE_DOES,
    ),
    "",
    "A relief is `{ relief: kind, … }`, a number worked out at each point of the drawing:",
    "",
    kinds(
      "relief",
      {
        ...RELIEFS,
        ...Object.fromEntries(
          ARITHMETIC.map((k) => [
            k,
            { of: "list of two or more numbers and reliefs" },
          ]),
        ),
      },
      RELIEF_IS,
    ),
  ].join("\n");

/** the constructors the package exports, by the kind of node or value they make, in src/index.js's order */
export async function constructors() {
  const moquette = await import(pathToFileURL(join(root, "src", "index.js")));
  const modules = await Promise.all(
    ["patterns.js", "layouts.js", "values.js"].map(
      (f) => import(pathToFileURL(join(root, "src", f))),
    ),
  );
  const out = {};
  for (const [name, f] of Object.entries(moquette)) {
    if (
      typeof f !== "function" ||
      !modules.some((m) => m[name] === f) ||
      f.length === undefined
    )
      continue;
    let made;
    try {
      made = f();
    } catch {
      continue;
    }
    const kind = made?.type ?? made?.value;
    if (typeof kind !== "string") continue;
    if (!out[kind]) out[kind] = [];
    out[kind].push(name);
  }
  return out;
}

/** the page, as markdown */
export async function page() {
  const defs = typedefs(),
    made = await constructors(),
    moquette = await import(pathToFileURL(join(root, "src", "index.js"))),
    { PATTERN_OPTIONS, LAYOUT_OPTIONS, VALUE_OPTIONS } = await import(
      pathToFileURL(join(root, "src", "validate.js"))
    );
  // a node's description, without the constructor it names: the page links the constructors
  const about = (doc) => doc.replace(/\s*Made by [^.]*\.\s*/, " ").trim();
  const node = (kind, common = [], inLayout = false) => {
    const def = defs[nodeTypedef(kind, inLayout)];
    const calls = (made[kind] ?? []).map(
      (f) => `[\`${f}()\`](api/functions/${f}.html)`,
    );
    return [
      nodeHeading(kind, inLayout),
      "",
      `${full(about(def.doc))}${calls.length ? ` In code: ${or(calls)}.` : ""} ${region(kind) && !inLayout ? `Explained in ${link(kind)} and ${link("regions")}.` : explained(kind)}`,
      "",
      table(def, {
        skip: [...common, ...ALIASES, "type", "value"],
        dflt: DEFAULTS[kind],
      }),
    ]
      .join("\n")
      .trimEnd();
  };
  // a pattern node with a region, which the guide's Regions explains
  const region = (kind) =>
    PATTERN_OPTIONS[kind]?.some((o) => ["child", "children"].includes(o));
  const names = (xs) => xs.map((s) => `\`${s}\``).join(", ");

  const generated = [
    "## The look",
    "",
    full(defs.GeneratorConfig.doc),
    "",
    table(defs.GeneratorConfig, {
      head: "key",
      dflt: DEFAULTS.look,
      more: (x) => ` ${explained(x.name)}`,
    }),
    "",
    "### `palette`",
    "",
    defs.Palette.doc,
    "",
    table(defs.PaletteColours, { head: "key" }),
    "",
    "### `roles`",
    "",
    `${defs.ColourRole.doc} ${explained("roles")}`,
    "",
    table(defs.ChosenRole, { head: "key" }),
    "",
    "### `variants`",
    "",
    `${defs.Variant.doc} ${explained("variants")}`,
    "",
    table(defs.Variant, { head: "key" }),
    "",
    `\`palette\`: ${defs.VariantPalette.doc[0].toLowerCase()}${defs.VariantPalette.doc.slice(1)}`,
    "",
    table(defs.VariantPalette, { head: "key" }),
    "",
    definition(defs.Perturbation),
    "",
    "### `userShapes`",
    "",
    `${defs.UserShapes.doc} ${explained("userShapes")}`,
    "",
    "#### Path commands",
    "",
    defs.ShapeCommands.doc,
    "",
    SHAPE_COMMANDS,
    "",
    "#### Built from other shapes",
    "",
    `${defs.BuiltShape.doc} ${explained("builtShapes")}`,
    "",
    table(defs.ShapePart, { dflt: DEFAULTS.part }),
    "",
    "## Colour slots",
    "",
    `${defs.ColourSlot.doc[0].toUpperCase()}${defs.ColourSlot.doc.slice(1)}. ${explained("colourSlots")}`,
    "",
    "## Pattern nodes",
    "",
    `${full(defs.PatternNode.doc)} ${explained("patternNodes")} Every pattern node also takes:`,
    "",
    table(defs.NodeOptions, { dflt: DEFAULTS.node }),
    "",
    ...Object.keys(PATTERN_OPTIONS).flatMap((k) => [
      node(k, COMMON.pattern),
      "",
      ...(k === "perturb"
        ? [
            "The library, each perturbation with its settings and their defaults. A `strength` can also [differ from point to point](../guide/perturbations.html#a-strength-that-varies); every other setting is one for the whole region.",
            "",
            library(),
            "",
          ]
        : []),
    ]),
    "## Layout nodes",
    "",
    `${full(defs.LayoutNode.doc)} ${explained("layoutNodes")} Every layout node also takes:`,
    "",
    table(defs.LayoutOptions, { dflt: DEFAULTS.layout }),
    "",
    ...Object.keys(LAYOUT_OPTIONS).flatMap((k) => [
      node(k, COMMON.layout, true),
      "",
    ]),
    "## Values",
    "",
    `${defs.Value.doc} ${full(defs.ValueNode.doc)} ${explained("values")}`,
    "",
    ...Object.keys(VALUE_OPTIONS).flatMap((k) => [node(k), ""]),
    "## Shapes",
    "",
    explained("shapes"),
    "",
    `- Built-in: ${names(Object.keys(moquette.SHAPES))}`,
    `- Parametric: \`star(n,k)\` and \`polygon(n)\`, by name. ${explained("parametric")}`,
    "",
    "## Built-in patterns",
    "",
    `${names(Object.keys(moquette.PATTERNS))}. ${explained("builtInPatterns")}`,
  ].join("\n");

  const source = readFileSync(
    join(root, "scripts", "looks-reference.md"),
    "utf8",
  );
  if (!source.includes("<!-- generated -->\n"))
    throw new Error(
      "scripts/looks-reference.md has no <!-- generated --> line",
    );
  return source.replace("<!-- generated -->\n", `${generated}\n`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const out = resolve(root, process.argv[2] || "docs/reference/looks.md");
  writeFileSync(out, await page());
}
