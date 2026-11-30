# CLI

```sh
npx moquette <command> [options]
```

The CLI requires Node 20+. Every command except `init` reads a **config file**:
- a JSON file, or a JS module (`.js`, `.mjs` or `.cjs`) whose default export is the config;
- the config is the object passed to `createGenerator`;
- it may also contain `sizes: { <layout>: [width, height] }`, which `draw`, `render` and `gallery` use when no size is given.

[`examples/indigo.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/indigo.json) and [`examples/geometric.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/geometric.json) are complete configs.

**Errors:** a command that fails prints the error to stderr and exits with status 1. Usage errors also print the command's help.

## init

```sh
moquette init [file] [--force]
```

Writes a starter config (default `moquette.json`) with a palette, patterns, motifs, windows and layouts with sizes. It refuses to overwrite an existing file unless `--force` is given.

## vocabulary

```sh
moquette vocabulary <config> [--json]
```

Lists the colours, patterns (with open patterns expanded per motif), motifs, windows, fonts, layouts and slots. `--json` prints `gen.vocabulary`.

## compose

```sh
moquette compose <config> [seed …] [--items <file | ->]
```

Prints the designs as a JSON array. Items are either the seeds given as arguments, or a JSON array read from a file (or from stdin with `-`). Each array entry is a seed or an item (`{ "seed": …, "pinned": { … } }`). An item's `text`, `content` and `params`, used by `render` and `gallery`, are ignored here.

```sh
moquette compose examples/indigo.json first-post second-post > designs.json
echo '[{"seed": "a", "pinned": {"base": "indigo"}}, "b"]' | moquette compose examples/indigo.json --items -
```

## draw

```sh
moquette draw <config> --layout <name> (--design <file | json | -> | --seed <seed>) [options]
```

Prints one SVG, or writes it with `-o`.

| option | meaning |
|---|---|
| `--layout <name>` | layout to draw (required) |
| `--design <file \| json \| ->` | the design: a file, inline JSON, or `-` for stdin. It must be a single design, not an array |
| `--seed <seed>` | compose a design for this seed alone instead. It can differ from the same seed's design in a sequence, which also depends on the items before it |
| `--size <W>x<H>` | surface size; default `sizes[layout]` from the config |
| `--content <slot>=<url>` | image in the cutout filled by that pattern slot; repeatable |
| `--param <name>=<value>` | value for `param(name)` in the layout; numbers and `true`/`false` are converted; repeatable |
| `--text <field>=<text>` | text for the layout's text nodes, kept as text; repeatable |
| `--id <prefix>` | id prefix |
| `-o, --out <file>` | output file |

```sh
moquette draw examples/indigo.json --seed first-post --layout poster -o poster.svg
moquette compose examples/indigo.json a b | jq '.[1]' | moquette draw examples/indigo.json --design - --layout badge
```

## render

```sh
moquette render <config> (--items <file | -> | seed …) -o <folder> [--layouts a,b]
```

Composes the items, then writes `<seed>-<layout>.svg` for every item and layout, plus `designs.json`. An item in `--items` may also carry what it is drawn with, as `draw` takes it: `text`, `content` and `params`. `compose` ignores these, so one file serves both:

```json
[
  { "seed": "heat-wave", "text": { "title": "Heat Wave", "artist": "The Sundown Players" } },
  { "seed": "cold-snap", "text": { "title": "Cold Snap", "artist": "Mavis Tull" } }
]
```

By default it draws every layout that has an entry in `sizes`. In file names, each run of characters other than ASCII letters, digits, `_`, `.` and `-` in a seed or layout name becomes one `-`, and a `-` left at either end is dropped: `carte-été` becomes `carte--t`. Every layout and file name is checked before anything is written: an unknown layout, or two seeds that would share a file name, is an error.

## gallery

```sh
moquette gallery <config> [--items <file | -> | seed …] [--count <n>] [-o page.html]
```

Writes an HTML page showing each design in every layout that has an entry in `sizes`, one row per design. Without items, it composes `--count` designs (default 6) from the seeds `item-1`, `item-2` and so on.
