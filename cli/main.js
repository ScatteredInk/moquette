// The command line. Each command reads a generator config (JSON, or a JS module whose default export is the config),
// builds the generator, and composes, draws, or lists or applies a look change. The items file (--items) is the series, a
// collection: only compose, refit and darkness write it, compose storing the designs of the items that had none, refit the
// designs of a new look and darkness the numbers of the images a look reads as reliefs. Errors are the library's own messages.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve as resolvePath, extname, join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, isDeepStrictEqual } from "node:util";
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
  checkCollection,
  parseCollection,
  formatCollection,
} from "../src/index.js";
import {
  imagePath,
  imagePathError,
  imageDataUrl,
  srcContent,
} from "../src/collection.js";
import { measuredAgain } from "../src/to-darkness.js";
import { dataUrlBytes } from "../src/generator.js";
import { versionMismatch } from "../src/version.js";
import { compact } from "./json.js";
import { galleryPage, changesPage } from "./gallery.js";

const HELP = {
  main: `moquette: one look across many layouts, as SVG.

Usage: moquette <command> [options]

Commands:
  init [file]                 write a starter generator config to edit (default moquette.json)
  vocabulary <config>         list the generator's colours, roles, patterns, motifs, windows, layouts, fonts, slots, choices, perturbations and variants
  compose <config> [id…]      give every item without a design one, and store it in the items file
  draw <config>               draw one item, or one design, into one layout as SVG
  render <config>             draw every item into every layout it has a size for, as files in a folder
  gallery <config>            write an HTML page of the items in every layout they have a size for
  changes <config> <new>      list the items a new config, or a new moquette version (--since), draws differently
  darkness <config>           measure the images the config's patterns read as reliefs, in the items file
  refit <new-config>          keep each stored design the new config can draw, renew the others, in the items file

A config is a JSON file (or a JS module, .js, .mjs or .cjs, exporting one) with palette, patterns, motifs, windows, layouts,
and optionally sizes: { layout: [width, height] } and fonts: { name: "path/to/font.ttf" } (or { path, variation: { wght: 700 } } for a variable font).

An items file (--items) is the series: a JSON array of items { id, variant, text, content, params, sizes, data, design }, in the
series' order. compose and refit store designs in it, and darkness the images' numbers; the other commands only read
it. An image in an item's content that is a path, such as images/a.png, is a file beside the items file (in the working
folder for --items -), and is written into the SVG.

Run moquette <command> --help for a command's options.`,
  init: `Usage: moquette init [file] [--force]

Writes a starter generator config: a palette, some patterns and motifs, and layouts with sizes.
  --force   overwrite the file if it exists`,
  vocabulary: `Usage: moquette vocabulary <config> [--json]

Lists what the generator can use: colours, patterns, motifs, windows, layouts, fonts, slots and perturbations, and the
look's named choices, with their values, and variants.
  --json    print as JSON`,
  compose: `Usage: moquette compose <config> (--items <file|-> | id…)

Gives every item without a design one, composed after the items before it, in the series' order. Stored designs and every
other field are unchanged. With --items <file>, writes the collection back to the file, one item per line, design last.
With --items - (stdin) or ids as arguments, prints the collection instead.
  --items <file|->   the series: a JSON array of items { id, variant, text, content, params, sizes, data, design }
  --variant <name>   the variant of the items named by ids, in a config with variants (default: its defaultVariant)`,
  draw: `Usage: moquette draw <config> --layout <name> (--items <file|-> --item <id> | --design <file|json|->) [options]

Draws one item, with its stored design, into one layout and prints the SVG (or writes it with -o). Drawing doesn't
compose: an item without a design is an error. --text, --content, --param and --size are laid over the item's own
values for this drawing. A required field the drawing needs and doesn't have is an error; fields of the item no layout
reads are listed on stderr. A design given with --design is drawn with placeholders for the fields it lacks.
  --layout <name>          the layout to draw
  --items <file|->         the series that holds the item
  --item <id>              the item to draw
  --design <file|json|->   draw a design instead, as a file, inline JSON, or - for stdin
  --variant <name>         the variant --design is drawn in, in a config with variants (default: its defaultVariant)
  --size <WxH>             the size (default: the item's sizes, else the config's sizes, for the layout)
  --content <name=url>     an image, shown in the cutouts whose content names it: a URL, or a path read from the
                           working folder; repeatable
  --param <name=value>     a value for param() and lookup() in the layout; repeatable
  --text <field=text>      text for the layout's text nodes; repeatable
  --id <prefix>            id prefix, to keep two copies on one page apart
  --strict                 also fail if the item has fields no layout reads, or its colours don't keep to the look's roles
  -o, --out <file>         write to a file instead of stdout`,
  render: `Usage: moquette render <config> (--items <file|-> | id…) -o <folder> [--layouts a,b] [--strict]

Writes <id>-<layout>.svg for every item and every layout it has a size for (from its sizes, else the config's), drawn
with its text, content and params. Doesn't write the items file: an item without a design is drawn with the design
compose gives it on this run, with a warning that it isn't stored. A drawing that needs a field its item doesn't have is
an error: every one is listed and nothing is written. Fields no layout reads are listed on stderr. Items named by ids
as arguments are drawn with placeholders for the fields they lack.
  --items <file|->     the series, as in compose
  --variant <name>     the variant of the items named by ids, as in compose
  --layouts <a,b>      only these layouts (default: every layout the item has a size for)
  --strict             refuse items without a design, with fields no layout reads or with colours that don't keep to the
                       look's roles: list them and write nothing
  -o, --out <folder>   where to write`,
  gallery: `Usage: moquette gallery <config> [--items <file|-> | id…] [--count n] [--strict] [-o page.html]

Writes an HTML page with every item drawn into every layout it has a size for, one row per item. Doesn't write the
items file: an item without a design is drawn with the design compose gives it on this run, with a warning that it
isn't stored. A drawing that needs a field its item doesn't have is an error: every one is listed and nothing is
written. Fields no layout reads are listed on stderr. Items named by ids as arguments, and the items made when none are
given, are drawn with placeholders for the fields they lack.
  --items <file|->   the series, as in compose (default: n items, item-1, item-2, …)
  --count <n>        how many items when none are given (default 6)
  --variant <name>   the variant of the items named by ids or made here, as in compose
  --strict           refuse items without a design, with fields no layout reads or with colours that don't keep to the
                       look's roles: list them and write nothing
  -o, --out <file>   write to a file instead of stdout`,
  changes: `Usage: moquette changes <config> (<new-config> | --since <moquette>) --items <file|-> [options]

Lists the stored items that draw differently, in the series' order, and changes nothing. For each item, prints a line
with the layouts that differ, one for each error, and one with the layouts not compared, which have no size: give one
with --sizes. With <new-config>, compares <config> with it, as the library's changes does, and prints each of the
item's problems against <new-config>, indented. With --since, compares the moquette installed as <moquette> with this
one, as changesSince does; <config> may name another version in its moquette field. Both are given <config>. If
<moquette> refuses it, for options added since, --since takes a module that exports a createGenerator, which gives the
previous version the config from before they were added. Layouts with a fixed design are listed once, first, as "fixed".
Exits 0 whatever it lists.
  --items <file|->         the series, as in compose
  --since <moquette>       the previous version: an installed package's name, such as moquette-0.3, found from the
                           working folder; or a path from the working folder, beginning . or /, to its folder or entry file
  --sizes <layout=WxH>     also compare the layout at this size; repeatable
  --json                   print the library's result as JSON
  -o, --out <page.html>    write a page with each layout that differs or has an error drawn before beside after`,
  darkness: `Usage: moquette darkness <config> --items <file|-> [--image <name>]… [--across <n>] [--check]

Measures how dark each image is, for the patterns that read one as a relief (darkness, engrave, lift), and stores the
numbers beside it in the item's content: { src, darkness }. It covers every image the config reads so, on every item
that has it. Drawing reads the numbers and never the image, so run it when an image is added, or its file changed.
Numbers still right, to within one step of 64 in every cell, are kept as they are. An image is a path beside the items
file or a data: URL; one at another URL needs the library's toDarkness. If an image can't be read, every such one is
listed and nothing is written. With --items <file>, writes the collection back to the file, one item per line, if a
number changes. With --items -, prints the collection.
  --items <file|->   the series, as in compose
  --image <name>     measure the images of this name instead, whether or not the config reads them; repeatable
  --across <n>       how many cells along an image's shorter side, 8 to 128 (default: as many as it has, else 64)
  --check            write nothing, and exit 1 if any numbers are missing or out of date`,
  refit: `Usage: moquette refit <new-config> --items <file|->

Applies a changed config to the series, as the library's refit does: each stored design <new-config> can draw is kept,
with the choices drawing fills in for its new slots and named choices stored on it; each design it can't draw is renewed, keeping every
choice it accepts. Drafts and every other field are unchanged. With --items <file>, writes the collection back to the
file, one item per line, if its text changes, and prints the renewed ids. With --items -, prints the collection, and
the renewed ids go to stderr. Run it before replacing the old config with <new-config>.
  --items <file|->   the series, as in compose`,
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
    },
    roles: {
      base: {},
      a: { against: { base: 1.5 } },
      b: { against: { base: 1.5 } },
      c: { against: { base: 1.5 } },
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

// the way through for a config from another version, named where the library names changesSince
const SINCE = "moquette changes <config> --items <file> --since <moquette>";
/**
 * the library's createGenerator; a config whose moquette names another version is refused with the CLI's way through in
 * place of the library's
 */
function generatorOf(config, command, io) {
  if (config.moquette !== undefined) {
    const mismatch = versionMismatch(config.moquette);
    if (mismatch)
      throw new Error(
        mismatch.replace(
          "changesSince, using createGenerator(look, { upgrading: true })",
          SINCE,
        ),
      );
  }
  const gen = createGenerator(config);
  const never = neverTaken(config, gen);
  if (never.length)
    io.stderr.write(
      `moquette ${command}: warning: colours no design can have in their role:\n  ${never.join("\n  ")}\n`,
    );
  return gen;
}
/** the colours a role's `from` lists that no design can have, a line for each list of a config's roles and its variants' */
function neverTaken({ roles, variants }, gen) {
  if (!gen.vocabulary.colours.length) return [];
  const kinds = Object.entries(variants ?? {});
  const line = (path, from, taken) => {
    const never = [...new Set(from.flat())].filter(
      (c) => !taken.some((list) => list.includes(c)),
    );
    return never.length ? [`${path}.from: ${never.join(", ")}`] : [];
  };
  const can = (role, variant) => gen.roles({ variant })[role];
  const lists = (given) =>
    Object.entries(given ?? {}).filter(([, role]) => role?.from);
  return [
    ...lists(roles).flatMap(([name, { from }]) => {
      // the variants that take the look's own role
      const taking = kinds.filter(([, v]) => v.roles?.[name] === undefined);
      return kinds.length && !taking.length
        ? []
        : line(
            `roles.${name}`,
            from,
            kinds.length
              ? taking.map(([variant]) => can(name, variant))
              : [can(name)],
          );
    }),
    ...kinds.flatMap(([variant, v]) =>
      lists(v.roles).flatMap(([name, { from }]) =>
        line(`variants.${variant}.roles.${name}`, from, [can(name, variant)]),
      ),
    ),
  ];
}

/** the series: from --items (a file, or - for stdin), else items named by the ids given as arguments */
async function loadItems(values, positionals, io) {
  if (values.items) {
    if (positionals.length)
      throw new UsageError("give ids as arguments or --items, not both");
    if (values.variant !== undefined)
      throw new UsageError(
        "--variant is for items named or made on the command line; the items in --items name their own",
      );
    const text = await readText(values.items, io);
    try {
      return parseCollection(text);
    } catch (e) {
      throw new Error(
        `${values.items === "-" ? "stdin" : values.items}: ${e.message}`,
      );
    }
  }
  return checkCollection(positionals.map((id) => cliItem(id, values)));
}
/** an item named or made on the command line, of the variant --variant gives */
const cliItem = (id, { variant }) =>
  variant === undefined ? { id } : { id, variant };
/**
 * draw's images for a series: an item's paths are read from the items file's folder, or the working folder for stdin
 * and items made here
 */
function imagesOf(values, io) {
  const folder =
    values.items && values.items !== "-"
      ? dirname(resolvePath(io.cwd, values.items))
      : io.cwd;
  return (path) => readFileSync(join(folder, path));
}
/**
 * --content values: a path is typed on the command line, so it is read from the working folder, here, and given to draw
 * as the data: URL draw itself would write; an item's own paths are left to draw's images, read from the items folder
 */
function typedContent(content, who, io) {
  if (!content) return content;
  return Object.fromEntries(
    Object.entries(content).map(([name, v]) => {
      const path = imagePath(v);
      if (path === null) return [name, v];
      const at = `${who}: image ${JSON.stringify(name)} in --content`;
      const e = imagePathError(at, v);
      if (e) throw e;
      let bytes;
      try {
        bytes = readFileSync(join(io.cwd, path));
      } catch (err) {
        throw new Error(
          `${at} is a path read from the working folder, ${path}; it can't be read: ${err.message}`,
        );
      }
      const href = imageDataUrl(bytes);
      if (!href)
        throw new Error(
          `${at} is a path read from the working folder, ${path}; its bytes aren't a PNG, JPEG or GIF, the types draw takes`,
        );
      return [name, href];
    }),
  );
}
/** refuses an items file that holds no items: compose, render and gallery need at least one */
function someItems(items, values) {
  if (values.items && !items.length)
    throw new Error(
      `${values.items === "-" ? "stdin" : values.items} holds no items`,
    );
  return items;
}
const quoted = (ids) => ids.map((id) => JSON.stringify(id)).join(", ");
const haveNoDesign = (ids) =>
  `${ids.length === 1 ? "an item has" : `${ids.length} items have`} no design: ${quoted(ids)}`;
/**
 * The series with a design for every item, for drawing. Nothing is stored: an item without a design gets the design
 * compose gives it on this run, with a warning; with --strict, such an item is an error.
 */
function forDrawing(gen, collection, values, command, io) {
  const drafts = collection
    .filter((item) => item.design == null)
    .map((item) => item.id);
  if (drafts.length && values.strict)
    throw new Error(
      `--strict: ${haveNoDesign(drafts)}; store designs with moquette compose --items <file>`,
    );
  const composed = gen.compose(collection).collection;
  if (drafts.length)
    io.stderr.write(
      `moquette ${command}: warning: ${haveNoDesign(drafts)}; they are drawn with the designs compose gives them on this run, which aren't stored (moquette compose --items <file> stores them)\n`,
    );
  return composed;
}

const checkLayout = (config, layout) => {
  if (!config.layouts || !Object.hasOwn(config.layouts, layout))
    throw new UsageError(
      `"${layout}" is not one of this config's layouts: ${Object.keys(config.layouts || {}).join(", ")}`,
    );
  return layout;
};
/** the layouts an item has a size for: the config's sizes, then the item's own; the size itself is draw's to resolve */
const layoutsOf = (config, item) => {
  const names = [
    ...new Set([
      ...Object.keys(config.sizes || {}),
      ...Object.keys(item.sizes || {}),
    ]),
  ];
  for (const name of names) checkLayout(config, name);
  if (!names.length)
    throw new UsageError(
      `item ${JSON.stringify(item.id)} has no layouts to draw: give it sizes, or give the config sizes`,
    );
  return names;
};
/** the library's draw; a missing size is reported with the CLI's ways to give one */
function drawItem(gen, item, layout, opts, hint, name) {
  try {
    return gen.draw(item, layout, opts);
  } catch (e) {
    const m = /^(.*) has no size for layout "/.exec(e.message);
    if (!m) throw e;
    throw new UsageError(
      `${name ?? m[1]} has no size for layout ${JSON.stringify(layout)}: ${hint}`,
    );
  }
}
/**
 * Every drawing of `jobs` ({ item, layout, opts, hint }), drawn with drawItem. A drawing that misses a required field is
 * collected, and if any does, one error lists them all
 */
function drawAll(gen, jobs) {
  const svgs = [],
    missing = [];
  for (const { item, layout, opts, hint } of jobs) {
    try {
      svgs.push(drawItem(gen, item, layout, opts, hint).svg);
    } catch (e) {
      if (!e.problems) throw e;
      missing.push(e.message);
      svgs.push(null);
    }
  }
  if (missing.length)
    throw new Error(
      `${missing.length === 1 ? "a drawing needs" : `${missing.length} drawings need`} fields their items don't have; nothing was written:\n  ${missing.join("\n  ")}`,
    );
  return svgs;
}
/**
 * The fields of the items no layout reads, and the colours of their designs that don't keep to the look's roles, written
 * to stderr as warnings; with --strict, an error listing them. Items the CLI made have only the variant --variant gives them
 */
function warnOf(
  gen,
  items,
  values,
  command,
  io,
  nameOf = ({ id }) => `item ${JSON.stringify(id)}`,
) {
  const found = items.map((item) => [nameOf(item), gen.problems(item)]);
  const listed = (what, is, written) => {
    const lines = found.flatMap(([name, problems]) => {
      const its = problems.filter(is).map(written);
      return its.length ? [`${name}: ${its.join(", ")}`] : [];
    });
    if (!lines.length) return;
    if (values.strict)
      throw new Error(
        `--strict: ${what}; nothing was written:\n  ${lines.join("\n  ")}`,
      );
    io.stderr.write(
      `moquette ${command}: warning: ${what}:\n  ${lines.join("\n  ")}\n`,
    );
  };
  listed("fields no layout reads", (p) => p.problem === "unread", problemField);
  listed(
    "colours that don't keep to the look's roles",
    (p) => p.kind === "colour",
    colourProblem,
  );
}
const parseSize = (given) => {
  const m = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(given);
  if (!m) throw new UsageError(`--size must look like 300x420, not "${given}"`);
  return [Number(m[1]), Number(m[2])];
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

// an internal option of the library's draw, as changes and changesSince draw: an image path is written as the path and
// no file is read. A registered symbol, so another copy of moquette reads it too
const PATHS_AS_WRITTEN = Symbol.for("moquette.draw.pathsAsWritten");
const own = (o, k) =>
  o && typeof o === "object" && Object.hasOwn(o, k) ? o[k] : undefined;

/** --sizes values, layout=WxH, as the library's sizes: { layout: [[width, height], …] } */
function sizesOf(config, list = []) {
  const out = {};
  for (const kv of list) {
    const i = kv.lastIndexOf("=");
    const m = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(kv.slice(i + 1));
    if (i < 1 || !m)
      throw new UsageError(
        `--sizes must look like sleeve=300x300, not "${kv}"`,
      );
    const name = checkLayout(config, kv.slice(0, i));
    out[name] = [...(out[name] || []), [Number(m[1]), Number(m[2])]];
  }
  return out;
}
/**
 * the previous version's generator for the look: --since names an installed copy, by a path from the working folder
 * (beginning . or /) or by the package name a project in the working folder would import. Nothing is installed
 */
async function previousOf(since, look, io) {
  const local = since.startsWith(".") || since.startsWith("/");
  let entry;
  try {
    entry = createRequire(join(io.cwd, "noop.js")).resolve(
      local ? resolvePath(io.cwd, since) : since,
    );
  } catch (e) {
    if (e.code !== "MODULE_NOT_FOUND")
      throw new Error(`--since ${since}: ${e.message}`);
    throw new Error(
      local
        ? `--since ${since}: no copy of moquette there (a path from the working folder, to the copy's folder or its entry file)`
        : `--since ${since}: no installed package "${since}" found from the working folder; the CLI installs nothing: install the previous version beside this one, such as npm install moquette-0.3@npm:moquette@0.3.0`,
    );
  }
  const found = await import(pathToFileURL(entry).href);
  if (typeof found.createGenerator !== "function")
    throw new Error(
      `--since ${since}: ${entry} doesn't export createGenerator`,
    );
  try {
    return found.createGenerator(look);
  } catch (e) {
    throw new Error(`the previous version: ${e.message}`);
  }
}
/** the field of a problem: `text.title`, or `variant` */
const problemField = ({ kind, field }) =>
  kind === "variant" ? kind : `${kind}.${field}`;
/** a colour that doesn't keep to its role */
const colourProblem = ({ problem, field, value, against, needs, contrast }) =>
  problem === "from"
    ? `${field} ${value} is not in its from`
    : `${field} ${value} has ${contrast} against ${against}, and needs ${needs}`;
/** a problem of an item changes lists, on one line */
const problemLine = (p) =>
  p.kind === "colour"
    ? `colour: ${colourProblem(p)}`
    : `${p.problem}: ${problemField(p)}${p.value !== undefined ? ` ${JSON.stringify(p.value)}` : ""}${p.layout !== undefined ? ` in ${JSON.stringify(p.layout)}${p.alternative !== undefined ? ` (${p.alternative})` : ""}` : ""}`;
/** the lines of `fixed` or of one item's entry in changes' or changesSince's result, headed by `head` */
function changeLines(head, { layouts, errors, unsized, problems = [] }) {
  const lines = [];
  if (layouts.length) lines.push(`${head}  ${layouts.join(", ")}`);
  for (const { error } of errors) lines.push(`${head}  error: ${error}`);
  if (unsized.length)
    lines.push(`${head}  not compared: ${unsized.join(", ")}`);
  // listed only for its problems
  if (!lines.length && problems.length) lines.push(head);
  for (const p of problems) lines.push(`  ${problemLine(p)}`);
  return lines;
}
/**
 * an item as changes and changesSince give it to the generator `g`: each image in its content as its src, with its numbers
 * for a version of moquette that reads them, and
 * without its variant for a version of moquette without variants
 */
const asCompared = ({ variant, ...item }, g) => ({
  ...item,
  ...(variant !== undefined && g.vocabulary.variants && { variant }),
  ...(item.content !== null &&
    typeof item.content === "object" &&
    !Array.isArray(item.content) && {
      content: srcContent(
        item.content,
        g.vocabulary.perturbations !== undefined,
      ),
    }),
});
/**
 * The page's rows for changes' or changesSince's result: { label, svgs: [before, after], captions? } for each layout that
 * differs or has an error, of each listed item and once for each fixed layout, drawn as they were compared: at the size
 * each side's config resolves, else the first of --sizes, with each image as its src string and a path written as the
 * path, and with placeholders when comparing two configs. A side that can't draw gives null. An error without `layout`
 * shows the item in every layout the config or --sizes gives it a size for; when refit renews the item's design for the
 * new look, its new side is the renewed design, captioned `renewed` (none in a look without a palette, where refit
 * throws). An item listed only for problems or as not compared isn't drawn
 */
function changeRows(
  { fixed, items: listed },
  items,
  before,
  after,
  sizes,
  placeholders,
  renewed,
) {
  const [, genA, confA] = before,
    [, genB, confB] = after;
  const byId = new Map(items.map((item) => [item.id, item]));
  const names = Object.keys(confA.layouts || {});
  // the layouts compared per item: all but those both sides fix (the same config for --since)
  const perItem = names.filter(
    (name) =>
      own(confA.fixed, name) === undefined ||
      own(confB.fixed, name) === undefined,
  );
  const shown = ({ layouts, errors }) =>
    names.filter(
      (name) => layouts.includes(name) || errors.some((e) => e.layout === name),
    );
  // the items refit gives a new design, by id, for the new sides of the designs the new look can't draw
  const renewals = new Map();
  if (
    renewed &&
    listed.some((entry) => entry.errors.some((e) => e.layout === undefined))
  ) {
    try {
      const refitted = genB.refit(items);
      for (const item of refitted.collection)
        if (refitted.renewed.includes(item.id)) renewals.set(item.id, item);
    } catch {
      // a look without a palette renews nothing, nor does one that lacks an item's variant
    }
  }
  const rows = [];
  const drawRow = (label, item, layout, newItem = item) => {
    const resolve = (conf) =>
      own(item.sizes, layout) ?? own(conf.sizes, layout);
    let sizeA = resolve(confA),
      sizeB = resolve(confB);
    if (!sizeA) sizeA = sizeB = own(sizes, layout)?.[0];
    const n = rows.length;
    const svgs = [
      [genA, sizeA, item],
      [genB, sizeB, newItem],
    ].map(([g, size, it], side) => {
      try {
        // each image as its src string, as both calls give it to both generators: a previous version has no show
        return g.draw(asCompared(it, g), layout, {
          ...(size ? { size } : {}),
          id: `c${n}-${side}`,
          ...(placeholders ? { placeholders } : {}),
          [PATHS_AS_WRITTEN]: true,
        }).svg;
      } catch {
        return null;
      }
    });
    if (svgs.some(Boolean))
      rows.push(
        newItem === item
          ? { label, svgs }
          : { label, svgs, captions: [undefined, renewed] },
      );
  };
  // a fixed layout the config gives no size is compared at the sizes the stored items give it: drawn at the first
  for (const layout of shown(fixed)) {
    const size =
      own(confA.sizes, layout) === undefined
        ? items
            .filter((item) => item.design != null)
            .map((item) => own(item.sizes, layout))
            .find(Boolean)
        : undefined;
    drawRow(
      `fixed  ${layout}`,
      { id: "fixed", ...(size ? { sizes: { [layout]: size } } : {}) },
      layout,
    );
  }
  for (const entry of listed) {
    const item = byId.get(entry.id);
    const whole = entry.errors.some((e) => e.layout === undefined);
    const drawn = whole
      ? perItem.filter(
          (layout) =>
            own(item.sizes, layout) ??
            own(confA.sizes, layout) ??
            own(sizes, layout),
        )
      : shown(entry);
    for (const layout of drawn)
      drawRow(
        `${entry.id}  ${layout}`,
        item,
        layout,
        whole ? renewals.get(entry.id) : undefined,
      );
  }
  return rows;
}

/** the names of the images a look reads as reliefs, in any of its layouts */
const reliefsIn = (gen) => [
  ...new Set(
    Object.values(gen.reads).flatMap(({ content }) =>
      Object.keys(content).filter((name) => content[name].darkness),
    ),
  ),
];
/** an image's bytes, from the items file's folder or its data: URL */
function imageBytes(src, read) {
  const path = imagePath(src);
  if (path !== null) return new Uint8Array(read(path));
  if (!/^data:/i.test(src))
    throw new Error(
      `it is at a URL, ${src}; the command reads files beside the items file and data: URLs: make its darkness with the library's toDarkness`,
    );
  const bytes = dataUrlBytes(src);
  if (!bytes) throw new Error("its data: URL can't be decoded");
  return bytes;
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
    const gen = generatorOf(
        await loadConfig(positionals[0], io),
        "vocabulary",
        io,
      ),
      v = gen.vocabulary;
    // by variant, in a config with variants
    const roles = !v.colours.length
      ? {}
      : v.variants.length
        ? Object.fromEntries(
            v.variants.map((variant) => [variant, gen.roles({ variant })]),
          )
        : gen.roles();
    if (values.json) return write(io, null, compact({ ...v, roles }));
    const line = (k, list) => `${k.padEnd(10)} ${list.join(", ")}`;
    write(
      io,
      null,
      [
        line("colours", v.colours),
        // a line for each role, headed once
        ...(v.variants.length
          ? Object.entries(roles).flatMap(([variant, its]) =>
              Object.entries(its).map(([name, can]) => [
                `${variant}.${name}`,
                can,
              ]),
            )
          : Object.entries(roles)
        ).map(([name, can], i) =>
          line(i ? "" : "roles", [`${name}: ${[can].flat().join(", ")}`]),
        ),
        line("patterns", v.patterns),
        line("motifs", v.motifs),
        line("windows", v.windows),
        line("layouts", v.layouts),
        line("fonts", v.fonts),
        line("slots", [
          ...v.slots.patterns,
          ...v.slots.windows.map((s) => `${s} (window)`),
        ]),
        // a line for each named choice, headed once
        ...Object.entries(v.choices).map(([name, values], i) =>
          line(i ? "" : "choices", [`${name}: ${values.join(", ")}`]),
        ),
        line("perturbations", v.perturbations),
        ...(v.variants.length ? [line("variants", v.variants)] : []),
      ].join("\n"),
    );
  },
  async compose(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { items: { type: "string" }, variant: { type: "string" } },
    });
    const [file, ...ids] = positionals;
    const gen = generatorOf(await loadConfig(file, io), "compose", io);
    const items = someItems(await loadItems(values, ids, io), values);
    if (!items.length) throw new UsageError("give some ids, or --items");
    if (!values.items) warnOf(gen, items, values, "compose", io);
    const { collection, added } = gen.compose(items);
    // a file is the series: its drafts get designs, written back; from stdin or arguments, the collection is printed
    if (!values.items || values.items === "-")
      return write(io, null, formatCollection(collection));
    if (added.length) writeTo(io, values.items, formatCollection(collection));
    io.stdout.write(
      added.length
        ? `composed ${quoted(added)} in ${values.items}\n`
        : `every item in ${values.items} has a design; nothing to write\n`,
    );
  },
  async draw(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        layout: { type: "string" },
        items: { type: "string" },
        item: { type: "string" },
        design: { type: "string" },
        variant: { type: "string" },
        size: { type: "string" },
        content: { type: "string", multiple: true },
        param: { type: "string", multiple: true },
        text: { type: "string", multiple: true },
        id: { type: "string" },
        strict: { type: "boolean" },
        out: { type: "string", short: "o" },
      },
    });
    const config = await loadConfig(positionals[0], io),
      gen = generatorOf(config, "draw", io);
    if (!values.layout) throw new UsageError("give --layout");
    checkLayout(config, values.layout);
    if (values.design && (values.items || values.item))
      throw new UsageError("give --items with --item, or --design, not both");
    if (!values.design && !(values.items && values.item))
      throw new UsageError(
        values.items
          ? "give the item to draw with --item"
          : values.item
            ? "give the items file that holds it with --items"
            : "give --items with --item, or --design",
      );
    let item;
    if (values.design) {
      const src = /^\s*[[{]/.test(values.design)
        ? values.design
        : await readText(values.design, io);
      const design = parseJSON(src, "the design");
      if (Array.isArray(design))
        throw new UsageError("--design takes one design, not a list");
      item = { ...cliItem("cli", values), design };
    } else {
      const items = await loadItems(values, [], io);
      item = items.find((it) => it.id === values.item);
      if (!item)
        throw new UsageError(
          `no item ${JSON.stringify(values.item)} in ${values.items === "-" ? "stdin" : values.items}`,
        );
      // a layout with a fixed design is drawn for a draft too
      if (
        item.design == null &&
        !Object.hasOwn(config.fixed ?? {}, values.layout)
      )
        throw new UsageError(
          `item ${JSON.stringify(item.id)} has no design; drawing doesn't compose: store one with moquette compose --items <file>`,
        );
    }
    const given = (list, what, typed) =>
      list ? pairs(list, what, typed) : undefined;
    // a design given alone is drawn with placeholders, and has only the variant --variant gives it; an item of the series
    // is checked for fields no layout reads
    if (values.design)
      warnOf(
        gen,
        [cliItem("cli", values)],
        values,
        "draw",
        io,
        () => "the design",
      );
    else warnOf(gen, [item], values, "draw", io);
    const { svg } = drawItem(
      gen,
      item,
      values.layout,
      {
        size: values.size ? parseSize(values.size) : undefined,
        id: values.id,
        content: typedContent(
          given(values.content, "--content"),
          values.design ? "the design" : `item ${JSON.stringify(item.id)}`,
          io,
        ),
        params: given(values.param, "--param", true),
        text: given(values.text, "--text"),
        placeholders: values.design ? true : undefined,
        images: imagesOf(values, io),
      },
      `pass --size WxH, or add it to ${values.design ? "" : "the item's sizes or "}the config's sizes`,
      values.design ? "the design" : undefined,
    );
    write(io, values.out, svg);
  },
  async render(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        items: { type: "string" },
        layouts: { type: "string" },
        variant: { type: "string" },
        strict: { type: "boolean" },
        out: { type: "string", short: "o" },
      },
    });
    const [file, ...ids] = positionals;
    const config = await loadConfig(file, io),
      gen = generatorOf(config, "render", io);
    if (!values.out) throw new UsageError("give a folder with -o");
    const items = someItems(await loadItems(values, ids, io), values);
    if (!items.length) throw new UsageError("give some ids, or --items");
    const names = values.layouts
      ?.split(",")
      .map((s) => checkLayout(config, s.trim()));
    // every layout, size and file name is checked, and every file drawn, before anything is written
    for (const item of items) if (!names) layoutsOf(config, item);
    // items named by ids as arguments are the CLI's, drawn with placeholders
    const placeholders = !values.items;
    warnOf(gen, items, values, "render", io);
    const images = imagesOf(values, io);
    const files = new Map(),
      jobs = [];
    for (const item of forDrawing(gen, items, values, "render", io))
      for (const name of names || layoutsOf(config, item)) {
        const f = `${fileSafe(item.id)}-${fileSafe(name)}.svg`;
        if (files.has(f))
          throw new UsageError(
            `items ${JSON.stringify(files.get(f).id)} and ${JSON.stringify(item.id)} would both be written to ${f}; make their ids differ in letters or digits`,
          );
        files.set(f, { id: item.id });
        jobs.push({
          item,
          layout: name,
          opts: placeholders ? { placeholders, images } : { images },
          hint: "add it to the item's sizes or the config's sizes",
        });
      }
    const svgs = drawAll(gen, jobs);
    [...files.values()].forEach((file, n) => {
      file.svg = svgs[n];
    });
    const dir = resolvePath(io.cwd, values.out);
    mkdirSync(dir, { recursive: true });
    for (const [f, { svg }] of files) writeFileSync(join(dir, f), `${svg}\n`);
    io.stdout.write(`wrote ${files.size} SVG files to ${values.out}\n`);
  },
  async gallery(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        items: { type: "string" },
        count: { type: "string" },
        variant: { type: "string" },
        strict: { type: "boolean" },
        out: { type: "string", short: "o" },
      },
    });
    const [file, ...ids] = positionals;
    const config = await loadConfig(file, io),
      gen = generatorOf(config, "gallery", io);
    let items = someItems(await loadItems(values, ids, io), values);
    // items named by ids as arguments, or made here, are the CLI's, drawn with placeholders
    const placeholders = !values.items;
    if (!items.length) {
      const count = values.count ? Number(values.count) : 6;
      if (!(Number.isInteger(count) && count > 0))
        throw new UsageError("--count must be a whole number above 0");
      items = Array.from({ length: count }, (_, i) =>
        cliItem(`item-${i + 1}`, values),
      );
    }
    for (const item of items) layoutsOf(config, item);
    warnOf(gen, items, values, "gallery", io);
    const rows = forDrawing(gen, items, values, "gallery", io).map((item) => ({
      item,
      layouts: layoutsOf(config, item),
    }));
    const images = imagesOf(values, io);
    // a layout's name may hold characters an SVG id can't; the row's and layout's indexes keep ids apart once they are replaced
    const svgs = drawAll(
      gen,
      rows.flatMap(({ item, layouts }, i) =>
        layouts.map((name, j) => ({
          item,
          layout: name,
          opts: {
            id: `r${i}-${j}-${String(name).replace(/[^\w.-]/g, "_")}`,
            images,
            ...(placeholders ? { placeholders } : {}),
          },
          hint: "add it to the item's sizes or the config's sizes",
        })),
      ),
    );
    write(io, values.out, galleryPage(rows, svgs, file));
  },
  async changes(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        items: { type: "string" },
        since: { type: "string" },
        sizes: { type: "string", multiple: true },
        json: { type: "boolean" },
        out: { type: "string", short: "o" },
      },
    });
    const [file, nextFile, ...rest] = positionals;
    if (rest.length)
      throw new UsageError(
        "give a config and a new config, or a config and --since",
      );
    if (nextFile && values.since)
      throw new UsageError("give a new config or --since, not both");
    if (!nextFile && values.since === undefined)
      throw new UsageError(
        file ? "give a new config or --since" : "give a config file",
      );
    if (!values.items) throw new UsageError("give the series with --items");
    const config = await loadConfig(file, io);
    const sizes = sizesOf(config, values.sizes);
    // the two sides: [label, generator, config]; the first is the one the library's call is made on
    let before, after, result;
    const items = await loadItems(values, [], io);
    if (values.since === undefined) {
      const next = await loadConfig(nextFile, io);
      before = ["current", generatorOf(config, "changes", io), config];
      after = ["new", generatorOf(next, "changes", io), next];
      result = before[1].changes(items, after[1], { sizes });
    } else {
      const gen = createGenerator(config, { upgrading: true });
      const { moquette: _, ...look } = config;
      before = [
        "the previous version",
        await previousOf(values.since, look, io),
        config,
      ];
      after = ["this version", gen, config];
      result = gen.changesSince(items, before[1], { sizes });
    }
    const lines = [
      ...changeLines("fixed", result.fixed),
      ...result.items.flatMap((entry) => changeLines(String(entry.id), entry)),
    ];
    if (values.json) write(io, null, compact(result));
    else
      write(
        io,
        null,
        lines.length ? lines.join("\n") : "no item draws differently",
      );
    if (!values.out) return;
    if (!lines.length) {
      io.stderr.write(
        `moquette changes: nothing is listed; ${values.out} isn't written\n`,
      );
      return;
    }
    const placeholders = values.since === undefined;
    writeTo(
      io,
      values.out,
      changesPage(
        changeRows(
          result,
          items,
          before,
          after,
          sizes,
          placeholders,
          placeholders ? "renewed" : null,
        ),
        [before[0], after[0]],
        `changes: ${file}`,
      ),
    );
    io.stderr.write(`moquette changes: wrote ${values.out}\n`);
  },
  async darkness(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        items: { type: "string" },
        image: { type: "string", multiple: true },
        across: { type: "string" },
        check: { type: "boolean" },
      },
    });
    if (positionals.length > 1)
      throw new UsageError("give one config, and the series with --items");
    const gen = generatorOf(
      await loadConfig(positionals[0], io),
      "darkness",
      io,
    );
    if (!values.items) throw new UsageError("give the series with --items");
    const across =
      values.across === undefined ? undefined : Number(values.across);
    if (
      across !== undefined &&
      !(Number.isInteger(across) && across >= 8 && across <= 128)
    )
      throw new UsageError("--across must be a whole number from 8 to 128");
    const names = values.image ?? reliefsIn(gen);
    if (!names.length)
      throw new UsageError(
        "this config reads no image as a relief; name the images to measure with --image",
      );
    const items = someItems(await loadItems(values, [], io), values),
      read = imagesOf(values, io),
      where = values.items === "-" ? "stdin" : values.items;
    const changed = [],
      failed = [],
      measured = [];
    for (const item of items) {
      const content = { ...item.content };
      let news = false;
      for (const name of names) {
        const value = own(content, name),
          src = typeof value === "string" ? value : value?.src;
        if (!src) continue;
        const at = `item ${JSON.stringify(item.id)}: image ${JSON.stringify(name)}`,
          stored = (typeof value === "object" && value.darkness) || null;
        try {
          const darkness = await measuredAgain(
            imageBytes(src, read),
            stored,
            across,
          );
          if (darkness === stored) continue;
          content[name] = {
            ...(typeof value === "object" ? value : { src }),
            darkness,
          };
          news = true;
          changed.push(`${at}${stored ? "" : " (new)"}`);
        } catch (e) {
          failed.push(`${at}: ${e.message}`);
        }
      }
      measured.push(news ? { ...item, content } : item);
    }
    if (failed.length)
      throw new Error(
        `these images can't be measured; nothing was written:\n  ${failed.join("\n  ")}`,
      );
    if (values.check) {
      if (changed.length)
        throw new Error(
          `--check: the darkness of these is missing or out of date; run moquette darkness without --check:\n  ${changed.map((line) => line.replace(" (new)", " (missing)")).join("\n  ")}`,
        );
      return io.stdout.write(
        `the darkness of every image in ${where} is up to date\n`,
      );
    }
    if (values.items === "-")
      return write(io, null, formatCollection(measured));
    if (changed.length) writeTo(io, values.items, formatCollection(measured));
    io.stdout.write(
      changed.length
        ? `stored the darkness of these in ${where}:\n  ${changed.join("\n  ")}\n`
        : `the darkness of every image in ${where} is up to date; nothing to write\n`,
    );
  },
  async refit(args, io) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { items: { type: "string" } },
    });
    if (positionals.length > 1)
      throw new UsageError("give one config: the new one");
    const gen = generatorOf(await loadConfig(positionals[0], io), "refit", io);
    if (!values.items) throw new UsageError("give the series with --items");
    const text = await readText(values.items, io);
    let items;
    try {
      items = parseCollection(text);
    } catch (e) {
      throw new Error(
        `${values.items === "-" ? "stdin" : values.items}: ${e.message}`,
      );
    }
    someItems(items, values);
    const { collection, renewed } = gen.refit(items);
    const out = formatCollection(collection);
    if (values.items === "-") {
      write(io, null, out);
      io.stderr.write(
        renewed.length
          ? `moquette refit: renewed ${quoted(renewed)}\n`
          : "moquette refit: no design renewed\n",
      );
      return;
    }
    if (out === text)
      return io.stdout.write(
        `every design in ${values.items} is drawn as it is stored; nothing to write\n`,
      );
    writeTo(io, values.items, out);
    io.stdout.write(
      renewed.length
        ? `renewed ${quoted(renewed)} in ${values.items}\n`
        : isDeepStrictEqual(collection, items)
          ? `no design renewed; wrote ${values.items} one item per line\n`
          : `no design renewed; stored the filled-in choices in ${values.items}\n`,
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
    // some of the library's errors begin with the call's name, which is the command's
    const message = e.message.startsWith(`${command}: `)
      ? e.message.slice(command.length + 2)
      : e.message;
    io.stderr.write(
      `moquette ${command}: ${message}\n${usage ? `\n${HELP[command]}\n` : ""}`,
    );
    return 1;
  }
}
