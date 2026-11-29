---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Books

A small press reissuing neglected authors: [`examples/press.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/press.json).

The two layouts are:
- **`cover`:** the book's pattern, full bleed, with a paper title plate ruled top and bottom.
- **`spine`:** the title set vertically between two bands of the pattern.

The plate, its rules and the font (Libre Caslon Display) are the same on every book, and the pattern and colours change.

<div class="example-set books-set">
  <figure v-for="b in data.books.filter((b) => !b.onShelfOnly)" :key="b.title" v-html="b.cover"></figure>
</div>
<div class="shelf-row example-shelf"><div v-for="b in data.books" :key="b.title" class="spine" v-html="b.spine"></div></div>

## Config

<div v-html="data.press.config"></div>

## Drawing

<div v-html="data.press.code"></div>
