# Designs and determinism

A design holds one item's choices as names and one number, so it draws the same wherever and whenever it is drawn. This page gives the design format, what decides a drawing, and how designs stay stable as the series and the look change.

## Format

```ts
interface Design {
  colours: Record<string, string>;   // role → colour name, for each role the look chooses a colour for
  patterns: Record<string, string>;  // pattern slot → pattern ("dots", "tiles(triangle)")
  windows?: Record<string, string>;  // window slot → shape, for cutouts shaped by the design
  layouts?: Record<string, string>;  // layout → alternative, for layouts with alternatives
  choices?: Record<string, string>;  // named choice → value, for a look with choices
  seed: number;                      // integer seed for every other number
}
```

A design stored before 0.5 holds its colours as `base`, `accents` (a list, for the roles `a`, `b`, `c` …) and `contrast`, in place of `colours`. Every call reads either form: a design draws the same in both, with the same default ids, and a stored design keeps the form it has until `refit` gives it a colour. An entry for a role the look lacks is kept and not drawn.

Every field is a name or an integer, so a design can be stored as JSON or YAML and drawn again. `gen.check(design)` throws if the design names anything the generator doesn't have; see [Checking a design](/guide/concepts#checking-a-design).

## Seed

A design's `seed` is a whole number that seeds every detail the design doesn't name: layout proportions and pattern details. It is kept in the design, so the details stay with the design wherever it is stored.

moquette 0.1 wrote the same number as `variant`. A design with a whole-number `variant` and no `seed` is read as having that seed by `check`, `draw`, `compose` and every other call that reads designs, and draws the same. `compose` and `formatCollection` return such a design unchanged. A design with both `seed` and `variant` is refused.

## Slots a design lacks

When a design lacks a slot or a role that `draw` fills from its seed, `compose` and `options` use the filled choice for the items after it. See [Adding a layout](/guide/collections#adding-a-layout).

A [named choice](/guide/choices) a design lacks is drawn as the choice's first value.

## What determines the output

`draw(item, layout, options)` depends only on:

- the design;
- the generator's palette, roles, patterns, motifs, windows and layouts;
- the layout name and size;
- in a look with [variants](/guide/variants), the item's `variant`;
- the item's `text`, `content` and `params` with the options' laid over them, the `id` option (not the item's `id`), the `minCell` option, and the generator's fonts.

It doesn't depend on the item's `data`.

The output doesn't depend on the time or on what else has been drawn. It is designed not to depend on the JavaScript engine either:

- **Seeded randomness:** a 32-bit seed (FNV-1a) feeds a mulberry32 generator. The seed for each random value is built from the design's `seed`, the slot (or the `key`, else the name, of a pattern [placed directly](/guide/layouts#a-pattern-placed-directly)), the node's path in the pattern, the cell's index and the option name. Changing one part of a pattern therefore doesn't change random values elsewhere.
- **Rounding:** coordinates are rounded to two decimal places, so tiny floating-point differences between engines almost never change the output.
- **Exact rotations:** right-angle rotations use exact values, not `Math.cos`.
- **Ordering:** no sorting depends on engine behaviour. Shuffles use Fisher-Yates with the seeded generator.

**Limits.** `Math.sin`, `Math.cos`, `Math.tan`, `Math.hypot` and `**` are approximated by each engine, and the ECMAScript specification allows the results to differ in the last bit. Rounding hides such differences except when a coordinate falls exactly on a rounding boundary, which is rare but possible.


## Spread

By default, for each pattern slot, window slot, layout with alternatives and [named choice](/guide/choices), `compose` picks among the options used least by the earlier items, never repeating the previous item's choice when another exists. The design's random draw breaks ties. Over a series, every option is used before any is used again: a slot with six patterns gives six different patterns to the first six items. A role's colours are spread in the same way, as far as the look's [roles](/guide/colour#choosing) allow.

`spread` is on by default. With `spread: false` in the look, `compose` picks at random among all options except the previous item's choice.

## Stability of a series

A stored design stays as it is when items are added, removed or reordered, or their text changes: see [Composing](/guide/concepts#composing). A draft's design can change when the items before it change, because each design differs from the one before it where it can and is spread against the choices before it. Storing the design keeps it.

## Stability under look changes

Each choice in a design is drawn from its own random stream, keyed by the item's id and the name of what is chosen: each colour role, each pattern slot, each window slot, each layout's alternatives, each named choice, and the design's seed.

A stored design names its choices, and a change to the look leaves them as they are. Its drawings change where the look draws what it names differently, such as a changed pattern or layout, and it can't be drawn when it names something the look no longer has. `changes` lists such items and `refit` applies the change; see [Changing the look](/guide/collections#changing-the-look).

A stored design names the colour of every role, so adding a colour to the palette changes no stored design's drawing. A design that lacks a role, one the look has gained or `contrast` in a design saved before 0.2, draws with a colour chosen from its seed, which a change to the palette or the role can change, until `refit` stores it.

For a draft, which is composed again at each run:

| look change | effect on a draft's design |
|---|---|
| a layout that uses no new slot | none |
| a layout with a new pattern slot, window slot or alternatives | the design gains that choice; its other choices are unchanged |
| a [named choice](/guide/choices) added to or removed from what the look reads | the design gains or drops it; its other choices are unchanged |
| a named choice's values changed | that choice can change, and through the spread rule so can the same choice in later designs |
| a layout removed | the choices for slots no other layout uses are dropped; the rest are unchanged |
| a pattern added to or removed from a slot's choices, or `patterns`, `motifs`, `windows` changed | that slot's choice can change, and through the spread rule so can the same slot in later designs |
| palette colours or `roles` changed | colours can change |

## Changes between versions

A change to a pattern, a layout or the drawing code changes the output for existing designs. Stored designs store names, not geometry, so they stay valid; they just draw differently. A patch release never changes the output; before 1.0 a minor release may, and from 1.0 a major release may. To keep drawings identical, pin moquette's minor version, for example `~0.2.0`.

### The look's version

A look may hold `moquette`: the major.minor version its designs were approved under, such as `"0.6"`. The application or the designer writes it when the drawings are accepted; moquette never writes it. `version`, exported by moquette, is the installed version, such as `"0.6.0"`:

```js
import { version } from 'moquette';
look.moquette = version.split('.').slice(0, 2).join('.');   // '0.6'
```

`createGenerator` refuses a look whose `moquette` names a version that may draw it differently, older or newer: before 1.0, another minor version; from 1.0, another major version. The error names both versions. A look without `moquette` is never refused for its version.

```js
createGenerator({ ...look, moquette: '0.5' });
// Error: the look's designs were approved under moquette 0.5; this is 0.6: list the items that draw differently
// with changesSince, using createGenerator(look, { upgrading: true }), then set the look's moquette to "0.6"
createGenerator({ ...look, moquette: '0.5' }, { upgrading: true });   // a generator
```

| option | type | default | effect |
|---|---|---|---|
| `upgrading` | boolean | `false` | make the generator for a look whose `moquette` names another version |

`moquette` must be major.minor: `"0.6.0"` is refused.

### Upgrading

To move a series to a new version, install it with the previous version beside it under another package name, an alias:

| | previous version under an alias |
|---|---|
| npm | `npm install moquette-0.4@npm:moquette@0.4.0`, which writes `"moquette-0.4": "npm:moquette@0.4.0"` in `package.json` |
| Bun | `bun add moquette-0.4@npm:moquette@0.4.0` |
| Deno | `import { createGenerator } from 'npm:moquette@0.4.0'` |
| a browser bundle | the alias installed with npm; the bundler resolves `moquette-0.4` as any other package |

`gen.changesSince(collection, previous, { sizes })` returns `{ fixed, items }`: it lists the stored items whose drawings differ between `previous`, a generator from the previous version, and `gen`:

- `previous` is made from the look as the previous version drew it. A version refuses a look with options added after it, so keep that look, for example from version control.
- `gen` is made from the same look with the edits this version needs to draw it as before. [From 0.4 to 0.5](#from-0-4-to-0-5) and [From 0.3 to 0.4](#from-0-3-to-0-4) list them. A look from 0.5 needs none, and is given to both.

With the [records example](/examples/records)'s collection, its look as it was in 0.4, `lookBefore`, and the same look with its [roles](#from-0-4-to-0-5), `look`:

```js
import { createGenerator as previousVersion } from 'moquette-0.4';
import { createGenerator } from 'moquette';

const previous = previousVersion(lookBefore);
const records = createGenerator(look);   // for a look whose moquette names the previous version: { upgrading: true }
records.changesSince(collection, previous);
// { fixed: { layouts: [], errors: [], unsized: [] }, items: [] }
// with previous made from a look whose rainbow pattern steps from .12 in place of .1:
// { fixed: { layouts: [], errors: [], unsized: [] },
//   items: [{ id: 'telephone-exchange', layouts: ['sleeve', 'disc'], errors: [], unsized: [] }] }
```

- `previous` is a generator from moquette 0.2 or later, from another installed copy or from this one. A generator from moquette 0.1, whose `draw` takes a design, is refused.
- Each stored design is drawn by both generators in every layout of `gen`, with only the `size` and `id` options: items are drawn as stored. A value an application gives only in `draw`'s options, such as an image, text or a param, is compared only if the items passed hold it: pass copies of the items with those values laid on. An image named by a path beside the collection is written as its path; no file is read.
- Each layout is drawn at the size `gen` resolves for the item (the item's `sizes[layout]`, else the look's `sizes[layout]`) and at every size the option `sizes` (layout → list of `[width, height]`) adds. The list is exact only at the sizes drawn; for a layout whose drawing changes with its size, such as `panels` with a count by width, give a size for each case.
- `items` has an entry `{ id, layouts, errors, unsized }` for each item with something to list, in the series' order. Each of the three is always a list:

| list | holds |
|---|---|
| `layouts` | the layouts whose drawings differ |
| `errors` | `{ layout, error }` for each layout a generator can't draw, the error beginning "the previous version" or "this version". A layout has at most one from each generator, for the first size it fails at |
| `unsized` | the layouts not compared, because the item, `gen`'s look and `sizes` give them no size |

- An error stops nothing else: every other layout and size is still compared, so a layout that differs at one size and fails at another is in both `layouts` and `errors`. A layout `previous`'s look doesn't have is an error on each item, which says so.
- A generator that can't draw an item's design at all gives one error without `layout`, which stands for every layout. The item's `layouts` and `unsized` are then empty.
- A layout `gen` gives a [fixed design](/guide/layouts#fixed-designs) is compared once, not per item, at the look's size, at each size a stored item gives for it and at each size in `sizes`, when the collection holds a stored design. `fixed` lists these layouts, with the same three lists, and is always there. One `previous` can't draw is one error, which says whether its look lacks the layout, gives it no fixed design, or can't draw it. For one without a fixed design, compare the look without `fixed`, then add it and check the change with `changes`.
- Items are not listed for their problems ([Missing fields](/guide/drawing#missing-fields)).
- Drafts are skipped, and, in a look with a palette, so are designs that hold only layout choices.
- In a look without a palette, both generators' [geometry](/guide/drawing#geometry) is compared in place of their drawings. Versions before 0.4 refuse such a look.
- Nothing is changed.

Each item listed is shown drawn with `previous.draw` beside `gen.draw`. Then either:

- set the look's `moquette` to the new version, after redesigning any listed item with `options` and `choose` ([Choosing a design](/guide/collections#choosing-a-design)); or
- keep the previous minor version pinned, with the look's `moquette` unchanged.

The only edits made to a look during an upgrade are those that keep its drawings as they were. The new version's look features are adopted afterwards, as a look change checked with `changes` ([Changing the look](/guide/collections#changing-the-look)).

#### What the check doesn't see

`changesSince` listing nothing, with no `items` and every list in `fixed` empty, means that every stored design draws the same, in every layout, at the sizes drawn. It doesn't compare:

- text, images and params given only in `draw`'s options, unless they are laid on the items passed;
- the effect of `draw`'s other options, such as `minCell`;
- sizes that aren't the item's, the look's or in `sizes`;
- drafts;
- image files: each path is written as itself, so a file that `images` can't read isn't found, and an image in a cutout with `fit: 'contain'` is placed as if it were square.

### From 0.4 to 0.5

These edits keep a look's drawings as 0.4 drew them. `createGenerator` refuses a look that needs the first or the last, and `changesSince` lists the items that need the other:

| 0.4 | 0.5 | edit |
|---|---|---|
| a look had `accents`, `rules` and the palette's `loud`, `ink` and `fixed`, and `compose` chose a base, accents and a contrast colour | a look lists its colour slots as [`roles`](/guide/colour#roles), and `createGenerator` refuses the others | the `roles` that the error prints for the look, in their place |
| what a block of `subdivide` holds could run over the blocks beside it | it is clipped to the block, unless the `subdivide` has `clip: false` ([Recursion](/guide/patterns#recursion)) | `clip: false` on each `subdivide` whose blocks hold something that reaches past them, such as a turned pattern or a shape larger than its block |
| a cutout's `duotone` could be `""` or `0`, for none, and a [value](/guide/patterns#values) in its place could hold a malformed run, or a colour slot the look lacks, that no item took | `createGenerator` refuses these ([Duotone](/guide/cutouts#duotone)) | `false` in place of `""` or `0`; a run of slots the look has, or `false`, in place of the other |

```js
// in 0.4
subdivide({ depth: 4 }, turn(30, row({ size: .1 }, ground(cycle('a', 'b')))))
// the same drawing in 0.5
subdivide({ depth: 4, clip: false }, turn(30, row({ size: .1 }, ground(cycle('a', 'b')))))
```

The error gives a look the roles with which its stored designs draw as they did, ids included. For the [records example](/examples/records) as it was in 0.4:

```js
// in 0.4
palette: { colours: { … }, loud: ['burnt', 'mustard', …], ink: '#2a1a12', fixed: { vinyl: '#161412', groove: '#2c2926', paper: '#f4ecd8' } }
// the same drawings in 0.5
palette: { colours: { … } },
roles: {
  base: {},
  a: { against: { base: 1.5 } },
  b: { against: { base: 1.5 } },
  c: { against: { base: 1.5 } },
  contrast: {},
  ink: '#2a1a12',
  vinyl: '#161412',
  groove: '#2c2926',
  paper: '#f4ecd8',
}
```

- The edit leaves drafts to be composed in other colours. `loud`, `rules.rhythm`, `maxLoudAccents` and `neighboursShare` have no place in it: the error names those the look had. A `from`, a `rhythm` or another `against` says which colours a role may have, and when ([Colour](/guide/colour#roles)). Adding them changes no stored design's drawing.
- Where the palette had no colour that met `minContrast`, 0.4 chose one under it. The roles printed ask for more than such a palette can give; the error says so, with the role and what it needs, and `createGenerator` refuses them until that `against` is lower. Stored designs draw the same whatever the `against`.
- `changesSince` lists a design saved before 0.2 without a contrast colour, in the layouts that draw it: the role `contrast` has a colour chosen from the design's seed.
- A look that has none of these keys isn't refused, and has the [default roles](/guide/colour#roles).
- A stored design's colours can have less contrast than an `against` asks, of the roles printed or the default ones. It draws the same, and `changesSince` doesn't list it: see [Colours under their contrast](#colours-under-their-contrast).
- `compose` and `options` write a design's colours as `colours`; code that reads `design.base` or `design.accents` reads `design.colours.base` and `design.colours.a` from new designs, or `gen.colours(design)` for the hex values of either form.

0.4 refuses a look with `roles` or `clip`, so `previous` is made from the look as it was before the edits.

When the listed differences are accepted, set the look's `moquette` to the installed version, `"0.6"`. Until then, a look whose `moquette` is `"0.4"` needs `upgrading: true`.

#### Colours under their contrast

0.4 chose an accent with less contrast than `minContrast`, 1.5 by default, where its other rules left no better one. So a stored design can have a colour with less than the `against` printed for its role, though the palette has others that meet it. `problems` lists these colours, here in designs 0.4 composed with the [indigo example](https://github.com/ScatteredInk/moquette/blob/v0.4.0/examples/indigo.json)'s look:

```js
const low = collection.flatMap((item) => gen.problems(item)).filter((p) => p.kind === 'colour');
// [
//   { item: 'item-3', kind: 'colour', field: 'c', value: 'kin', problem: 'against', against: 'base', needs: 1.5, contrast: 1.01 },
//   …
// ]
```

There are three ways on:

| way | stored designs | from then on |
|---|---|---|
| lower the `against`, to the least `contrast` listed for the role | all draw the same | nothing is listed; `compose` may give new designs as little contrast |
| give the designs listed new colours | those draw in other colours, with other default ids; the others draw the same | nothing is listed; new designs meet the `against` |
| leave them | all draw the same | they stay listed; `moquette draw`, `render` and `gallery` warn of them, and refuse them with `--strict` |

`options` and `choose` give them new colours, and keep the rest of each design:

```js
let next = collection;
for (const id of new Set(low.map((p) => p.item))) {
  const [design] = gen.options(next, id, { count: 1, keep: ['patterns', 'windows', 'layouts', 'seed', 'choices'] });
  next = gen.choose(next, id, design);
}
```

### From 0.3 to 0.4

A look from 0.3 needs the edits [from 0.4 to 0.5](#from-0-4-to-0-5) and those below. With them, every stored design draws as 0.3 drew it. They are shown with the [socials example](/examples/socials) as it was in 0.3. `lookBefore` is that look, with its fonts loaded, and `look` is a copy to edit.

**1. Keep the 0.3 look.** Install 0.3 beside this version, as above, and keep the look as it is, as `lookBefore`. In `look`, make the edits [from 0.4 to 0.5](#from-0-4-to-0-5), but leave the version for step 8. This version makes no generator from it before it has the `roles` that the error prints.

**2. Correct image paths.** If an item names an image by a path with a `..` segment or a `\`, move the file into the collection's folder and correct the path. `parseCollection` and `draw` refuse such a path.

**3. Complete the items.** Lay on the items what the application gives in `draw`'s options:

```js
// where draw was given { content: { photo: photos[item.id] } }, for the items with a photo
const items = collection.map((item) =>
  photos[item.id] ? { ...item, content: { ...item.content, photo: photos[item.id] } } : item);
```

If each item already holds all its text, images and params, `items` is `collection`. If the values differ from one drawing of an item to another, such as a title shortened for one layout, make a list of items for each and check them all.

**4. List the problems.** `problems` gives an item's problems against the look ([Missing fields](/guide/drawing#missing-fields)):

```js
const gen = createGenerator(look);
items.filter((item) => item.design).flatMap((item) => gen.problems(item));
// [
//   { item: 'a-night-shift-with-the-route-setters', layout: 'mark', kind: 'text', field: 'initial', problem: 'missing' },
//   { item: 'a-night-shift-with-the-route-setters', kind: 'content', field: 'photo', problem: 'unread' },
//   …
// ]
```

**5. Edit the look.** Each kind of problem has its edit:

| problem | 0.3 | 0.4 | edit |
|---|---|---|---|
| `missing`, `kind: 'text'` | a text node whose field was missing or `""` drew nothing | the field is required | `optional: true` on the text nodes with that `field` |
| `unread`, `kind: 'content'` | a cutout showed the image named after its child's slot | a cutout shows only the image its `content` names, and otherwise draws its child, without an error | `content` on every cutout whose child fills that slot, naming the slot |
| `missing`, `kind: 'params'` | a param without `otherwise` was needed only when the drawing used its value | it is needed whenever a node the design reaches could use it | an `otherwise` for the `param`, or the param on the item |

Any other `unread` field changes no drawing. Nor does a problem with `kind: 'colour'`, which has its own ways on: [Colours under their contrast](#colours-under-their-contrast).

```js
// the mark's text node, whose field the posts don't give
{ type: 'text', field: 'initial', optional: true, font: 'barlow', … }
// each photo's cutout, whose child fills the slot photo
{ type: 'cutout', shape: 'tile', content: 'photo', …, child: { type: 'fill', slot: 'photo' } }
```

**6. Compare.** `lookBefore` is given to 0.3, and `look` to this version:

```js
const previous = previousVersion(lookBefore);   // 0.3 refuses look: it has no roles, and a cutout has no option "content"
createGenerator(look).changesSince(items, previous).items;
// []
// without the content edit:
// [{ id: 'a-night-shift-with-the-route-setters', layouts: ['card', 'square', 'story', 'banner'], errors: [], unsized: [] }, …]
```

Run it again after each edit, until `items` is empty or holds only differences to accept. An item with a layout still in `layouts` has one of these:

- A `subdivide` whose blocks hold something that reaches past them, and that lacks `clip: false`.
- A cutout that shows an image and still lacks `content`. An image isn't `unread` once one cutout names it.
- A `ref` inside a pattern that is itself drawn by a `ref`. In 0.3, `depth` counted every enclosing `ref`; now it counts those that drew the same pattern, so a `ref` 0.3 stopped may be drawn, and patterns that refer to each other nest deeper. Replace a `ref` that 0.3 always stopped with its `else`, or remove it if it has none; lower the `depth` of the others. A pattern reached at several nestings may need a copy for each.

**7. Change the application's calls.** These calls behave differently:

- `draw` throws for an image that is a path beside the collection, such as `photos/wall.jpg`, unless it is given `images` ([Image paths](/guide/drawing#image-paths)). `images: (path) => path` writes the path into the SVG, as 0.3 did, without a leading `./`. An `images` that returns the file's bytes puts the image in the SVG; it takes PNG, JPEG and GIF, so for another type return a URL. URLs, and paths starting with `/`, are written as before.
- `draw` throws for an item that lacks a field that isn't `optional`. 0.3 drew it without the field.
- `changes` returns `{ fixed, items }` in place of a list of items. Each entry of `items` has the lists `layouts`, `errors`, `unsized` and `problems`, and an item with problems is listed even when its drawings are equal ([Changing the look](/guide/collections#changing-the-look)).
- `createGenerator` takes options as its second argument, so `looks.map(createGenerator)` is refused: write `looks.map((look) => createGenerator(look))`.

**8. Set the version.** When the listed differences are accepted, set the look's `moquette` to `"0.6"`, the installed version. 0.3 refuses a look with `moquette`, so `lookBefore` has none.

For a series kept in files, see [Upgrading in the CLI guide](/guide/cli#from-0-3-to-0-4).
