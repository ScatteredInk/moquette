---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Records

A label releasing a series of rare groove bootlegs needs a sleeve and a disc for each record, and a picture disc for a release with a photo: all different, and all recognisably from the same label.

<div class="releases">
  <figure v-for="r in data.records" :key="r.title" class="release" tabindex="0" :aria-label="r.title">
    <div class="disc" v-html="r.disc"></div>
    <div class="sleeve" v-html="r.sleeve"></div>
  </figure>
</div>

## Layouts

A layout is a tree of nodes. It divides a surface into regions and fills them with patterns, colours and text. Each node has a `type`; these layouts use:
- **`split`** divides its region along an axis into parts, each a fraction of the whole or `"*"` for what's left, with a `rule` between them.
- **`fill`** fills its region with the design's pattern for a slot.
- **`solid`** fills its region with one colour.
- **`over`** stacks its children, last on top.
- **`cutout`** draws a shape, sized as a fraction of its region, filled with a colour, with a `child` pattern, or with an image from the item.
- **`box`** places a child region inside its parent.
- **`text`** sets a line or more of text in its region (see [Text](#text)).

### Sleeve

The sleeve is split side to side: 0.6 of its width takes the release's `primary` pattern, and the rest is a panel split top to bottom, with the `secondary` stripes in its top 0.4 and the paper below, where a `box` holds the title and artist. Rules 6 pixels wide, in ink, separate the parts.

<details class="excerpt"><summary>the sleeve layout in records.json</summary><div v-html="data.recordsParts.sleeve"></div></details>

The sleeve has alternatives, `right` and `left`, which are mirror images: the panel on the right or on the left. `compose` picks one for each release and records it in the design as `layouts: { sleeve: 'right' }`.

### Disc

The disc stacks circular cutouts with `over`: the black vinyl, the grooves, the centre label in the release's `primary` pattern, the paper label and the spindle hole. The title and artist sit on the paper label in `box` nodes.

<details class="excerpt"><summary>the disc layout in records.json</summary><div v-html="data.recordsParts.disc"></div></details>

Because the disc's centre label uses the same `primary` slot as the sleeve, each disc carries its sleeve's pattern.

### Picture disc

The picture disc shows the release's photo across its face, inside a rim of vinyl, with the paper label and its text over it as on the disc. The face is a `cutout` with `content: "photo"`: it shows the image the item names in `content: { photo: … }`. Low Tide at Margate names a file beside the collection, `photos/botany-bay-1965.jpg` ([Image paths](/guide/drawing#image-paths)).

<div class="art-grid"><figure v-for="p in data.pictures" :key="p.title" v-html="p.picture"></figure></div>

`duotone: ["ink", ["base", "a", "b", "c"]]` turns the photo into two colours: its darks become `ink` and its lights the first of the release's colours that stands out against ink. The face's child, `fill("primary")`, makes the photo optional: a release without one shows its `primary` pattern there, so every release can be drawn as a picture disc.

<details class="excerpt"><summary>the picture layout in records.json</summary><div v-html="data.recordsParts.picture"></div></details>

Photo: The arch at Botany Bay, Margate, 1965, by R.W. Gallois ([Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Botany_Bay_Arch_Gallois_1965.jpg), public domain: UK Crown copyright expired).

### Text

Fonts are loaded from files and named in `fonts`. A `text` node sets one field of the item's `text` in its region: `size` is the cap height as a fraction of the region's height, `lines` the most lines it may wrap to, and it shrinks to fit when a title is long.

<details class="excerpt"><summary>the font and the title's text node in records.json, and the draw call</summary><div v-html="data.recordsParts.text"></div><div v-html="data.recordsParts.draw"></div></details>

## How the look works

### Custom patterns

Every pattern in this look is written in `patterns`, in the same grammar as the built-in ones. A value can vary between designs: `pick` chooses one of its `values`, and `range` a number between `min` and `max`, seeded by the design's `seed`. In `fan`, they decide which bottom corner the rays start from, how many there are and the angle of the first; `cycle` then colours the rays a, b, c in turn. Inside something that repeats, a `pick` is made afresh for each cell or ring; wrapping it in `once` makes one choice for the whole pattern.

<details class="excerpt"><summary>the fan pattern in records.json</summary><div v-html="data.recordsParts.fan"></div></details>

<div class="art-grid"><figure v-for="(f, i) in data.recordsPics.fan" :key="i" v-html="f"></figure></div>

### Assigning patterns

`slots` limits which patterns a slot may take. The main area takes the large patterns, the block above the type only `grille` (the stripes), and the disc only `grooves`, so stripes never fill the main area and the grooves never leave the disc.

<details class="excerpt"><summary>the slots in records.json</summary><div v-html="data.recordsParts.slots"></div></details>

### Colours

Patterns never name colours: they use the colour slots `base`, `a`, `b` and `c`. For each design, the generator assigns a colour from `colours` to each slot, so the same pattern comes out in different colours on every release. `fixed` colours are the same on every release and are never assigned to a slot: the layouts and patterns name them directly, as the disc does with `"colour": "vinyl"`.

<details class="excerpt"><summary>the palette in records.json</summary><div v-html="data.recordsParts.palette"></div></details>

### Spreading choices across the series

`compose` makes each release's choices with the releases before it in mind, so that a run looks varied and neighbours differ.

- **Patterns and panel side.** Each release gets the pattern, and the panel side, used least by the releases before it, so a run uses them all before repeating one.
- **Loud or quiet base.** `loud` in the palette marks the strong colours. Releases follow a set rhythm of loud and quiet bases (quiet, loud, quiet, quiet, loud, quiet, loud, quiet, then again), so strong releases are spaced out.
- **Base colour.** A colour of the right kind that hasn't yet been a base, chosen from those furthest from the previous release's base. Once every colour of that kind has been a base, it starts again.
- **Accents.** Never the previous release's base or accents, and each must stand out against the base. A loud base takes at most one loud accent.

The rules can be changed in the look's `rules`; see [Colour](/guide/colour).

## The look

[`examples/records.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/records.json):

<details class="excerpt"><summary>records.json in full</summary><div v-html="data.config.records"></div></details>

## Drawing

The releases at the top were picked from a longer run. Each is an item of `examples/records.collection.json` with its stored design, so it draws the same whatever comes before it.

The JavaScript that draws the releases: it loads the look and its font, reads the collection, composes a design for each release without one, and draws each item as a sleeve, a disc and a picture disc, reading the photos beside the collection.

<div v-html="data.code.records"></div>

From the command line, with font paths read relative to the config and photos relative to the collection: one release's sleeve, and every release in every layout:

```sh
npx moquette draw examples/records.json --items examples/records.collection.json --item for-auntie-lorna --layout sleeve -o for-auntie-lorna.svg
npx moquette render examples/records.json --items examples/records.collection.json -o sleeves
```
