<script setup>
import { data } from './concepts.data.js'
</script>

# Concepts

- A **series** is the thing you make: a label's releases, a press's books, a magazine's posts. Each thing in it is an **[item](#items)**.
- The **look** is what every item in a series shares: the palette, fonts, shapes, patterns and layouts. A **[generator](#generator)**, made by `createGenerator(look)`, holds it.
- A **[design](#designs)** is one item's choices: its colours, a pattern for each slot, window shapes and a seed for everything else.
- A **[collection](#collections)** is the series as data: a list of items in the series' order, each with its text, images and design. An item without a design is a **draft**.
- **[Composing](#composing)** gives each draft a design, with `compose`; **[drawing](/guide/drawing)** renders an item with its design into a layout, with `draw`.
- The **[palette](#palette-and-colour-slots)** holds the colours; patterns and layouts refer to them through **colour slots**.
- A **[shape](#shapes)** is a closed path in a unit box, built in or your own.
- A **[pattern](#patterns)** places shapes in a region, chosen by name.
- A **[layout](#layouts-and-slots)** divides a surface into regions and fills them through **pattern slots**.

<div v-html="data.series"></div>

## Generator

A generator is created by `createGenerator(look)`. The look is an object with these fields, and can be stored as JSON:

| field | content |
|---|---|
| `palette` | the colours available; optional, see [A look without a palette](#a-look-without-a-palette) |
| `motifs` | shapes that fill the motif of open patterns |
| `windows` | shapes a cutout may take (default: `motifs`, without `bar`, `arc`, `band` and `lens`) |
| `patterns` | the patterns designs may use: built-in names, or `{ name: true \| pattern \| { pattern, choice: false } }` to add patterns of your own (default: every built-in pattern the generator can draw, leaving out open patterns when there are no `motifs`, and patterns that need more accent slots than `accents`) |
| `layouts` | named layouts |
| `fonts` | fonts for text, by name, each loaded with `loadFont` |
| `sizes` | layout → `[width, height]`, the size `draw` uses unless the item or the draw call gives one |
| `fixed` | layout → a design, the [fixed design](/guide/layouts#fixed-designs) that layout is drawn with on every item |
| `moquette` | the major.minor version of moquette the look's designs were approved under, such as `"0.4"`; see [Changes between versions](/guide/designs#changes-between-versions) |

Two generators with the same palette but different selections produce different looks. Every field but `layouts` is optional. Optional fields: `slots`, `userShapes`, `accents`, `rules` and `spread`; any other key is refused (see [GeneratorConfig](/reference/api/interfaces/GeneratorConfig)). The [CLI](/guide/cli) reads the look from a config file.

[What a look can contain](/reference/look) lists every key, node and value a look can hold, and what moquette can't do, on one page. Its source is published as plain text beside it, for agents to read: [reference/look.md](https://scatteredink.github.io/moquette/reference/look.md).

`createGenerator` refuses a look whose `moquette` names another minor version (from 1.0, another major version), older or newer; `createGenerator(look, { upgrading: true })` makes the generator anyway. See [The look's version](/guide/designs#the-look-s-version).

## Items

An item is one thing in the series: an object with these fields.

| field | holds | read when |
|---|---|---|
| `id` | a non-empty string, unique in the collection, such as a post's slug: the item's identity | composing: a draft's design is composed from it. Drawing doesn't depend on it |
| `text` | field → string, for the layout's `text` nodes | drawing |
| `content` | image name → a path beside the collection, such as `images/low-tide.png`, a URL, or `{ src, show }`, the image and the part of it to show; shown in the cutouts whose `content` names it ([Image paths](/guide/drawing#image-paths), [The part of an image](/guide/drawing#the-part-of-an-image)) | drawing |
| `params` | name → value, for `param()` and `lookup()` in the layouts and patterns | drawing |
| `sizes` | layout → `[width, height]`, in place of the look's `sizes` | drawing |
| `data` | anything: the application's own, kept with the item | never |
| `design` | the item's [design](#designs); without one, the item is a draft | composing, as the context for the items after it, and drawing |

Only `id` is required. A field given as `null` counts as absent: `design: null` is a draft. Any other key is refused.

Composing reads only `id` and `design`. Drawing reads the design, `text`, `content`, `params` and `sizes`; values that belong to one drawing, such as a smaller size, are given with the draw call. See [Drawing](/guide/drawing).

Each layout states which fields of `text`, `content` and `params` it reads, and which it requires, in `gen.reads` ([What a layout reads](/guide/layouts#what-a-layout-reads)). `draw` refuses an item missing a required field, and `gen.problems(item)` lists an item's missing fields, its params no lookup has an entry for, and the fields no layout reads ([Missing fields](/guide/drawing#missing-fields)).

## Collections

A collection is a list of items. The order of the list is the series' order, the order the application shows the items in; nothing else stores it. A collection is stored as one file, or built at each run from the items' own records, each record holding its design. See [Collections and changes](/guide/collections).

## Composing

Each design is composed from the designs of the items before it, so items after it never change it. `gen.compose(collection, { strict })` gives each draft a design this way, and returns `{ collection, added }`: a new collection in which every item has a design, and the ids of the items given one, in the series' order.

- An item that has a design is returned unchanged; its design is the context for the items after it. In a look with a palette, a design without `base` holds only layout choices: its item is composed as a draft, with those choices kept (see [Designs](#designs)), and is listed in `added`.
- Composing items after stored designs gives the designs that composing all the items in one call gives.
- Every stored design is checked with `check`, wherever it is in the collection.
- `compose` refuses a collection that isn't a list, an item that isn't an object, an unknown key, a missing, empty or repeated id, and a design that isn't an object. It doesn't check the values of `text`, `content`, `params` and `sizes`; `checkCollection` does.
- With `strict: true`, a draft is an error and nothing is composed. In a look with a palette, so is a design that holds only layout choices.

Composing spreads choices across the series: patterns, window shapes and layout alternatives are used evenly, and neighbouring items get different colours. See [Spread](/guide/designs#spread) and [Colour](/guide/colour#assignment).

## Checking a design

`gen.check(design)` is the one definition of a valid design. It returns the design, or throws if the design:

- isn't an object;
- names a colour, pattern, shape or layout alternative the generator doesn't have;
- doesn't have a list of exactly `look.accents` accents (default 3), or repeats an accent;
- has a base that is also one of its accents;
- has a contrast that is its base or one of its accents;
- has no `patterns` object, or a pattern that `look.slots` doesn't allow for its slot;
- has `windows` or `layouts` that isn't an object;
- has a seed that isn't a whole number, or has both `seed` and `variant`.

A design without `base`, and any design in a look without a palette, holds only layout choices: `check` checks its `windows`, `layouts` and `seed`, and reads no other field.

A design may lack a pattern slot or window slot the generator has; `draw` fills it from the design's seed. `compose`, `draw`, `options`, `choose` and `refit` check designs with `check` and add no rules of their own. `gen.vocabulary` lists the names a generator accepts.

## Palette and colour slots

The palette maps colour names to hex values. Patterns and layouts never use colour names; they use **colour slots**, such as `base` and the accents `a`, `b` and `c`, and each design assigns palette colours to them. See [Colour](/guide/colour).

### A look without a palette

`palette` is optional. A look without one is laid out but not drawn: it gives each layout's [geometry](/guide/drawing#geometry), so layouts can be worked on before the colours are chosen.

```js
const sketch = createGenerator({ fonts, layouts, sizes });
const [item] = sketch.compose([shift]).collection;   // design: { seed: 986781, layouts: { sleeve: 'right' } }
sketch.geometry(item, 'sleeve');                      // { size, alternative, anchors, problems, regions }
sketch.draw(item, 'sleeve');                          // Error: the look has no palette
```

- `createGenerator` checks only what geometry needs: `layouts`, `fonts`, shapes (`motifs`, `windows`, `userShapes` and the shapes layouts name) and `sizes`. Colour slots (including the palette's `fixed`), `patterns` and `slots` are kept, but neither checked nor read.
- `compose` gives each draft its layout choices only: `windows`, `layouts` and `seed`. Such a design is a whole design: `strict: true` accepts it.
- `compose`, `geometry`, `reads`, `problems`, `check`, `choose`, `changes` and `changesSince` work. `problems` reads no patterns, so a param that only a pattern reads is listed as unread. `changes` and `changesSince` compare geometry.
- `options`, `draw`, `refit`, `hex`, `colours` and `textColour` throw "the look has no palette".
- `vocabulary.colours` and `vocabulary.patterns` are `[]`.

## Shapes

A shape is a closed path in the unit box `[-.5, .5]²` made of straight lines and circular arcs. Because arcs stay circular under rotation, mirroring and uniform scaling, every shape transforms exactly. See the [Shape library](/reference/shapes) for the built-in set; `star(n,k)` and `polygon(n)` are parametric, and `look.userShapes` adds more, as path commands or [built from other shapes](/reference/shapes#built-shapes).

## Patterns

A pattern is a tree of plain objects that places shapes in a region: lattices with symmetries, concentric copies, rays, rotated or sheared frames, subdivision and recursion. Settings can vary by cell index or by seeded randomness. See [Patterns](/guide/patterns).

Patterns are chosen by name. moquette has a library of built-in patterns ([Pattern library](/reference/patterns)), and `look.patterns` can add more. An **open** pattern uses the shape `'$motif'`, which is filled from `look.motifs`; the design records the filled name, for example `tiles(triangle)`.

## Layouts and slots

A layout is a tree of plain objects that divides a surface into regions. Each region is filled with a colour slot (`solid('base')`) or a **pattern slot** (`fill('primary')`). The library defines no surfaces of its own; spines, posters, cards, borders and favicons are all layouts written by the user. See [Layouts](/guide/layouts).

The generator's pattern slots are every slot its layouts fill, and every slot filled inside the patterns those slots can choose. A design maps each slot to a pattern name, so every layout drawn from the same design shows the same patterns.

## Designs

A design records the choices for one item:

| field | content |
|---|---|
| `base` | colour name |
| `accents` | colour names, in slot order `a`, `b`, `c` … |
| `patterns` | pattern slot → pattern name |
| `windows` | window slot (e.g. `window`) → shape name, for cutouts shaped by the design |
| `layouts` | layout name → alternative name; only for layouts with alternatives |
| `seed` | integer that seeds every other number |
| `contrast` | colour name for the `contrast` slot; `compose` and `options` store the one they derive. A design without it (saved before 0.2), or with `null`, draws with the contrast derived from the palette, until `refit` stores it |

For example, one release from the [records example](/examples/records):

```json
{
  "base": "burnt",
  "accents": ["denim", "chocolate", "pink"],
  "patterns": { "primary": "petals", "secondary": "grille", "grooves": "grooves" },
  "layouts": { "sleeve": "right" },
  "seed": 922094,
  "contrast": "sky"
}
```

A design is JSON-serialisable. Drawing it again with the same generator, layout, size, text, content and params gives the same SVG. See [Designs and determinism](/guide/designs).

### A design without `base`

A design without `base` holds only layout choices: `windows`, `layouts` and `seed`, for example `{ "seed": 986781, "layouts": { "sleeve": "right" } }`. A look without a palette composes such designs. In a look with a palette, its item is a draft with those choices kept:

| call | with a design without `base` |
|---|---|
| `compose` | composes the item as a draft, keeping the design's seed, alternatives and window shapes; `strict: true` refuses it |
| `options` | every design keeps its seed, alternatives and window shapes; `keep: ['colours']` and `keep: ['patterns']` are refused |
| `problems` | the item is checked as a draft, against the reads of the alternative the design names |
| `check`, `choose` | accept it, checking only its layout choices |
| `geometry` | gives its geometry, which reads only layout choices |
| `draw` | refuses it, as it refuses a draft |
| `changes`, `changesSince` | skip it |
| `refit` | leaves it as it is |

Each layout choice is drawn from its own stream of the item's id, so a design composed without a palette has the seed, alternatives and window shapes the same item gets once the palette is added.

## Names and spelling

- Option names and values use British spelling; the American spelling is accepted too. Keys of pattern, layout and value nodes: `colour`/`color`, `ruleColour`/`ruleColor`. The palette's own key: `colours`/`colors`. Values: text's `align` `'centre'`/`'center'` and border's `join` `'mitre'`/`'miter'`. Names of layouts, alternatives, patterns, slots, colours, fixed colours, fonts, shapes, anchors and fields are used as given.
- A user shape or pattern may not have the name of a built-in shape or pattern. Its name uses letters, digits, `_`, `-` and `.`.
