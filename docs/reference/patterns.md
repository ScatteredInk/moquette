---
aside: false
---

<script setup>
import { data } from './patterns.data.js'
</script>

# Patterns

Every built-in pattern, drawn as a 160 × 160 square and a 480 × 24 strip, with its source. Open patterns, those with a shape slot (`'$motif'`), are shown filled with one shape; designs name them as `name(shape)`. The colours are the colour slots `base`, `a`, `b`, `c` and `ink`.

The sources are taken from `src/catalogue.js`, where `ring4` is `cycle('a', 'b', 'c', 'base')` and `$` is the shape slot `'$motif'`.

<div v-for="r in data" :key="r.name" class="catalogue-entry">
  <div class="pics"><div v-html="r.square"></div><div v-html="r.strip"></div></div>
  <div>
    <h3 :id="r.name">{{ r.name }}<Badge v-if="r.open" type="info" :text="'open: ' + r.shown" /></h3>
    <div v-html="r.source"></div>
  </div>
</div>
