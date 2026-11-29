# CLI

```sh
npx moquette <command> [options]
```

The CLI requires Node 20+. Every command except `init` reads a **config file**:
- a JSON file, or a JS module whose default export is the config;
- the config is the object passed to `createGenerator`;
- it may also contain `sizes: { <layout>: [width, height] }`, which `draw`, `render` and `gallery` use when no size is given.

[`examples/indigo.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/indigo.json) and [`examples/geometric.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/geometric.json) are complete configs.

**Errors:** a command that fails prints the error to stderr and exits with status 1. Usage errors also print the command's help.

## init

```sh
moquette init [file] [--force]
```

Writes a starter config (default `moquette.json`) with an 8-colour palette, six recipes, three shapes, two outlines and four layouts with sizes. It refuses to overwrite an existing file unless `--force` is given.

## vocabulary

```sh
moquette vocabulary <config> [--json]
```

Lists the colours, patterns (with open recipes expanded per shape), shapes, outlines, layouts and roles. `--json` prints `gen.vocabulary`.

## compose

```sh
moquette compose <config> [seed …] [--items <file | ->]
```

Prints the looks as a JSON array. Items are either the seeds given as arguments, or a JSON array read from a file (or from stdin with `-`). Each array entry is a seed or an item (`{ "seed": …, "pinned": { … } }`).

```sh
moquette compose examples/indigo.json first-post second-post > looks.json
echo '[{"seed": "a", "pinned": {"base": "indigo"}}, "b"]' | moquette compose examples/indigo.json --items -
```

## draw

```sh
moquette draw <config> --layout <name> (--look <file | json | -> | --seed <seed>) [options]
```

Prints one SVG, or writes it with `-o`.

| option | meaning |
|---|---|
| `--layout <name>` | layout to draw (required) |
| `--look <file \| json \| ->` | the look: a file, inline JSON, or `-` for stdin. It must be a single look, not an array |
| `--seed <seed>` | compose a look for this seed alone instead |
| `--size <W>x<H>` | surface size; default `sizes[layout]` from the config |
| `--content <role>=<url>` | image for a cutout's role; repeatable |
| `--param <name>=<value>` | value for `param(name)` in the layout; numbers and `true`/`false` are converted; repeatable |
| `--id <prefix>` | id prefix |
| `-o, --out <file>` | output file |

```sh
moquette draw examples/indigo.json --seed first-post --layout poster -o poster.svg
moquette compose examples/indigo.json a b | jq '.[1]' | moquette draw examples/indigo.json --look - --layout badge
```

## render

```sh
moquette render <config> (--items <file | -> | seed …) -o <folder> [--layouts a,b]
```

Composes the items, then writes `<seed>-<layout>.svg` for every item and layout, plus `looks.json`. By default it draws every layout that has an entry in `sizes`. Characters other than letters, digits, `.` and `-` in a seed become `-` in file names.

## gallery

```sh
moquette gallery <config> [--items <file | -> | seed …] [--count <n>] [-o page.html]
```

Writes an HTML page showing each look in every layout that has an entry in `sizes`, one row per look. Without items, it composes `--count` looks (default 6) from the seeds `item-1`, `item-2` and so on.
