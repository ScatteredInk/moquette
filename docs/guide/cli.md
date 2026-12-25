# CLI

The CLI reads the look from a config file and the items from a collection file. It writes a design into the file for each new item, draws the items, and lists and applies the changes a new look or a new moquette version makes to them.

```sh
npx moquette <command> [options]
```

The CLI requires Node 20+. Every command except `init` reads a **config file**:
- a JSON file, or a JS module (`.js`, `.mjs` or `.cjs`) whose default export is the config;
- it holds the look: the object passed to `createGenerator`.

A config whose `moquette` names another version is refused, as `createGenerator` refuses it ([The look's version](/guide/designs#the-look-s-version)), by every command but `changes --since`. The message names the CLI's way through, `moquette changes <config> --items <file> --since <moquette>`, in place of `changesSince`:

```
moquette draw: the look's designs were approved under moquette 0.5; this is 0.6: list the items that draw differently with moquette changes <config> --items <file> --since <moquette>, then set the look's moquette to "0.6"
```

See [Upgrading](#upgrading). The CLI never writes a config.

[`examples/indigo.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/indigo.json) and [`examples/geometric.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/geometric.json) are complete configs.

Every command that reads a config warns on stderr of a colour listed in a role's [`from`](/guide/colour#roles) that no design can have there:

```
moquette compose: warning: colours no design can have in their role:
  roles.a.from: orange, gold
```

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

Lists the colours, what each [colour role](/guide/colour#roles) can have (for each variant, in a config with variants), patterns (with open patterns expanded per motif), motifs, windows, fonts, layouts and slots, the [perturbations](/guide/perturbations), moquette's and then the look's own, and the look's [named choices](/guide/choices), each on a line with its values, and [variants](/guide/variants), if it has any. `--json` prints `gen.vocabulary` with `roles`, what `gen.roles()` gives (or, in a config with variants, each variant's); in it `choices` is `{}` and `variants` `[]` in a look without them.

## The items file

`compose`, `draw`, `render`, `gallery`, `changes` and `refit` read a series from `--items <file>`, or from stdin with `--items -`. The file is a collection, as `parseCollection` reads it: a JSON array of items in the series' order, each `{ id, variant, text, content, params, sizes, data, design }`.

```json
[
  {"id":"heat-wave","text":{"title":"Heat Wave","artist":"The Sundown Players"}},
  {"id":"cold-snap","text":{"title":"Cold Snap","artist":"Mavis Tull"},"sizes":{"sleeve":[300,300]}}
]
```

An image in an item's `content` that is a path, such as `photos/botany-bay-1965.jpg`, is a file beside the items file, read from the items file's folder (the working folder with `--items -`). `draw`, `render` and `gallery` write its bytes into the SVG as a `data:` URL ([Image paths](/guide/drawing#image-paths)), so their SVG files and the gallery page hold their images, wherever they are written and opened. A path with a `..` segment or a `\` is refused. An image `{ "src": "photos/botany-bay-1965.jpg", "show": [0.2, 0.25, 0.4, 0.45] }` shows that part in every cutout ([The part of an image](/guide/drawing#the-part-of-an-image)). For such a part, and for a cutout with `fit: 'contain'`, the image's size is read from the file.

An item without a design is a draft. Only `compose`, `refit` and `darkness` write the file: `compose` stores a design for each draft, `refit` stores the designs of a new look, and `darkness` stores the numbers of the images that patterns follow. `draw`, `render`, `gallery` and `changes` read it and never write it.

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

Removing or reordering lines, or changing an item's text, leaves every stored design as it is. See [Collections and changes](/guide/collections). A change to the config is checked with `changes` and applied with `refit` ([Changing the look](#changing-the-look)).

## compose

```sh
moquette compose <config> (--items <file | -> | id … [--variant <name>])
```

Gives every draft a design, composed after the items before it in the series' order, as `compose` in the library does. Stored designs and every other field are unchanged.

- With `--items <file>`, it writes the collection back to the file with `formatCollection`: one item per line, its keys in the order `id`, `variant`, `text`, `content`, `params`, `sizes`, `data`, `design`. If the file was already in that form, a draft's line gains its design and no other line changes; a file in any other form, such as pretty-printed JSON, is rewritten whole in that form. With no drafts, the file isn't written.
- With `--items -` or ids as arguments, it prints the collection to stdout.
- In a config with [variants](/guide/variants), each item in the file names its own variant. `--variant <name>` gives one to the items named by ids, here and in `render` and `gallery`; without it, they take the config's `defaultVariant`. It is refused with `--items`. In a config without variants, it is reported as a field no layout reads: a warning, and an error with `--strict`, where the command has it.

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
| `--variant <name>` | the [variant](/guide/variants) `--design` is drawn in (default: the config's `defaultVariant`); refused with `--items` |
| `--size <W>x<H>` | size of this drawing |
| `--content <name>=<url>` | an image, shown in the cutouts whose `content` names it: a URL, or a path read from the working folder (`--content label=shots/a.png` reads `./shots/a.png`), showing the whole image; repeatable |
| `--param <name>=<value>` | value for `param(name)` and `lookup(name, …)` in the layout; numbers and `true`/`false` are converted; repeatable |
| `--text <field>=<text>` | text for the layout's text nodes, kept as text; repeatable |
| `--id <prefix>` | SVG id prefix |
| `--strict` | also fail, writing nothing, if the item has fields no layout reads, or colours that don't keep to the look's [roles](/guide/colour#roles) |
| `-o, --out <file>` | output file |

`--text`, `--content` and `--param` are laid over the item's `text`, `content` and `params` field by field, for this drawing only. The size is `--size`, else the item's `sizes[layout]`, else the config's `sizes[layout]`, as `draw` in the library takes it; with none, it is an error.

An item missing a field the drawing requires is an error naming the item, the layout and every field, and the exit status is 1. Fields of the item that no layout reads, and colours of its design that don't keep to the look's [roles](/guide/colour#roles), are listed on stderr as warnings, as `gen.problems` reports them; with `--strict`, they are an error.

```sh
moquette draw examples/indigo.json --items items.json --item first-post --layout poster -o poster.svg
moquette draw examples/indigo.json --design design.json --layout badge --size 120x120
```

## render

```sh
moquette render <config> (--items <file | -> | id … [--variant <name>]) -o <folder> [--layouts a,b] [--strict]
```

Writes `<id>-<layout>.svg` for every item and every layout it has a size for, drawn with its `text`, `content` and `params`. An item has a size for a layout when its `sizes` or the config's `sizes` gives one; the size is taken as `draw` takes it. `--layouts a,b` draws only those layouts, and a layout in it with no size for an item is an error naming the item and the layout.

- A draft is drawn with the design `compose` gives it on this run, in the series' order, and a warning listing the drafts goes to stderr. The design isn't stored. A layout with a [fixed design](/guide/layouts#fixed-designs) is drawn with it, for drafts too.
- A drawing that needs a field its item doesn't have is an error: the message lists every such drawing, with the item, the layout and the fields, the exit status is 1, and nothing is written.
- Fields of the items that no layout reads, and colours that don't keep to the look's [roles](/guide/colour#roles), are listed on stderr as warnings.
- With `--strict`, a draft, a field no layout reads or a colour that doesn't keep to its role is an error: the message lists them, the exit status is 1, and nothing is written.
- Items named by ids as arguments have no fields: they are drawn with placeholders ([Missing fields](/guide/drawing#missing-fields)).

In file names, each run of characters other than ASCII letters, digits, `_`, `.` and `-` in an id or layout name becomes one `-`, and a `-` left at either end is dropped: `carte-été` becomes `carte--t`. Every layout, size and file name is checked, and every SVG drawn, before anything is written: an unknown layout, a missing size, or two ids that would share a file name, is an error.

## gallery

```sh
moquette gallery <config> [--items <file | -> | id …] [--count <n>] [--variant <name>] [--strict] [-o page.html]
```

Writes an HTML page showing each item in every layout it has a size for, one row per item. Drafts, missing and unread fields, `--strict` and ids as arguments are handled as in `render`. Without items, it draws `--count` drafts (default 6) with the ids `item-1`, `item-2` and so on, with placeholders.

## darkness

```sh
moquette darkness <config> --items <file | -> [--image <name>]… [--across <n>] [--check]
```

Measures the images that the config's patterns read as reliefs, as [`engrave`](/guide/perturbations#images) does, and stores each one's [darkness](/guide/drawing#an-image-s-darkness) in the items file, beside the image. `draw`, `render` and `gallery` refuse an item without it, naming this command.

- It covers every image the config reads so, on every item that has one. `--image <name>`, which can be repeated, measures the images of that name instead, whether or not the config reads them.
- `--across <n>` lays that many cells along each image's shorter side, from 8 to 128. Without it, an image has as many as it already has, or 64.
- An image that has numbers is measured again. If it has the size it had and no cell is more than one step of 64 out, the stored numbers are kept, so a run changes nothing that is right; otherwise they are replaced. The images measured anew are listed. With `--items -`, the collection is printed instead.
- With `--check` it writes nothing, and exits with status 1 if any numbers are missing or out of date, listing them: run it where a site is built, so that an image changed under the same name is noticed.
- An image is a path beside the items file or a `data:` URL. One at another URL needs the library's `toDarkness`. If any image can't be read or measured, every such image is listed, nothing is written and the exit status is 1.

```sh
moquette darkness look.json --items items.json
moquette draw look.json --items items.json --item low-tide --layout sleeve -o low-tide.svg
```

## changes

```sh
moquette changes <config> <new-config> --items <file | -> [--sizes <layout>=<W>x<H>] [--json] [-o page.html]
moquette changes <config> --items <file | -> --since <moquette> [--sizes <layout>=<W>x<H>] [--json] [-o page.html]
```

Lists the stored items that draw differently, in the series' order. It changes nothing, and exits with status 0 whatever it lists.

- With `<new-config>`, it lists what `gen.changes(collection, next, { sizes })` lists, `gen` made from `<config>` and `next` from `<new-config>` ([Changing the look](/guide/collections#changing-the-look)). Both configs are refused if their `moquette` names another version.
- With `--since <moquette>`, it lists what `gen.changesSince(collection, previous, { sizes })` lists ([Upgrading](/guide/designs#upgrading)). `gen` is made from `<config>` with `upgrading: true`, so a config with `moquette` naming any version, or without it, is accepted. `previous` is made by the installed copy's `createGenerator`, from the same `<config>`, without `moquette` and with the fonts the CLI loaded. A `<config>` with options added after that version is refused by it; see [Upgrading](#upgrading). An error that copy throws is printed beginning `the previous version: `.
- A run takes `<new-config>` or `--since`, not both and not neither.

| option | meaning |
|---|---|
| `--items <file \| ->` | the series (required) |
| `--since <moquette>` | the previous version: an installed copy of moquette. A value beginning `.` or `/` is a path from the working folder, to the copy's folder or its entry file; any other value is a package name, found from the working folder as a project there finds it |
| `--sizes <layout>=<W>x<H>` | a size each item is also compared at in that layout, given to the library as `sizes`; repeatable |
| `--json` | print the library's result as JSON |
| `-o, --out <page.html>` | also write a page showing each layout that differs or has an error, drawn before beside after |

The CLI installs nothing: the previous version is installed beside this one first, under another package name (`npm install moquette-0.4@npm:moquette@0.4.0`, then `--since moquette-0.4`), or in another folder (`npm install --prefix old moquette@0.4.0`, then `--since ./old/node_modules/moquette`). `npx` runs one version only.

For each item listed, it prints these lines, each only if there is something to say:

| what is listed | line |
|---|---|
| the layouts that differ | `<id>  <layouts>` |
| each layout a side can't draw, or a design it can't draw at all | `<id>  error: <error>`, one line per error |
| the layouts not compared, for lack of a size | `<id>  not compared: <layouts>` |

Layouts with a [fixed design](/guide/layouts#fixed-designs), compared once, come first, in the same lines with `fixed` in place of the id. With nothing listed, it prints `no item draws differently`. Layouts are separated by `, `. With `<new-config>`, each of an item's problems against `<new-config>` follows on its own line, indented by two spaces, as `<problem>: <kind>.<field>`, with the value of an unmatched param and `in "<layout>"` where the problem has them. An item listed only for its problems has a line of its id alone.

```sh
moquette changes records.json records.next.json --items items.json
# for-auntie-lorna  error: the new look can't draw its design: "petals" is not a pattern here
moquette changes records.json --items items.json --since ./previous.mjs
# no item draws differently
```

A layout with no size, from the item's `sizes`, `<config>`'s `sizes` or `--sizes`, is listed as not compared, so `no item draws differently` means every layout compared was drawn. Give it a size with `--sizes`.

`-o` writes an HTML page with a row for each layout that differs or has an error, of each listed item, labelled with the id and the layout, showing the drawing before (the current look, or the previous version) beside the drawing after (the new look, or this version). A fixed layout is shown once. An item whose design a side can't draw at all is shown in every layout the config or `--sizes` gives it a size for. If `<new-config>` is the side that can't, the new side shows the design `refit` would give the item, captioned `renewed`; in a look without a palette, where `refit` fails, the new side is left out. Any other side that can't draw a layout is left out. Items listed only for problems or as not compared aren't drawn. The drawings are made as the list was compared: at the size each config resolves for the item, else the first `--sizes` given for the layout (for a fixed layout the config gives no size, the first a stored item gives it); with placeholders for missing fields with `<new-config>`, and with only the size and an SVG id prefix with `--since`; and with an image path written as the path, reading no file. With nothing listed, no page is written. The page's name, or that none was written, goes to stderr.

## refit

```sh
moquette refit <new-config> --items <file | ->
```

Applies a changed config to the series with `next.refit(collection)` ([Changing the look](/guide/collections#changing-the-look)), `next` made from `<new-config>`. Each stored design `<new-config>` can draw is kept, with the choices `draw` fills in for slots it lacks, and the first value of each [named choice](/guide/choices) it lacks, stored on it. Each design it can't draw at all is renewed: given a new design that keeps every choice `<new-config>` accepts. Drafts, and every field but `design`, are unchanged.

- With `--items <file>`, it writes the collection back to the file with `formatCollection`, as `compose` writes it: one item per line, so only the changed items' lines differ. If the text is unchanged, the file isn't written. It prints the renewed ids, or that no design was renewed and only filled-in choices were stored.
- With `--items -`, it prints the collection to stdout, and the renewed ids go to stderr.
- In a look without a palette, it fails with the library's message, `the look has no palette`.

```sh
moquette refit records.next.json --items items.json
# renewed "for-auntie-lorna" in items.json
```

## Changing the look

1. Write the edited look as a new config, such as `records.next.json`, or keep the old one, such as `git show HEAD:records.json > old.json`.
2. `moquette changes records.json records.next.json --items items.json -o changes.html` lists the items the edit draws differently, and shows them before beside after.
3. `moquette refit records.next.json --items items.json` stores the new look's designs in the items file.
4. Replace the old config with the new one: `mv records.next.json records.json`. Until then, the old config may not draw a renewed item.

## Upgrading

A config whose `moquette` names the version its designs were approved under is refused by a newer or older moquette ([The look's version](/guide/designs#the-look-s-version)). To move it to the installed version:

1. Install the previous version beside this one: `npm install moquette-0.5@npm:moquette@0.5.0`, or `moquette-0.4@npm:moquette@0.4.0` or `moquette-0.3@npm:moquette@0.3.0` for a config from 0.4 or 0.3.
2. Make the edits the installed version needs to draw the config as before, if any. A config from 0.5 needs none. For a config from 0.4, make those in [From 0.4 to 0.5](#from-0-4-to-0-5); for one from 0.3, those in [From 0.3 to 0.4](#from-0-3-to-0-4) too.
3. `moquette changes records.json --items items.json --since moquette-0.5 -o changes.html` lists the items that draw differently, and shows them drawn by both versions. If the config was edited, `--since` names a module that gives the previous version the config from before the edits, as below.
4. Set the config's `moquette` to the installed version, such as `"0.6"`, before running any other command. Or keep the previous minor version pinned, with `moquette` unchanged.

The only edits made to a config during an upgrade are those that keep its drawings as they were. The new version's look features are adopted afterwards, as a look change checked with `changes` and applied with `refit`.

### From 0.4 to 0.5

The edits are in [From 0.4 to 0.5](/guide/designs#from-0-4-to-0-5) in Designs and determinism. With files, using the [records example](/examples/records) as it was in 0.4:

**1. Keep the 0.4 config.** Copy the config, as 0.4 draws it: `cp records.json records-0.4.json`.

**2. Write the roles.** `changes --since` prints them:

```sh
moquette changes records.json --items items.json --since moquette-0.4
# moquette changes: the look has palette.loud, palette.ink, palette.fixed: a look lists its colour roles, as roles, in their place
# Stored designs draw as they did with
# roles: {
#   "base": {},
#   …
```

Put `roles` in `records.json`, and take out the keys the first line names. Make the other edits the config needs.

**3. Give 0.4 its own config.** 0.4 refuses the edited config, so write a module, `previous.mjs`, that gives it the copy, with the fonts the CLI loaded:

```js
import { readFileSync } from 'node:fs';
import { createGenerator as previousVersion } from 'moquette-0.4';

const look = JSON.parse(readFileSync(new URL('records-0.4.json', import.meta.url), 'utf8'));
export const createGenerator = ({ fonts }) => previousVersion({ ...look, fonts });
```

**4. Compare.**

```sh
moquette changes records.json --items items.json --since ./previous.mjs -o changes.html
# no item draws differently
```

**5. Set the version.** Set `"moquette"` in `records.json` to the installed version, `"0.6"`. Until then, the other commands refuse a config whose `moquette` is `"0.4"`.

**6. Look for colours under their contrast.** 0.4 could give a design an accent with less contrast than the roles printed ask for ([Colours under their contrast](/guide/designs#colours-under-their-contrast)). It draws the same, so `changes --since` doesn't list it. `render`, `gallery` and `draw` warn of it, and refuse it with `--strict`. With designs 0.4 composed for `indigo.json`:

```sh
moquette render indigo.json --items items.json --strict -o out
# moquette render: --strict: colours that don't keep to the look's roles; nothing was written:
#   item "item-3": c kin has 1.01 against base, and needs 1.5
#   …
```

There are three ways on:

- Lower the role's `against` in the config, to the least contrast listed for it. No stored design's drawing changes; `compose` may give new designs as little contrast.
- Give those designs new colours: take `base`, `accents` and `contrast` out of each one's `design` in the items file, then run `moquette compose indigo.json --items items.json`. It chooses their colours and patterns again, so they draw differently, and keeps the rest. The [library](/guide/designs#colours-under-their-contrast) can keep the patterns too.
- Leave them, and don't use `--strict`. No drawing changes, and the warning stays.

### From 0.3 to 0.4

The edits, and what the check doesn't see, are in [From 0.3 to 0.4](/guide/designs#from-0-3-to-0-4) in Designs and determinism. With files, using the [socials example](/examples/socials) as it was in 0.3:

**1. Keep the 0.3 config.** Copy the config, as 0.3 draws it: `cp socials.json socials-0.3.json`. Then make the edits [from 0.4 to 0.5](#from-0-4-to-0-5) in `socials.json`, but leave the version for step 6. `moquette changes socials.json --items items.json --since moquette-0.3` prints its `roles`.

**2. Complete the items.** Lay on the items, in a copy of the items file if they aren't to be stored, what was given with `--text`, `--content` and `--param`.

**3. List the problems.** Comparing the config with itself lists each item's problems. Edit `socials.json` for them:

```sh
moquette changes socials.json socials.json --items items.json
# a-night-shift-with-the-route-setters
#   missing: text.initial in "mark"
#   unread: content.photo
# …
```

`missing: text.initial` needs `"optional": true` on the text nodes with the field `initial`; `unread: content.photo` needs `"content": "photo"` on the cutouts whose child fills the slot `photo`.

**4. Give 0.3 its own config.** 0.3 refuses the edited config, so write a module, `previous.mjs`, that gives it the copy, with the fonts the CLI loaded:

```js
import { readFileSync } from 'node:fs';
import { createGenerator as previousVersion } from 'moquette-0.3';

const look = JSON.parse(readFileSync(new URL('socials-0.3.json', import.meta.url), 'utf8'));
export const createGenerator = ({ fonts }) => previousVersion({ ...look, fonts });
```

**5. Compare.** Run it, and edit again until no item is listed or every difference listed is accepted:

```sh
moquette changes socials.json --items items.json --since ./previous.mjs -o changes.html
# no item draws differently
```

**6. Set the version.** Set `"moquette"` in `socials.json` to the installed version, `"0.6"`. Then look for [colours under their contrast](#from-0-4-to-0-5), as in step 6 from 0.4.

The commands also differ from 0.3's:

- An image in an item's `content` that is a path is read from beside the items file and written into the SVG; 0.3 wrote the path. It must be a PNG, JPEG or GIF: for another type, give a URL.
- `--content <name>=<url>` names an image as a cutout's `content` does, and a path is read from the working folder.
- `render` and `gallery` refuse items that lack a field a drawing needs, and `--strict` also refuses fields no layout reads. Remove such fields from the items, or move them to `data`.
- Ids given as arguments, `gallery` without items and `draw --design` draw placeholders for the text and images that aren't `optional`.
