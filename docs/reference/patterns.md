---
aside: false
---

<script setup>
import { data } from './patterns.data.js'
</script>

# Patterns

The built-in patterns, each drawn as a square and as a strip, with its source. A look chooses from them with `patterns`.

Some patterns are open: they draw a shape the look supplies, written `'$motif'` in the source and filled from the look's `motifs`. They are shown here with one shape, and a design names them with the shape in brackets, such as `tiles(quarter)`.

<div v-for="r in data" :key="r.name" class="catalogue-entry">
  <div class="pics"><div v-html="r.square"></div><div v-html="r.strip"></div></div>
  <div>
    <h3 :id="r.name">{{ r.name }}<Badge v-if="r.open" type="info" :text="'open: ' + r.shown" /></h3>
    <div v-html="r.source"></div>
  </div>
</div>
