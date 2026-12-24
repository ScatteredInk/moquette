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

A generator is created by `createGenerator(look)`. The look is an object, and can be stored as JSON. [Looks](/reference/looks) lists every key it can have and everything those keys can hold.

Two generators with the same palette but different selections produce different looks. Every field but `layouts` is optional, and any other key is refused. The [CLI](/guide/cli) reads the look from a config file.

`createGenerator` refuses a look whose `moquette` names another minor version (from 1.0, another major version), older or newer; `createGenerator(look, { upgrading: true })` makes the generator anyway. See [The look's version](/guide/designs#the-look-s-version).

## Items

An item is one thing in the series: an object with these fields.

| field | holds | read when |
|---|---|---|
| `id` | a non-empty string, unique in the collection, such as a post's slug: the item's identity | composing: a draft's design is composed from it. Drawing doesn't depend on it |
| `variant` | the name of one of the look's [variants](/guide/variants) | composing and drawing, in a look with variants |
| `text` | field → string, for the layout's `text` nodes | drawing |
| `content` | image name → a path beside the collection, such as `photos/botany-bay-1965.jpg`, a URL, or `{ src, show }`, the image and the part of it to show; shown in the cutouts whose `content` names it ([Image paths](/guide/drawing#image-paths), [The part of an image](/guide/drawing#the-part-of-an-image)) | drawing |
| `params` | name → value, for `param()` and `lookup()` in the layouts and patterns | drawing |
| `sizes` | layout → `[width, height]`, in place of the look's `sizes` | drawing |
| `data` | anything: the application's own, kept with the item | never |
| `design` | the item's [design](#designs); without one, the item is a draft | composing, as the context for the items after it, and drawing |

Only `id` is required. A field given as `null` counts as absent: `design: null` is a draft. Any other key is refused.

Composing reads only `id` and `design`, and `variant` in a look with variants. Drawing reads the design, `variant`, `text`, `content`, `params` and `sizes`; values that belong to one drawing, such as a smaller size, are given with the draw call. See [Drawing](/guide/drawing).

Each layout states which fields of `text`, `content` and `params` it reads, and which it requires, in `gen.reads` ([What a layout reads](/guide/layouts#what-a-layout-reads)). `draw` refuses an item missing a required field, and `gen.problems(item)` lists an item's missing fields, its params no lookup has an entry for, and the fields no layout reads ([Missing fields](/guide/drawing#missing-fields)).

## Collections

A collection is a list of items. The order of the list is the series' order, the order the application shows the items in; nothing else stores it. A collection is stored as one file, or built at each run from the items' own records, each record holding its design. See [Collections and changes](/guide/collections).

## Composing

Each design is composed from the designs of the items before it, so items after it never change it. `gen.compose(collection, { strict })` gives each draft a design this way, and returns `{ collection, added }`: a new collection in which every item has a design, and the ids of the items given one, in the series' order.

- An item that has a design is returned unchanged; its design is the context for the items after it. In a look with a palette, a design without colours holds only layout choices: its item is composed as a draft, with those choices kept (see [Designs](#designs)), and is listed in `added`.
- Composing items after stored designs gives the designs that composing all the items in one call gives.
- Every stored design is checked with `check`, wherever it is in the collection.
- `compose` refuses a collection that isn't a list, an item that isn't an object, an unknown key, a missing, empty or repeated id, and a design that isn't an object. It doesn't check the values of `text`, `content`, `params` and `sizes`; `checkCollection` does.
- With `strict: true`, a draft is an error and nothing is composed. In a look with a palette, so is a design that holds only layout choices.

Composing spreads choices across the series: patterns, window shapes, layout alternatives and [named choices](/guide/choices#composing) are used evenly, and neighbouring items get different colours. See [Spread](/guide/designs#spread) and [Colour](/guide/colour#assignment).

## Checking a design

`gen.check(design)` is the one definition of a valid design. It returns the design, or throws if the design:

- isn't an object;
- names a colour, pattern, shape or layout alternative the generator doesn't have;
- doesn't have a list of exactly `look.accents` accents (default 3), or repeats an accent;
- has a base that is also one of its accents;
- has a contrast that is its base or one of its accents;
- has `colours` with no colour for `base` or an accent slot, or the same colour for two slots, or has both `colours` and `base`, `accents` or `contrast`;
- has no `patterns` object, or a pattern that `look.slots` doesn't allow for its slot;
- has `windows`, `layouts` or `choices` that isn't an object;
- holds a value that one of the look's [named choices](/guide/choices) doesn't have;
- has a seed that isn't a whole number, or has both `seed` and `variant`;
- has a `variant` that is a string: an item names its variant, not its design.

In a look with [variants](/guide/variants#the-item-s-variant), `gen.check(design, { variant })` checks a design against one of them.

A design without colours, and any design in a look without a palette, holds only layout choices: `check` checks its `windows`, `layouts`, `seed` and `choices`, and reads no other field.

A choice nothing uses is ignored: a pattern for a slot items' designs don't choose, an alternative for a layout the look doesn't have or that has no alternatives, and a value for a named choice the look doesn't have or no layout reaches. A design that names a pattern for a slot no layout fills still fits after that pattern is removed from the look or given `choice: false`. `refit` leaves such an entry on a design it keeps.

A design may lack a pattern slot or window slot the generator has; `draw` fills it from the design's seed. A named choice it lacks is drawn as the choice's first value. `compose`, `draw`, `options`, `choose` and `refit` check designs with `check` and add no rules of their own. `gen.vocabulary` lists the names a generator accepts.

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
- `compose` gives each draft its layout choices only: `windows`, `layouts`, `seed` and the `choices` layouts and shapes read. Such a design is a whole design: `strict: true` accepts it.
- `compose`, `geometry`, `reads`, `problems`, `check`, `choose`, `changes` and `changesSince` work. `problems` reads no patterns, so a param that only a pattern reads is listed as unread. `changes` and `changesSince` compare geometry.
- `options`, `draw`, `refit`, `hex`, `colours` and `textColour` throw "the look has no palette".
- `vocabulary.colours` and `vocabulary.patterns` are `[]`.

## Shapes

A shape is a closed path in the unit box `[-.5, .5]²` made of straight lines, circular arcs and curves. Because arcs stay circular under rotation, mirroring and uniform scaling, every shape transforms exactly. See the [Shape library](/reference/shapes) for the built-in set; `star(n,k)` and `polygon(n)` are parametric, and `look.userShapes` adds more, as path commands or [built from other shapes](/reference/shapes#built-shapes). A built shape's [outline can vary](/reference/shapes#an-outline-that-varies) from design to design.

## Patterns

A pattern is a tree of plain objects that places shapes in a region: lattices with symmetries, concentric copies, rays, rotated or sheared frames, subdivision and recursion. Settings can vary by cell index or by seeded randomness. See [Patterns](/guide/patterns).

Patterns are chosen by name. moquette has a library of built-in patterns ([Pattern library](/reference/patterns)), and `look.patterns` can add more. An **open** pattern uses the shape `'$motif'`, which is filled from `look.motifs`; the design records the filled name, for example `tiles(triangle)`.

## Layouts and slots

A layout is a tree of plain objects that divides a surface into regions. Each region is filled with a colour slot (`solid('base')`) or a **pattern slot** (`fill('primary')`), or with a pattern [placed directly](/guide/layouts#a-pattern-placed-directly) (`fill({ pattern: 'stripes' })`), which no design records. The library defines no surfaces of its own; spines, posters, cards, borders and favicons are all layouts written by the user. See [Layouts](/guide/layouts).

The generator's pattern slots are every slot its layouts fill, and every slot filled inside the patterns those slots can choose or the layouts place directly. A design maps each slot to a pattern name, so every layout drawn from the same design shows the same patterns.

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
| `colours` | in place of `base`, `accents` and `contrast`: colour slot → colour name, as in `{ "base": "burnt", "a": "denim", "b": "chocolate", "c": "pink", "contrast": "sky" }` |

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

### A design without colours

A design without colours holds only layout choices: `windows`, `layouts`, `seed` and `choices`, for example `{ "seed": 986781, "layouts": { "sleeve": "right" } }`. A look without a palette composes such designs. In a look with a palette, its item is a draft with those choices kept:

| call | with a design without colours |
|---|---|
| `compose` | composes the item as a draft, keeping the design's seed, alternatives, window shapes and named choices; `strict: true` refuses it |
| `options` | every design keeps its seed, alternatives, window shapes and named choices; `keep: ['colours']` and `keep: ['patterns']` are refused |
| `problems` | the item is checked as a draft, against the reads of the alternative the design names |
| `check`, `choose` | accept it, checking only its layout choices |
| `geometry` | gives its geometry, which reads only layout choices |
| `draw` | refuses it, as it refuses a draft |

A design with `colours`, a `seed` and no `patterns` is such a draft too, and also keeps its colours.
| `changes`, `changesSince` | skip it |
| `refit` | leaves it as it is |

Each layout choice is drawn from its own stream of the item's id, so a design composed without a palette has the seed, alternatives, window shapes and named choices the same item gets once the palette is added.

## Names and spelling

- Option names and values use British spelling; the American spelling is accepted too. Keys of pattern, layout and value nodes: `colour`/`color`, `ruleColour`/`ruleColor`. The palette's own key: `colours`/`colors`. Values: text's `align` `'centre'`/`'center'` and border's `join` `'mitre'`/`'miter'`. Names of layouts, alternatives, patterns, slots, colours, fixed colours, fonts, shapes, anchors and fields are used as given.
- A user shape or pattern may not have the name of a built-in shape or pattern. Its name uses letters, digits, `_`, `-` and `.`.
