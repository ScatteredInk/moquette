<script setup>
import { data } from './collections.data.js'
</script>

# Collections and changes

A series grows and changes: items are added, reordered and corrected, and the look evolves. This page shows how to store a collection so its designs last, and how to change one item's design or the whole look deliberately.

The examples on this page continue from the `look` and `gen` of [Getting started](/guide/getting-started#create-a-generator):

<details class="excerpt"><summary>the generator from Getting started</summary><div v-html="data.create"></div></details>

## The collection format

moquette stores neither the look nor the collection. The application decides where they are stored, when an item's design is stored, and every edit to the list: adding, removing and reordering items, and changing their text.

A collection is a list of items, `[{ id, text, content, params, sizes, data, design }, …]`. [Items](/guide/concepts#items) describes the fields.

| function | returns | throws |
|---|---|---|
| `checkCollection(collection)` | the collection | if it isn't a list; naming the item, by id or by its place from 0, if an item isn't an object, has an unknown key, has a missing, empty or repeated `id`, or has a field of the wrong type (`text`, `content`, `params`, `sizes`, `design`) |
| `parseCollection(text)` | the collection read from JSON text | if the text isn't JSON, or isn't a collection |
| `formatCollection(collection)` | JSON text: one item per line, its keys in the order `id`, `text`, `content`, `params`, `sizes`, `data`, `design`, ending with a newline; a field given as `null` is left out | if it isn't a collection |

`checkCollection` checks the collection's shape, not its designs against a look; `check` does that, and `compose` and `draw` call it. None of the three changes the collection. `parseCollection` reads what `formatCollection` writes as it was.

## Stored as one file

The whole collection is stored in one file. Each run reads it, composes, and writes it back when an item was given a design. The [CLI](/guide/cli) keeps a series this way. `posts.json` before the run:

<div v-html="data.before"></div>

<div v-html="data.file"></div>

After the run, the third post's line holds its design, and the other lines are unchanged:

<div v-html="data.after"></div>

## Stored in the items' own records

The collection is built at each run from the items' own records, such as a post's frontmatter, a page in a CMS or a database row. Each record holds its item's design in one field, and a design `compose` adds is written back to its record.

<div v-html="data.records"></div>

The records after the run:

<div v-html="data.recordsAfter"></div>

Keeping designs in a separate file, matched to records by id, also works, but an item whose id changes then loses its design.

## The order

The order of the list is the series' order: the order the application shows the items in. Nothing else stores it.

Every design is composed after the designs of the items before it in the list, and a stored design stays as it is when the list changes: see [Composing](/guide/concepts#composing).

## Drafts

An item without a design is a draft. `compose` gives each draft a design and lists its id in `added`. The design lasts only if the application stores the collection; until then, each run composes the draft again, so it follows changes to the look and to the items before it.

To draw a draft, give it a design for that call; see [Drawing](/guide/drawing).

### Strict builds

With `strict: true`, `compose` composes nothing and throws if any item is a draft, naming every draft. A build that must draw only stored designs uses it; the CLI's `--strict` does the same.

<div v-html="data.strict"></div>

## Options and choosing

`gen.options(collection, id, { count, roll, keep, current, at })` returns up to `count` (default 6) distinct designs for one item, each composed after the items before it, as `compose` composes an item in that place. Drafts before the item count as the designs `compose` gives them. Nothing is stored.

| option | type | effect |
|---|---|---|
| `count` | whole number from 1 | default 6. The most designs to return; fewer are returned when no more distinct ones are found |
| `roll` | whole number | default 0. The same collection, id, `keep` and `current` give the same designs; another `roll` gives others |
| `keep` | list of `colours`, `patterns`, `windows`, `layouts`, `seed` | parts that are the same in every design. `colours` is the base, accents and contrast. They are taken from `current` if it is given, else from the item's stored design; with neither, `options` throws, naming the item |
| `current` | design | a design not stored yet to keep parts from, in place of the item's stored design; it must pass `check` |
| `at` | place from 0 | for an id not in the collection, a new item: its place, before the item now there (default: the end); its designs are composed after the items before that place. Refused for an item in the collection |

`gen.choose(collection, id, design, { at })` returns a new collection with `design` stored on the item. An id not in the collection is added as `{ id, design }` at place `at`, the end by default. Every other item, and every other field of the item, is unchanged, and the collection given isn't changed. A design that fails `check` is refused, naming the item.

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

Changing the look takes two steps: `changes` lists the items the new look would draw differently, and `refit` applies it.

`gen.changes(collection, next, { sizes })` lists the stored items whose drawings `next`, a generator with the changed look, would change. Nothing is changed.

<div v-html="data.changes"></div>

<div v-html="data.listed"></div>

- An item whose drawings differ is listed as `{ id, layouts }`, with the layouts whose drawings differ. A layout `next` doesn't have, or has no size for, counts as a change.
- An item either generator can't draw is listed as `{ id, error }`, the error beginning "the current look" or "the new look".
- Each item is drawn with both generators in every layout of the current generator, at the size each resolves (the item's `sizes[layout]`, else its own look's `sizes[layout]`), and at every size the option `sizes` (layout → list of `[width, height]`) adds. A layout with no size and none added isn't compared, and is listed in the item's `unsized`.
- Drafts are skipped. The cost is two drawings per item, layout and size.

`next.refit(collection)` applies the change and returns `{ collection, renewed }`:

- A stored design `next` can draw is kept. If it lacks a pattern slot or window slot, `refit` stores the choice `draw` fills in, so the item draws as before (see [A look that gains a slot](#a-look-that-gains-a-slot)).
- A stored design `next` can't draw (an item `changes` lists with an error) is replaced by a new design composed in its place. The new design keeps every choice of the old one that `next` accepts: seed, layout alternatives, window shapes, patterns, base, contrast, and each accent in its place. `renewed` lists these items.
- Drafts, and every field but `design`, are unchanged. The collection given isn't changed.

<div v-html="data.refit"></div>

Each renewed design keeps its colours, its seed and every pattern but asanoha:

<div v-html="data.refitted"></div>

### A look that gains a slot

A design that lacks a pattern slot or window slot the look has gained is valid: `draw` fills the slot from the design's `seed`, so the choice is the same whatever items surround the design. `changes` doesn't list it, and layouts that don't use the slot draw as before. `refit` stores the filled-in choices on the design, so it draws as before.

<div v-html="data.grow"></div>

The first post's design in `kept`, with `mark` and `badge` stored:

<div v-html="data.kept"></div>
