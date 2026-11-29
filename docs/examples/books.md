---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Books

A press publishing books about networks and systems: [`examples/press.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/press.json).

The two layouts are:
- **`cover`:** the book's pattern, full bleed, with a paper disc. The title is centred in the disc at one size on every book, and the author sits on a fixed line below it.
- **`spine`:** the title from the top and the author towards the foot, set vertically on paper, with the press's mark at the foot.

The font is Gloock on every book.

<div class="example-set books-set">
  <figure v-for="b in data.books" :key="b.title" v-html="b.cover"></figure>
</div>
<div class="shelf-row example-shelf"><div v-for="b in data.books" :key="b.title" class="spine" v-html="b.spine"></div></div>

**How the config gets this result:**
- **Two inks.** `accents: 1` gives each book a base colour and one accent: two inks, from a palette of nine. `palette.fixed` gives every book the same `paper`.
- **Moiré patterns.** Each recipe is two constructions, one per ink, and their interference is the image: two ring systems from different centres (`moire`), two fields of stripes a few degrees apart (`lines`), two fans of rays (`rays`), two sets of concentric squares (`squares`), rings over stripes (`ring-lines`), and recursive targets under rings (`targets`, through `ref`).
- **The mark.** `userShapes.ant` is an ant in shape commands, cut out of the spine in the first ink.
- **Pinned looks.** The four books shown are pinned, so they draw the same whatever comes before them.

## Config

<div v-html="data.press.config"></div>

## Drawing

<div v-html="data.press.code"></div>
