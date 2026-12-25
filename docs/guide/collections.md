<script setup>
import { data } from './collections.data.js'
</script>

# Collections and changes

A series grows and changes: items are added, reordered and corrected, and the look evolves. This page shows how to store a collection so its designs last, and how to change one item's design or the whole look deliberately.

The examples on this page continue from the `look` and `gen` of [Getting started](/guide/getting-started#create-a-generator):

<details class="excerpt"><summary>the generator from Getting started</summary><div v-html="data.create"></div></details>

## The collection format

A collection is a list of [items](/guide/concepts#items), stored as JSON. moquette has functions to check, read and write collections:

| function | returns | throws |
|---|---|---|
| `checkCollection(collection)` | the collection | if it isn't a list; naming the item, by id or by its place from 0, if an item isn't an object, has an unknown key, has a missing, empty or repeated `id`, has a field of the wrong type (`variant`, `text`, `content`, `params`, `sizes`, `design`), names an image by a path with a `..` segment or a `\` ([Image paths](/guide/drawing#image-paths)), or has an image `{ src, show, darkness }` with another key, a malformed `show` or [`darkness`](/guide/drawing#an-image-s-darkness), or a `show` whose `src` is `""` or isn't a path or a `data:` URL ([The part of an image](/guide/drawing#the-part-of-an-image)) |
| `parseCollection(text)` | the collection read from JSON text | if the text isn't JSON, or isn't a collection |
| `formatCollection(collection)` | JSON text: one item per line, its keys in the order `id`, `variant`, `text`, `content`, `params`, `sizes`, `data`, `design`, ending with a newline; a field given as `null` is left out | if it isn't a collection |

`checkCollection` checks the collection's shape, not whether its designs fit a look; see [Checking a design](/guide/concepts#checking-a-design). `parseCollection` reads back exactly what `formatCollection` writes.

## Storing a collection

moquette doesn't store anything. Your application stores the collection and makes every edit to it, such as adding, removing and reordering items, or changing their text. There are two ways to store it.

### In one file

Use one file when the collection is the only record of the series, as with the [CLI](/guide/cli). Each run reads it, composes, and writes it back when an item was given a design. `posts.json` before the run:

<div v-html="data.before"></div>

<div v-html="data.file"></div>

The file is written with `formatCollection`; a file in another form, such as pretty-printed JSON, is rewritten whole in that form the first time. After the run, the third post's line holds its design, and the other lines are unchanged:

<div v-html="data.after"></div>

### In the items' own records

Use the items' own records when each item already has one, such as a post's frontmatter, a page in a CMS or a database row. The collection is built at each run from those records. Each record holds its item's design in one field, and a design `compose` adds is written back to its record.

<div v-html="data.records"></div>

The records after the run:

<div v-html="data.recordsAfter"></div>

You can also keep the designs in a separate file and match them to the records by id, as long as an item's id never changes.

## The order

Keep the collection's items in the series' order. moquette composes each new item's design after the designs of the items before it, so where a new item sits affects its design. A stored design stays as it is when items are added, removed or reordered; see [Composing](/guide/concepts#composing).

## Drafts

An item without a design is a draft. `compose` returns `{ collection, added }`: the collection with a design for every draft, and `added`, the drafts' ids. A draft's design lasts only if the application stores the collection; until then, each run composes the draft again, so it follows changes to the look and to the items before it.

To draw a draft, give it a design for that call; see [Drawing](/guide/drawing).

### Strict builds

Use `strict: true` when a build must draw only stored designs. `compose` then gives no item a design: if any item is a draft, it throws an error that lists every draft. The CLI's `--strict` does the same.

<div v-html="data.strict"></div>

## Choosing a design

To change an item's design, or to pick one for a new item, ask `options` for some designs to choose from, then store the one you want with `choose`.

`gen.options(collection, id, { count, roll, keep, current, at, variant })` returns up to `count` (default 6) distinct designs for one item, each composed after the items before it, as `compose` composes an item in that place. Drafts before the item count as the designs `compose` gives them.

| option | type | effect |
|---|---|---|
| `count` | whole number from 1 | default 6. The most designs to return; fewer are returned when no more distinct ones are found |
| `roll` | whole number | default 0. The same collection, id, `keep` and `current` give the same designs; another `roll` gives others |
| `keep` | list of `colours`, `patterns`, `windows`, `layouts`, `seed`, `choices`, `choices.<name>`, `colours.<role>` | parts that are the same in every design. `colours` is every [role's](/guide/colour#roles) colour, and `colours.<role>` one of them; `choices` is every [named choice](/guide/choices#keeping-a-choice), and `choices.treatment` one. They are taken from `current` if it is given, else from the item's stored design; with neither, `options` throws, naming the item |
| `current` | design | a design not stored yet to keep parts from, in place of the item's stored design; it must pass `check` |
| `at` | place from 0 | for an id not in the collection, a new item: its place, before the item now there (default: the end); its designs are composed after the items before that place. Refused for an item in the collection |
| `variant` | string | for a new item in a look with [variants](/guide/variants#composing), its variant (default: the look's `defaultVariant`). Refused for an item in the collection |

`gen.choose(collection, id, design, { at, variant })` returns a new collection with `design` stored on the item. An id not in the collection is added as `{ id, design }`, or `{ id, variant, design }` when `variant` is given, at place `at`, the end by default. Every other item, and every other field of the item, is unchanged, and the collection given isn't changed. A design that fails `check` is refused, naming the item. A design without `patterns`, such as `{ colours: { a: 'navy' }, seed: 7 }`, is stored as given and the item is a [draft](/guide/concepts#a-design-without-colours): `compose` keeps what it holds and chooses the rest.

<div v-html="data.options"></div>

The second post's design, and the three options, with its colours kept:

<div class="art-grid">
  <figure><div v-html="data.current"></div><figcaption>stored</figcaption></figure>
  <figure v-for="(p, i) in data.optionPics" :key="i"><div v-html="p"></div><figcaption>choices[{{ i }}]</figcaption></figure>
</div>

<div v-html="data.choices"></div>

`chosen[1]`:

<div v-html="data.chosen"></div>

## Changing the look

A new look can change how stored designs draw, and it can leave some designs it can't draw at all, such as one that uses a pattern the look dropped. See which items it affects with `changes`, then apply it with `refit`.

`gen.changes(collection, next, { sizes })` returns `{ fixed, items }`: it lists the stored items whose drawings `next`, a generator with the changed look, would change.

<div v-html="data.changes"></div>

<div v-html="data.listed"></div>

- `items` has an entry `{ id, layouts, errors, unsized, problems }` for each item with something to list, in the series' order. Each is always a list:

| list | holds |
|---|---|
| `layouts` | the layouts whose drawings differ. A layout `next` doesn't have, or has no size for, counts as a change; one only `next` has isn't listed |
| `errors` | `{ layout, error }` for each layout a generator can't draw, the error beginning "the current look" or "the new look". A layout has at most one from each generator, for the first size it fails at |
| `unsized` | the layouts not compared, because the item, the current look and the option `sizes` give them no size |
| `problems` | the item's problems against `next`, as `next.problems(item)` gives them ([Missing fields](/guide/drawing#missing-fields)): missing, unmatched and unread, and colours that don't keep to the look's roles. When `next` can't check the item's design, they are found against `next`'s layouts as a whole, as for a draft |

- An error stops nothing else: every other layout and size is still compared, so a layout that differs at one size and fails at another is in both `layouts` and `errors`.
- A generator that can't draw an item's design at all gives one error without `layout`, which stands for every layout. The item's `layouts` and `unsized` are then empty.
- An item with problems is listed even when its drawings are equal. Colours that don't keep to the roles list it only if one of them is new: a problem `gen.problems(item)` gives the same doesn't. A listed item's `problems` holds them all.
- A layout both looks give a [fixed design](/guide/layouts#fixed-designs) is compared once, not per item: at the look's size (each generator its own), at each size a stored item gives for it and at each size the option `sizes` adds. `fixed` lists these layouts, as `{ layouts, errors, unsized }`, and is always there. They are left out of the items' entries, so a change to them alone lists no item. They are compared only when the collection holds a stored design.
- A layout only one of the two looks gives a fixed design is compared per item, as any other.
- Each item is drawn with both generators in every layout of the current generator, with `placeholders`, at the size each resolves (the item's `sizes[layout]`, else its own look's `sizes[layout]`), and at every size the option `sizes` (layout → list of `[width, height]`) adds.
- When either look has no palette ([A look without a palette](/guide/concepts#a-look-without-a-palette)), the two looks' [geometry](/guide/drawing#geometry) is compared in place of their drawings.
- Drafts are skipped, and, in a look with a palette, so are designs that hold only layout choices.
- An image named by a path beside the collection is written as its path; no file is read ([Image paths](/guide/drawing#image-paths)). An image in a cutout with `fit: 'contain'` is placed as if it were square.

`next.refit(collection)` applies the change and returns `{ collection, renewed }`:

- A stored design `next` can draw is kept. If it lacks a colour role, pattern slot or window slot, `refit` stores the choice `draw` fills in, and if it lacks a [named choice](/guide/choices#changing-the-choices), the choice's first value, so the item draws as before (see [Adding a layout](#adding-a-layout)).
- A stored design `next` can't draw (an item `changes` lists with an error without `layout`, for the new look) is replaced by a new design composed in its place. The new design keeps every choice of the old one that `next` accepts: seed, layout alternatives, window shapes, patterns, named choices, and each role's colour. Only the others are chosen again: removing a colour from the palette renews the role that had that colour, and when the colours kept leave a role none, another of them. Colours stored for roles the variant fixes or lacks stay too. A design given a colour is written with `colours`; one stored before 0.5 that needs none keeps its [form](/guide/designs#format), and so its default ids, which a colour newly stored changes. `renewed` lists these items.
- Drafts, designs that hold only layout choices, and every field but `design`, are unchanged. The collection given isn't changed.
- In a look without a palette, `refit` throws "the look has no palette".

<div v-html="data.refit"></div>

Each renewed design keeps its colours, its seed and every pattern but asanoha:

<div v-html="data.refitted"></div>

### Adding a layout

You can add a layout that uses slots your stored designs don't have, such as a badge with a pattern of its own. The stored designs stay valid: `draw` fills each new slot from the design's `seed`, so the choice doesn't depend on the items around it. `changes` doesn't list these designs, and their other layouts draw as before. `refit` stores the filled-in choices on each design, so they stay fixed.

<div v-html="data.grow"></div>

The first post's design in `kept`, with `mark` and `badge` stored:

<div v-html="data.kept"></div>

## For people building agent tools

- The look and the collection are the only state an agent needs: designs are stored on the items, and drawing an item with the same look, layout and size always gives the same SVG.
- The agent needs to know when the state it is shown was taken, so it can tell whether the look or the collection has changed since.
- A tool's result should say what changed, before and after, such as the designs or drawings `changes` lists, rather than only that the call succeeded.
