// The command line. Each command reads a generator config (JSON, or a JS module whose default export is the config),
// builds the generator, and composes or draws. Errors are the library's own messages.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve as resolvePath, extname, join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  createGenerator,
  loadFont,
  split,
  fill,
  solid,
  over,
  cutout,
  panels,
  border,
} from "../src/index.js";
import { composeSeeds } from "../src/generator.js";
import { compact } from "./json.js";
import { galleryPage } from "./gallery.js";

const HELP = {
  main: `moquette: one look across many layouts, as SVG.

Usage: moquette <command> [options]

Commands:
  init [file]                 write a starter generator config to edit (default moquette.json)
  vocabulary <config>         list the generator's colours, patterns, motifs, windows, layouts, fonts and slots
  compose <config> [seed…]    compose designs for items and print them as JSON
  draw <config>               draw one design into one layout as SVG
  render <config>             draw every item into every layout, as files in a folder
  gallery <config>            write an HTML page of designs across all the layouts

A config is a JSON file (or a JS module, .js, .mjs or .cjs, exporting one) with palette, patterns, motifs, windows, layouts,
and optionally sizes: { layout: [width, height] } and fonts: { name: "path/to/font.ttf" } (or { path, variation: { wght: 700 } } for a variable font).

Run moquette <command> --help for a command's options.`,
  init: `Usage: moquette init [file] [--force]

Writes a starter generator config: a palette, some patterns and motifs, and layouts with sizes.
  --force   overwrite the file if it exists`,
  vocabulary: `Usage: moquette vocabulary <config> [--json]

Lists what the generator can use: colours, patterns, motifs, windows, layouts, fonts and slots.
  --json    print as JSON`,
  compose: `Usage: moquette compose <config> [seed…] [--items file.json | --items -]

Composes designs, oldest first, and prints them as a JSON array. Items are seeds given as arguments, or a JSON file
(or stdin with -) holding an array of seeds or of { "seed": …, "pinned": { … } }.`,
  draw: `Usage: moquette draw <config> --layout <name> (--design <file|json|-> | --seed <seed>) [options]

Draws one design into one layout and prints the SVG (or writes it with -o).
  --layout <name>        the layout to draw
  --design <file|json|->   a design, as a file, inline JSON, or - for stdin
  --seed <seed>          compose a design from this seed alone (it can differ from the same seed's design within a
                         sequence, which also depends on the items before it)
  --size <WxH>           the surface size (default: the config's sizes for the layout)
  --content <slot=url>   put an image in a cutout's pattern slot; repeatable
  --param <name=value>   a value for param() in the layout; repeatable
  --text <field=text>    text for the layout's text nodes; repeatable
  --id <prefix>          id prefix, to keep two copies on one page apart
  -o, --out <file>       write to a file instead of stdout`,
  render: `Usage: moquette render <config> (--items <file|-> | seed…) -o <folder> [--layouts a,b]

Composes the items, then writes <seed>-<layout>.svg for every item and layout, plus designs.json.
  --items <file|->     items as in compose; each may also carry text, content and params to draw it with
  --layouts <a,b>      only these layouts (default: all with a size)
  -o, --out <folder>   where to write`,
  gallery: `Usage: moquette gallery <config> [--items <file|-> | seed…] [--count n] [-o page.html]

Writes an HTML page with every design drawn into every layout that has a size, one row per design.
  --items <file|->   items as in compose, with text, content and params if given (default: n generated seeds)
  --count <n>        how many designs when no items are given (default 6)
  -o, --out <file>   write to a file instead of stdout`,
};

class UsageError extends Error {}

/** a starter config, built with the library's own constructors and written out as plain data */
function starter() {
  return {
    palette: {
      colours: {
        navy: "#1d2a6b",
        cream: "#f6efe1",
        tomato: "#e8402a",
        mustard: "#e0a526",
        teal: "#0fa3a3",
        pink: "#ff8fb1",
        sky: "#7fa7c9",
        charcoal: "#25262b",
      },
      loud: ["tomato", "mustard", "teal"],
      ink: "#111111",
    },
    patterns: ["dots", "checker", "zigzag", "stripes", "tiles", "seigaiha"],
    motifs: ["triangle", "quarter", "circle"],
    windows: ["circle", "arch"],
    layouts: {
      card: over(
        split(
          "y",
          [
            [0.4, fill("primary")],
            ["*", solid("base", { anchor: "text" })],
          ],
          { rule: 4 },
        ),
        cutout(
          { at: [0.5, 0.4], size: 0.5, stroke: "ink", strokeWidth: 6 },
          fill("secondary"),
        ),
      ),
      banner: panels({
        slots: ["primary", "secondary", "trim"],
        count: { 0: 3, 1000: 4 },
        jitter: 0.2,
        rule: 5,
      }),
      edge: border({ thickness: 18, slot: "trim" }),
      divider: fill("trim"),
    },
    sizes: {
      card: [300, 420],
      banner: [1200, 300],
      edge: [420, 594],
      divider: [800, 18],
    },
  };
}

async function readText(source, io) {
  if (source === "-") {
    let s = "";
    for await (const chunk of io.stdin) s += chunk;
    return s;
  }
  return readFileSync(resolvePath(io.cwd, source), "utf8");
}
const parseJSON = (text, what) => {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new UsageError(`${what} isn't valid JSON: ${e.message}`);
  }
};

async function loadConfig(file, io) {
  if (!file) throw new UsageError("give a config file");
  const path = resolvePath(io.cwd, file);
  if (!existsSync(path)) throw new UsageError(`no config at ${file}`);
  // a .js, .mjs or .cjs file is loaded as a module (a .cjs file's module.exports is its default export); anything else is read as JSON
  const config = [".js", ".mjs", ".cjs"].includes(extname(path))
    ? (await import(pathToFileURL(path).href)).default
    : parseJSON(readFileSync(path, "utf8"), file);
  if (!config || typeof config !== "object")
    throw new UsageError(`${file} doesn't hold a config object`);
  // fonts given as file paths are read relative to the config file
  // a font is a path, or { path, variation } for an instance of a variable font
  for (const [name, f] of Object.entries(config.fonts || {})) {
    const file =
      typeof f === "string"
        ? f
        : f && typeof f.path === "string"
          ? f.path
          : null;
    if (!file) continue;
    const fontPath = resolvePath(dirname(path), file);
    if (!existsSync(fontPath))
      throw new UsageError(
        `font "${name}": no file at ${file} (paths are relative to the config file)`,
      );
    config.fonts[name] = loadFont(
      readFileSync(fontPath),
      typeof f === "string" ? {} : { variation: f.variation },
    );
  }
  return config;
}

async function loadItems(values, positionals, io) {
  let items;
  if (values.items) {
    items = parseJSON(
      await readText(values.items, io),
      values.items === "-" ? "stdin" : values.items,
    );
    if (!Array.isArray(items))
      throw new UsageError("items must be a JSON array");
    if (positionals.length)
      throw new UsageError("give seeds as arguments or --items, not both");
  } else items = positionals;
  return items.map((it, i) => {
    if (typeof it === "string" || typeof it === "number")
      return { seed: String(it) };
    if (!it || typeof it !== "object" || it.seed === undefined)
      throw new UsageError(`item ${i + 1} needs a seed`);
    // besides seed and pinned (for compose), an item may carry what it is drawn with: text, content and params
    for (const k of Object.keys(it))
      if (!ITEM_KEYS.includes(k))
        throw new UsageError(
          `item ${i + 1} has "${k}"; an item has ${ITEM_KEYS.join(", ")}`,
        );
    for (const k of ["text", "content", "params"]) {
      if (
        it[k] !== undefined &&
        (!it[k] || typeof it[k] !== "object" || Array.isArray(it[k]))
      )
        throw new UsageError(
          `item ${i + 1}: ${k} must be an object of name: value`,
        );
    }
    for (const [k, v] of Object.entries({ ...it.text, ...it.content }))
      if (typeof v !== "string")
        throw new UsageError(`item ${i + 1}: "${k}" must be text`);
    return it;
  });
}
const ITEM_KEYS = ["seed", "pinned", "text", "content", "params"];
/** designs for the items, from their seeds and pinned fields */
const designsFor = (gen, items) =>
  composeSeeds(
    gen,
    items.map(({ seed, pinned }) =>
      pinned === undefined ? { seed } : { seed, pinned },
    ),
  );
/** the draw options an item carries */
const drawOptions = (item) => ({
  text: item.text,
  content: item.content,
  params: item.params,
});

const sizeOf = (config, layout, given) => {
  if (!config.layouts || !(layout in config.layouts))
    throw new UsageError(
      `"${layout}" is not one of this config's layouts: ${Object.keys(config.layouts || {}).join(", ")}`,
    );
  if (given) {
    const m = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(given);
    if (!m)
      throw new UsageError(`--size must look like 300x420, not "${given}"`);
    return [Number(m[1]), Number(m[2])];
  }
  const s = config.sizes?.[layout];
  if (!s)
    throw new UsageError(
      `no size for layout "${layout}": pass --size WxH or add it to the config's sizes`,
    );
  return s;
};
// name=value pairs; with `typed`, numbers and true/false become numbers and booleans (for --param), otherwise values stay text
const pairs = (list = [], what, typed = false) =>
  Object.fromEntries(
    list.map((kv) => {
      const i = kv.indexOf("=");
      if (i < 1)
        throw new UsageError(`${what} must look like name=value, not "${kv}"`);
      const v = kv.slice(i + 1);
      return [
        kv.slice(0, i),
        !typed
          ? v
          : /^-?\d+(\.\d+)?$/.test(v)
            ? Number(v)
            : v === "true"
              ? true
              : v === "false"
                ? false
                : v,
      ];
    }),
  );
const fileSafe = (s) =>
  String(s)
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-|-$/g, "") || "item";

// a file write whose missing folder is reported plainly
function writeTo(io, path, text, shown = path) {
  try {
    writeFileSync(resolvePath(io.cwd, path), text);
  } catch (e) {
    if (e.code === "ENOENT")
      throw new UsageError(`can't write ${shown}: its folder doesn't exist`);
    throw e;
  }
}
function write(io, out, text) {
  if (out) writeTo(io, out, text);
  else io.stdout.write(text.endsWith("\n") ? text : `${text}\n`);
}

const COMMANDS = {
  async init(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { force: { type: "boolean" } },
    });
    const file = positionals[0] || "moquette.json",
      path = resolvePath(io.cwd, file);
    if (existsSync(path) && !values.force)
      throw new UsageError(
        `${file} already exists; pass --force to overwrite it`,
      );
    writeTo(io, file, `${compact(JSON.parse(JSON.stringify(starter())))}\n`);
    io.stdout.write(
      `wrote ${file}\nnext: moquette gallery ${file} -o gallery.html\n`,
    );
  },
  async vocabulary(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { json: { type: "boolean" } },
    });
    const v = createGenerator(await loadConfig(positionals[0], io)).vocabulary;
    if (values.json) return write(io, null, compact(v));
    const line = (k, list) => `${k.padEnd(10)} ${list.join(", ")}`;
    write(
      io,
      null,
      [
        line("colours", v.colours),
        line("patterns", v.patterns),
        line("motifs", v.motifs),
        line("windows", v.windows),
        line("layouts", v.layouts),
        line("fonts", v.fonts),
        line("slots", [
          ...v.slots.patterns,
          ...v.slots.windows.map((s) => `${s} (window)`),
        ]),
      ].join("\n"),
    );
  },
  async compose(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { items: { type: "string" } },
    });
    const [file, ...seeds] = positionals;
    const gen = createGenerator(await loadConfig(file, io));
    const items = await loadItems(values, seeds, io);
    if (!items.length) throw new UsageError("give some seeds, or --items");
    write(io, null, compact(designsFor(gen, items)));
  },
  async draw(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        layout: { type: "string" },
        design: { type: "string" },
        seed: { type: "string" },
        size: { type: "string" },
        content: { type: "string", multiple: true },
        param: { type: "string", multiple: true },
        text: { type: "string", multiple: true },
        id: { type: "string" },
        out: { type: "string", short: "o" },
      },
    });
    const config = await loadConfig(positionals[0], io),
      gen = createGenerator(config);
    if (!values.layout) throw new UsageError("give --layout");
    if (!values.design === !values.seed)
      throw new UsageError("give either --design or --seed");
    let design;
    if (values.seed) [design] = designsFor(gen, [{ seed: values.seed }]);
    else {
      const src = values.design.trim().startsWith("{")
        ? values.design
        : await readText(values.design, io);
      design = parseJSON(src, "the design");
      if (Array.isArray(design))
        throw new UsageError(
          "--design takes one design; compose prints an array, so pick one",
        );
    }
    const [w, h] = sizeOf(config, values.layout, values.size);
    const text = pairs(values.text, "--text");
    const { svg } = gen.draw({ id: "cli", design }, values.layout, {
      size: [w, h],
      id: values.id,
      content: pairs(values.content, "--content"),
      params: pairs(values.param, "--param", true),
      text,
    });
    write(io, values.out, svg);
  },
  async render(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        items: { type: "string" },
        layouts: { type: "string" },
        out: { type: "string", short: "o" },
      },
    });
    const [file, ...seeds] = positionals;
    const config = await loadConfig(file, io),
      gen = createGenerator(config);
    if (!values.out) throw new UsageError("give a folder with -o");
    const items = await loadItems(values, seeds, io);
    if (!items.length) throw new UsageError("give some seeds, or --items");
    const names = values.layouts
      ? values.layouts.split(",").map((s) => s.trim())
      : Object.keys(config.sizes || {});
    if (!names.length)
      throw new UsageError(
        "no layouts to draw: give --layouts, or sizes in the config",
      );
    // every layout and file name is checked before anything is written
    const sizes = Object.fromEntries(
      names.map((name) => [name, sizeOf(config, name)]),
    );
    const files = new Map();
    items.forEach((item, i) => {
      names.forEach((name) => {
        const f = `${fileSafe(item.seed)}-${fileSafe(name)}.svg`;
        if (files.has(f))
          throw new UsageError(
            `seeds "${files.get(f).seed}" and "${item.seed}" would both be written to ${f}; make them differ in letters or digits`,
          );
        files.set(f, { seed: item.seed, i, name });
      });
    });
    const designs = designsFor(gen, items),
      dir = resolvePath(io.cwd, values.out);
    mkdirSync(dir, { recursive: true });
    let n = 0;
    for (const [f, { i, name }] of files) {
      const [w, h] = sizes[name];
      writeFileSync(
        join(dir, f),
        `${gen.draw({ id: "cli", design: designs[i] }, name, { ...drawOptions(items[i]), size: [w, h] }).svg}\n`,
      );
      n++;
    }
    writeFileSync(join(dir, "designs.json"), `${compact(designs)}\n`);
    io.stdout.write(`wrote ${n} SVG files and designs.json to ${values.out}\n`);
  },
  async gallery(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        items: { type: "string" },
        count: { type: "string" },
        out: { type: "string", short: "o" },
      },
    });
    const [file, ...seeds] = positionals;
    const config = await loadConfig(file, io),
      gen = createGenerator(config);
    if (!config.sizes || !Object.keys(config.sizes).length)
      throw new UsageError(
        "a gallery needs sizes: { layout: [width, height] } in the config",
      );
    let items = await loadItems(values, seeds, io);
    if (!items.length) {
      const count = values.count ? Number(values.count) : 6;
      if (!(Number.isInteger(count) && count > 0))
        throw new UsageError("--count must be a whole number above 0");
      items = Array.from({ length: count }, (_, i) => ({
        seed: `item-${i + 1}`,
      }));
    }
    write(
      io,
      values.out,
      galleryPage(
        gen,
        designsFor(gen, items),
        config.sizes,
        file,
        items.map(drawOptions),
      ),
    );
  },
};

/** run the CLI; returns the exit code */
export async function main(argv, io) {
  const [command, ...args] = argv;
  if (
    command === "help" &&
    Object.hasOwn(HELP, args[0] || "") &&
    args[0] !== "main"
  ) {
    io.stdout.write(`${HELP[args[0]]}\n`);
    return 0;
  }
  // asked for, the help goes to stdout; with no command at all, it is an error and goes to stderr
  if (!command) {
    io.stderr.write(`${HELP.main}\n`);
    return 1;
  }
  if (command === "--help" || command === "-h" || command === "help") {
    io.stdout.write(`${HELP.main}\n`);
    return 0;
  }
  if (command === "--version" || command === "-v") {
    io.stdout.write(
      `${JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version}\n`,
    );
    return 0;
  }
  const run = Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : undefined;
  if (!run) {
    io.stderr.write(`"${command}" is not a command\n\n${HELP.main}\n`);
    return 1;
  }
  if (args.includes("--help") || args.includes("-h")) {
    io.stdout.write(`${HELP[command]}\n`);
    return 0;
  }
  try {
    await run(args, io);
    return 0;
  } catch (e) {
    const usage =
      e instanceof UsageError ||
      e.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION" ||
      e.code === "ERR_PARSE_ARGS_INVALID_OPTION_VALUE" ||
      e.code === "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL";
    io.stderr.write(
      `moquette ${command}: ${e.message}\n${usage ? `\n${HELP[command]}\n` : ""}`,
    );
    return 1;
  }
}
