---
aside: false
---

<script setup>
import { data } from './patterns.data.js'
</script>

# Pattern library

The built-in patterns, each drawn as a square and as a strip, with its source. A look uses one by naming it in `patterns`, alongside any patterns of its own (see [Adding your own](/guide/patterns#adding-your-own)).

Some patterns are open: they draw a shape the look supplies, written `'$motif'` in the source and filled from the look's `motifs`. A design names an open pattern with its shape in brackets, such as `tiles(quarter)`. Each open pattern is shown here filled with one shape.

<div v-for="r in data" :key="r.name" class="catalogue-entry">
  <div class="pics"><div v-html="r.square"></div><div v-html="r.strip"></div></div>
  <div>
    <h3 :id="r.name">{{ r.name }}<span v-if="r.open" class="open-note">open, shown as {{ r.shown }}</span></h3>
    <div v-html="r.source"></div>
  </div>
</div>
