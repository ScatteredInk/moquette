<script setup>
import { data } from './getting-started.data.js'
</script>

# Getting started

## Install

```sh
npm install moquette
```

- **Library:** ES modules. Its one dependency is [opentype.js](https://github.com/opentypejs/opentype.js), used to read fonts. It runs in Node 20+, Bun, Deno and browsers.
- **CLI:** requires Node 20+.
- **Types:** TypeScript declarations are included (`types/`).

## Create a generator

`createGenerator` takes a look: a palette and the motifs, patterns and layouts to use. Layouts are built from layout nodes. Each `fill(slot)` names a pattern slot, and every design assigns a pattern to each slot.

<div v-html="data.create"></div>

`createGenerator` throws if the palette has fewer than `accents + 3` colours (default 6), if the config has an unknown key, if a pattern or layout names an unknown pattern, shape, colour slot, font or `ref` target, or if the layouts have pattern slots and the generator has no patterns to choose; the error gives the path in the config.

## Compose a collection

A collection is a list of items in the series' order. Each item is named by an `id`, such as a post's slug, and can hold its `text`, `content` (photos), `params`, `sizes` and `design`; see [Items](/guide/concepts#items).

<div v-html="data.compose"></div>

`compose` returns a new collection in which every item has a design, and `added`, the ids of the items it gave designs to. Each design is composed after the designs of the items before it. The collection given is unchanged.

## Draw

<div v-html="data.draw"></div>

The two items drawn as posters, `first-post` on the left:

<div class="gs-posters"><figure v-for="(p, i) in data.posters" :key="i" v-html="p"></figure></div>

`draw(item, layout)` draws an item with its design, at the look's `sizes[layout]`, and returns `{ svg, anchors }`: the SVG, and the boxes of the regions the layout names with `anchor`. An item without a design is refused. Sizes, values for one drawing and anchors are described in [Drawing](/guide/drawing).

## Keep the designs

A design is plain data. Store the collection compose returns, and the next run returns the stored designs as they are and composes only the items without one:

<div v-html="data.save"></div>

`formatCollection` writes one item per line, so a new design is a one-line change in the file:

<div v-html="data.file"></div>

A design can also be stored in each item's own record, for example in a post's frontmatter. The first post's design:

<div v-html="data.saved"></div>

[Keeping a series](/guide/series) describes both ways of storing a collection, items without designs, choosing a design and changing the look.

## Colours in CSS

`gen.hex(name)` returns the hex value of a colour in `palette.colours`, so a page can use a design's colours around its drawing:

<div v-html="data.hex"></div>

<div v-html="data.css"></div>

`hex` throws for a name that isn't in `palette.colours`, including the names of fixed colours.
