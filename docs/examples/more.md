---
aside: false
---

<script setup>
import { data } from './more.data.js'
</script>

# More examples

## Two generators

[`examples/indigo.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/indigo.json) (the first five rows) and [`examples/geometric.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/geometric.json) (the last five) share nine layouts but differ in palette, shapes, outlines and recipes. Each row is one look, drawn in each layout in this order: poster, page edge, card front, card back, badge, favicon at 32 and 16 px, social tile, banner, divider.

<component is="style">{{ data.alternativesCss }}</component>
<div v-html="data.alternatives"></div>

## Migrating the side-projects tapes

`examples/tapes/` rebuilds the side-projects site's covers as a generator, with layouts for the spine, face, header, frame and rule. It includes an adapter that keeps the site's current calls and `migrate.js`, which converts saved covers from the previous format. Below, in pairs, the previous generator (first) and the migrated looks drawn by this library (second):
- a shelf of twelve spines;
- six faces;
- a frame;
- a header.

<component is="style">{{ data.tapesCss }}</component>
<div v-html="data.tapes"></div>
