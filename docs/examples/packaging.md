---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Packaging

Tea cartons for a small blender, Ostra: [`examples/packaging.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/packaging.json).

Each tea's carton is a reverse tuck end carton: walls, a lid and a base, tuck flaps, dust flaps and a glue flap. Every face and flap is its own layout, drawn from the tea's design at its own size:
- **`front`** (240 × 384): the pattern, with a paper band carrying the mark, the brand, the weight, the tea's name, kind, origin and tasting notes.
- **`back`** (240 × 384): the band with the mark and a short statement.
- **`sideR`** and **`sideL`** (144 × 384): the band with the name and brewing guide, and with the ingredients and maker.
- **`lid`** and **`base`** (240 × 144): the mark on a paper roundel; the batch and date on a paper panel.
- **`tuck`**, **`dust`** and **`glue`**: the pattern alone. The page cuts their outlines.

The font is Albert Sans, in one weight.

On this page the faces are assembled into a carton with CSS 3D transforms. It unfolds into its net on hover or focus.

<div class="cartons example-cartons">
  <figure v-for="c in data.packs" :key="c.title" class="carton" tabindex="0" :aria-label="c.label" v-html="c.html"></figure>
</div>

The same cartons, flat:

<div class="carton-nets">
  <figure v-for="c in data.nets" :key="c.title" class="carton is-open" :aria-label="c.label" v-html="c.html"></figure>
</div>

**How the config gets this result:**
- **Two colours per tea.** `accents: 1` gives each tea a base colour and one accent, from the palette. `palette.fixed` gives every carton the same `paper`, and `kraft` for the inside of the board.
- **One scale on every face.** Every recipe repeats on a lattice with `cell: 12`, so a pattern has the same scale on every face, whatever its size. Every edge is a multiple of four cells and every pattern repeats every one, two or four cells, so each pattern continues unbroken across the folds.
- **Fine patterns of its own.** Every pattern is defined in `recipes`: graph paper, running stitch, basket weave, a dot screen, leaves, pinstripes, a windowpane check and hatching. Lines the length of a face are single lines on lattices of tall or wide cells (`aspect: 64` and `aspect: 1 / 64`); the stitch and the weave are dashed lines (`line(…, { dash, dashOffset })`).
- **The flaps.** The glue flap is 1:8, so `fill('primary', { strip: false })` keeps it on the same lattice rather than the [strip rules](/guide/patterns#strips).
- **The mark.** `userShapes.mark` is a sun on a horizon, set on the front, the back and the lid.
- **Text.** Every face's text comes from one `draw(…, { text })` object per tea. Each field has a fixed place, so the fronts line up.
- **Pinned designs.** The teas shown are pinned.

## Config

<div v-html="data.packaging.config"></div>

## Drawing

<div v-html="data.packaging.code"></div>
