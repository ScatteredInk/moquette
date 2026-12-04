---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Books

A small press publishing books about networks and systems needs a cover and a spine for each book.

<div class="books">
  <figure v-for="b in data.books" :key="b.title" class="book" tabindex="0" :aria-label="b.title">
    <div class="book-3d"><div class="book-spine" v-html="b.spine"></div><div class="book-cover" v-html="b.cover"></div></div>
  </figure>
</div>

## Layouts

A layout is a tree of nodes. It divides a surface into regions and fills them with patterns, colours and text. Each node has a `type`; these layouts use:
- **`over`** stacks its children, last on top: the cover's paper, pattern, disc and text.
- **`solid`** fills its region with one colour: here the fixed `paper`.
- **`fill`** fills its region with the design's pattern for a slot: the cover's `primary`.
- **`cutout`** draws a shape, sized as a fraction of its region, in a colour or filled with a pattern: the cover's paper disc and the spine's ant.
- **`split`** divides its region along an axis into parts: the spine, from top to foot.
- **`box`** places a child region inside its parent, by position and size: the title and author on the cover.
- **`text`** sets one field of the item's `text` in its region: the title and the author.

### Cover

The cover stacks layers with `over`: paper, the book's `primary` pattern full bleed, a paper disc cut out above the middle, and the text. The title is set in a fixed box in the disc, at one size on every book, and the author on a fixed line below it.

<details class="excerpt"><summary>the cover layout in books.json</summary><div v-html="data.booksParts.cover"></div></details>

### Spine

The spine is paper, split from top to bottom: the title, set vertically, takes what's left; the author takes the next 0.26, also vertical; and the press's mark, an ant, sits at the foot in the base colour.

<details class="excerpt"><summary>the spine layout in books.json</summary><div v-html="data.booksParts.spine"></div></details>

### Text

Everything is set in Gloock. The title takes the book's base colour and the author its accent, so the type is printed in the same two inks as the pattern. `rotate: 90` turns the spine's text to run down it.

<details class="excerpt"><summary>the font and the title's box in books.json</summary><div v-html="data.booksParts.title"></div></details>

## How the look works

### Two inks

`accents: 1` gives each design a base colour and a single accent, so every book is printed in two inks on the same paper. `fixed` makes the paper the same on every book. `rules.minContrast` lowers the contrast the two inks need against each other, so closer pairs of inks are allowed.

<details class="excerpt"><summary>the accents, palette and rules in books.json</summary><div v-html="data.booksParts.palette"></div></details>

### Moiré patterns

Every pattern is two constructions, one in each ink, laid over each other; where their lines cross, the interference is the image. In `moire`, one set of rings is centred above the middle in the base colour, and a second set, in the accent, is centred low and to one side, picked for each design.

<details class="excerpt"><summary>the moire pattern in books.json</summary><div v-html="data.booksParts.moire"></div></details>

<div class="art-grid"><figure v-for="(f, i) in data.booksPics.moire" :key="i" v-html="f"></figure></div>

The others work the same way: stripes a few degrees apart (`lines`), two fans of rays (`rays`), two sets of concentric squares (`squares`), and rings over stripes (`ring-lines`).

### Recursion

`targets` draws rings over a grid of targets, and the grid draws itself inside its own cells. `ref` draws a named pattern in place: `target-cell` puts a target in each cell of a grid two across, and in some cells (`chance` 0.45) a smaller `target-cell` again, down to `depth` 4. `target-cell` is given with `choice: false`, so it is never chosen for a slot on its own.

<details class="excerpt"><summary>the targets and target-cell patterns in books.json</summary><div v-html="data.booksParts.targets"></div></details>

### The mark

The ant is a shape of its own, defined in `userShapes` as path commands in a unit box, from -0.5 to 0.5 each way. Its body is circles for the abdomen, waist, thorax and head, each a move and two arcs; its legs and antennae are short segments, each a thin four-sided path of a move and three lines. Overlapping, they fill as one shape. Once defined, it can be used like a built-in shape, here as the spine's `cutout`.

<details class="excerpt"><summary>the ant in books.json</summary><div v-html="data.booksParts.ant"></div></details>

Because the ant is a shape, a pattern can use it too, as in this stylish tote bag.

<div class="ant-tote"><figure v-html="data.booksPics.ant"></figure><figure v-html="data.booksPics.tote"></figure></div>

## The look

[`examples/books.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/books.json):

<details class="excerpt"><summary>books.json in full</summary><div v-html="data.config.books"></div></details>

## Drawing

The books at the top were picked from a longer run. Each is an item of `examples/books.collection.json` with its stored design, so it draws the same whatever comes before it.

The JavaScript that draws the books: it loads the look and its font, reads the collection, composes a design for each book without one, and draws each item as a cover and a spine.

<div v-html="data.code.books"></div>
