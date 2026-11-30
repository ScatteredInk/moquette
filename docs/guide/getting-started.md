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

`createGenerator` takes a palette and the motifs, patterns and layouts to use. Layouts are built from layout nodes. Each `fill(slot)` names a pattern slot, and every design assigns a pattern to each slot.

<div v-html="data.create"></div>

`createGenerator` throws if the palette has fewer than `accents + 3` colours (default 6), if the config has an unknown key, if a pattern or layout names an unknown pattern, shape, colour slot, font or `ref` target, or if the layouts have pattern slots and the generator has no patterns to choose; the error gives the path in the config.

## Compose designs

<div v-html="data.compose"></div>

- **Order:** items are processed in order, and each design depends only on the items before it. Appending an item leaves existing designs unchanged.
- **Pinning:** `pinned` fields override generated ones. A pinned design still counts as the previous design for the next item's colour rules.
- **Seeds:** `seed` should be stable for the item, for example a slug.

## Draw

<div v-html="data.draw"></div>

The two designs drawn as posters, `first-post` on the left:

<div class="gs-posters"><figure v-for="(p, i) in data.posters" :key="i" v-html="p"></figure></div>

`draw(design, layout, width, height, options)` returns the SVG and the boxes of any regions the layout names with `anchor`. The options are:

| option | type | effect |
|---|---|---|
| `id` | string | prefix for element ids: letters, digits, `_`, `.` and `-`, starting with a letter or `_`. The default is built from the layout's name, the size in whole pixels, and a hash of the layout's name, the design, `text`, `content`, `params`, `minCell` and the exact size. The hash does not cover the generator: give an `id` to place two copies of the same drawing, or drawings from two generators, on one page |
| `content` | `{ slot: url }` | an image shown in the cutout filled by that pattern slot, instead of its pattern |
| `params` | object | values for `param()` in the layout and its patterns. A number must be a number, not text such as `"0.5"` |
| `text` | `{ field: string }` | text for the layout's `text` nodes |
| `minCell` | number | default 1. `subdivide` and a `ref` to a pattern that refers to itself stop at a cell smaller than twice `minCell` px; larger values give smaller files |
| `inner` | boolean | return the drawing without its `<svg>` wrapper |
| `preserveAspectRatio` | string | set on the `<svg>` element; must be a valid SVG value such as `xMidYMid slice` or `none` |

`content`, `params` and `text` are plain objects: only their own properties are read.

## Save a design

A design is plain data. Store it, for example in a post's frontmatter, and pass it to `draw` later, or pin it in `compose`. The first post's design:

<div v-html="data.saved"></div>

`gen.check(design)` throws if a saved design names a colour, pattern, shape or layout alternative that the generator doesn't have. `gen.vocabulary` lists the accepted names.
