# CLI

The CLI reads the look from a config file and the items from a collection file. It writes a design into the file for each new item, and draws the items.

```sh
npx moquette <command> [options]
```

The CLI requires Node 20+. Every command except `init` reads a **config file**:
- a JSON file, or a JS module (`.js`, `.mjs` or `.cjs`) whose default export is the config;
- it holds the look: the object passed to `createGenerator`. A config whose `moquette` names another version is refused, as `createGenerator` refuses it ([The look's version](/guide/designs#the-look-s-version)); the CLI has no `upgrading` option.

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

## The items file

`compose`, `draw`, `render` and `gallery` read a series from `--items <file>`, or from stdin with `--items -`. The file is a collection, as `parseCollection` reads it: a JSON array of items in the series' order, each `{ id, text, content, params, sizes, data, design }`.

```json
[
  {"id":"heat-wave","text":{"title":"Heat Wave","artist":"The Sundown Players"}},
  {"id":"cold-snap","text":{"title":"Cold Snap","artist":"Mavis Tull"},"sizes":{"sleeve":[300,300]}}
]
```

An image in an item's `content` that is a path, such as `images/low-tide.png`, is a file beside the items file, read from the items file's folder (the working folder with `--items -`). `draw`, `render` and `gallery` write its bytes into the SVG as a `data:` URL ([Image paths](/guide/drawing#image-paths)), so their SVG files and the gallery page hold their images, wherever they are written and opened. A path with a `..` segment or a `\` is refused.

An item without a design is a draft. Only `compose` writes the file: it stores a design for each draft. `draw`, `render` and `gallery` read it and never write it.

A file that isn't a collection is refused with `checkCollection`'s message, prefixed with the file name (or `stdin`). `compose`, `render` and `gallery` refuse a file that holds no items, with `<file> holds no items` (or `stdin holds no items`). In 0.2, `parseCollection` refuses an item with 0.1's `seed` or `pinned`: an item is named by `id`, and holds a whole design as `design`.

Instead of `--items`, `compose`, `render` and `gallery` take ids as arguments: each is a draft `{ "id": … }`. Giving both is an error.

## One file for the series

The items file is the series: the CLI keeps its designs in it, and writes no other file of designs.

1. Add items to the file, in the series' order, each with an `id` and its `text`, `content`, `params` and `sizes`.
2. `moquette compose <config> --items <file>` gives each draft a design and writes it into the item's line. Stored designs are unchanged.
3. `moquette render` and `moquette gallery` draw the items, and never write the file. A draft is drawn with the design `compose` gives it on that run, with a warning; `--strict` makes a draft an error, for builds that must draw only stored designs.
4. `moquette draw <config> --items <file> --item <id> --layout <name>` draws one stored item.

```sh
moquette compose moquette.json --items posts.json
moquette render moquette.json --items posts.json -o covers/ --strict
```

Removing or reordering lines, or changing an item's text, leaves every stored design as it is. See [Collections and changes](/guide/collections).

## compose

```sh
moquette compose <config> (--items <file | -> | id …)
```

Gives every draft a design, composed after the items before it in the series' order, as `compose` in the library does. Stored designs and every other field are unchanged.

- With `--items <file>`, it writes the collection back to the file with `formatCollection`: one item per line, its keys in the order `id`, `text`, `content`, `params`, `sizes`, `data`, `design`. If the file was already in that form, a draft's line gains its design and no other line changes; a file in any other form, such as pretty-printed JSON, is rewritten whole in that form. With no drafts, the file isn't written.
- With `--items -` or ids as arguments, it prints the collection to stdout.

```sh
moquette compose examples/indigo.json --items items.json
moquette compose examples/indigo.json first-post second-post
```

## draw

```sh
moquette draw <config> --layout <name> (--items <file | -> --item <id> | --design <file | json | ->) [options]
```

Draws one item with its stored design, and prints one SVG or writes it with `-o`. Drawing doesn't compose: an item without a design is an error, but for a layout with a [fixed design](/guide/layouts#fixed-designs), which is drawn for any item. `--design` draws a bare design, as an item with no other fields, with placeholders for the fields it lacks ([Missing fields](/guide/drawing#missing-fields)).

| option | meaning |
|---|---|
| `--layout <name>` | layout to draw (required) |
| `--items <file \| ->` | the series that holds the item |
| `--item <id>` | the id of the item to draw |
| `--design <file \| json \| ->` | a design instead of an item: a file, inline JSON, or `-` for stdin. It must be a single design, not an array |
| `--size <W>x<H>` | size of this drawing |
| `--content <name>=<url>` | an image, shown in the cutouts whose `content` names it: a URL, or a path read from the working folder (`--content label=shots/a.png` reads `./shots/a.png`); repeatable |
| `--param <name>=<value>` | value for `param(name)` and `lookup(name, …)` in the layout; numbers and `true`/`false` are converted; repeatable |
| `--text <field>=<text>` | text for the layout's text nodes, kept as text; repeatable |
| `--id <prefix>` | SVG id prefix |
| `--strict` | also fail, writing nothing, if the item has fields no layout reads |
| `-o, --out <file>` | output file |

`--text`, `--content` and `--param` are laid over the item's `text`, `content` and `params` field by field, for this drawing only. The size is `--size`, else the item's `sizes[layout]`, else the config's `sizes[layout]`, as `draw` in the library takes it; with none, it is an error.

An item missing a field the drawing requires is an error naming the item, the layout and every field, and the exit status is 1. Fields of the item that no layout reads are listed on stderr as a warning, as `gen.problems` reports them; with `--strict`, they are an error.

```sh
moquette draw examples/indigo.json --items items.json --item first-post --layout poster -o poster.svg
moquette draw examples/indigo.json --design design.json --layout badge --size 120x120
```

## render

```sh
moquette render <config> (--items <file | -> | id …) -o <folder> [--layouts a,b] [--strict]
```

Writes `<id>-<layout>.svg` for every item and every layout it has a size for, drawn with its `text`, `content` and `params`. An item has a size for a layout when its `sizes` or the config's `sizes` gives one; the size is taken as `draw` takes it. `--layouts a,b` draws only those layouts, and a layout in it with no size for an item is an error naming the item and the layout.

- A draft is drawn with the design `compose` gives it on this run, in the series' order, and a warning listing the drafts goes to stderr. The design isn't stored. A layout with a [fixed design](/guide/layouts#fixed-designs) is drawn with it, for drafts too.
- A drawing that needs a field its item doesn't have is an error: the message lists every such drawing, with the item, the layout and the fields, the exit status is 1, and nothing is written.
- Fields of the items that no layout reads are listed on stderr as a warning.
- With `--strict`, a draft or a field no layout reads is an error: the message lists them, the exit status is 1, and nothing is written.
- Items named by ids as arguments have no fields: they are drawn with placeholders ([Missing fields](/guide/drawing#missing-fields)).

In file names, each run of characters other than ASCII letters, digits, `_`, `.` and `-` in an id or layout name becomes one `-`, and a `-` left at either end is dropped: `carte-été` becomes `carte--t`. Every layout, size and file name is checked, and every SVG drawn, before anything is written: an unknown layout, a missing size, or two ids that would share a file name, is an error.

## gallery

```sh
moquette gallery <config> [--items <file | -> | id …] [--count <n>] [--strict] [-o page.html]
```

Writes an HTML page showing each item in every layout it has a size for, one row per item. Drafts, missing and unread fields, `--strict` and ids as arguments are handled as in `render`. Without items, it draws `--count` drafts (default 6) with the ids `item-1`, `item-2` and so on, with placeholders.
