---
layout: home
hero:
  name: cover-composer
  tagline: Deterministic SVG generator for consistent graphics across several layouts.
  actions:
    - theme: brand
      text: Getting started
      link: /guide/getting-started
    - theme: alt
      text: Recipes
      link: /reference/recipes
    - theme: alt
      text: API
      link: /reference/api/
---

<script setup>
import { data } from './index.data.js'
</script>

<div class="vp-doc" style="max-width: 1152px; margin: 0 auto; padding: 0 24px 48px">

A generator is built from a palette and a selection of shapes, patterns and layouts. `compose` assigns each item in a sequence a look; `draw` renders a look into any of the generator's layouts. Below, two looks from [`examples/indigo.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/indigo.json), each drawn into six layouts.

<template v-for="(row, i) in data" :key="i">
<div class="layouts-row">
  <figure v-for="a in row.art" :key="a.name" :style="{ width: a.width + 'px' }" v-html="a.svg"></figure>
</div>
<div class="art" v-html="row.divider"></div>
</template>

- Output is SVG text with stable ids. The same look, layout and size give byte-identical output in Node, Bun, Deno and browsers.
- The library has no dependencies and no Node-only APIs. A [command-line tool](/guide/cli) is included.
- Patterns are plain data: lattices, symmetries and seeded values, from checkerboards to [seigaiha, asanoha and Islamic star patterns](/reference/recipes).

</div>
