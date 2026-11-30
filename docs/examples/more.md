---
aside: false
---

<script setup>
import { data } from './more.data.js'
</script>

# More examples

## Two generators

[`examples/indigo.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/indigo.json) (the first five rows) and [`examples/geometric.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/geometric.json) (the last five) share their layouts but differ in palette, motifs, windows and patterns. Each row is one design, drawn in each layout in this order: poster, page edge, card front, card back, badge, favicon at 32 and 16 px, social tile, banner, divider.

<component is="style">{{ data.alternativesCss }}</component>
<div v-html="data.alternatives"></div>
