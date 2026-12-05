---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Concerts

A small concert hall needs a poster, a programme, a ticket, a listing tile and a foyer screen for each concert of its chamber music season.

<div class="wf-season">
  <figure v-for="c in data.season" :key="c.title" class="wf-concert" tabindex="0" :aria-label="c.title">
    <div class="wf-cs"><div class="wf-pc wf-hand" v-html="c.handout"></div><div class="wf-pc wf-tick" v-html="c.ticket"></div><div class="wf-pc wf-post" v-html="c.poster"></div></div>
  </figure>
</div>

## Layouts

A layout is a tree of nodes. It divides a surface into regions and fills them with patterns, colours and text. Each node has a `type`; these layouts use:
- **`over`** stacks its children, last on top: the stock, the band of pattern, and the text.
- **`solid`** fills its region with one colour: the concert's stock, under everything.
- **`box`** places a child region inside its parent, by position and size: every band of pattern and every piece of text has a fixed place.
- **`fill`** fills its region with the design's pattern for a slot: the band of notation, and the ticket's perforation.
- **`cutout`** draws a shape and shows a pattern or an image through it: the photo, in the design's window shape.
- **`text`** sets one field of the item's `text` in its region: the hall, the performers, the works, the date and the seat.

Every piece is laid out on the same rhythm: the patterns are drawn on a stave unit of 7 pixels, and every band of pattern is a whole number of staves deep, so no stave is ever cut.

### Poster

The hall and series across the top, a band of pattern seven staves deep with the photo in it, then the performers, the composers and the date.

<div class="layout-piece"><figure v-html="data.season[0].poster"></figure></div>

<details class="excerpt"><summary>the poster layout in concerts.json</summary><div v-html="data.concertsParts.poster"></div></details>

### Handout

The programme on one sheet: the date and the performers, then each work's composer over its title, on a fixed rhythm of slots, with a band of pattern four staves deep at the foot. The fourth work's fields are `optional`: a programme of three works leaves the last slot empty. The first of a duo's two name lines is optional too, so a single name sits on the lower line.

<div class="layout-piece"><figure v-html="data.season[0].handout"></figure></div>

<details class="excerpt"><summary>the handout layout in concerts.json</summary><div v-html="data.concertsParts.handout"></div></details>

### Ticket

A stave of pattern along the top, the performers, the date and the seat, and a stub torn off at the door, marked by a dotted line from the `perf` slot.

<div class="layout-piece wide"><figure v-html="data.season[0].ticket"></figure></div>

<details class="excerpt"><summary>the ticket layout in concerts.json</summary><div v-html="data.concertsParts.ticket"></div></details>

### Listing tile and foyer screen

The tile, for the season's listings, puts the date large beside the pattern and photo. The screen, for the foyer on the night, shows the performers and the evening's timings.

<div class="layout-piece pair"><figure v-html="data.season[0].tile"></figure><figure v-html="data.season[0].screen"></figure></div>

## How the look works

### One ink and one stock

`accents: 1` gives each design a base colour and one accent. The palette holds dark inks and pale stocks; the inks are marked `loud`, and `rules.rhythm: [1]` makes every base loud, so every base is an ink. `rules.minContrast: 6` then leaves only the pale colours as accents, so each concert is printed in one ink on one stock, and all its text is set in the ink.

<details class="excerpt"><summary>the accents, palette and rules in concerts.json</summary><div v-html="data.concertsParts.palette"></div></details>

### Patterns from notation

Every pattern is drawn from music: staves, notes on the staves, long slurs, bar lines, and the shapes a vibrating string makes. In `metre`, the bar lines cycle through heavy and light widths by column in a 3 + 3 + 2 grouping.

<details class="excerpt"><summary>the metre pattern in concerts.json</summary><div v-html="data.concertsParts.metre"></div></details>

<div class="art-grid notation"><figure v-for="n in data.notation" :key="n.name"><div v-html="n.svg"></div><figcaption>{{ n.name }}</figcaption></figure></div>

### Photos

Each concert's photo comes from its item's `content: { photo: url }` and is shown through a `cutout` with `content: 'photo'` and `windowSlot`: its shape is the design's window, which `compose` chooses from `windows` (a circle, a square, or `tall`, a rectangle defined in `userShapes`). `duotone: ['base', 'a']` turns the photo into the concert's ink and stock.

<details class="excerpt"><summary>the windows and the photo cutout in concerts.json</summary><div v-html="data.concertsParts.photo"></div></details>

### Text

Every piece's text comes from the concert's item, one `text` object per concert, and each field has a fixed place and cap height. A duo's names are split over two fields, so the line breaks after "and". The fonts are variable: each font in `fonts` names a file and the instance to draw.

<details class="excerpt"><summary>the fonts in concerts.json</summary><div v-html="data.concertsParts.fonts"></div></details>

Photos from Unsplash (Unsplash License): [Alberto Bigoni](https://unsplash.com/photos/AAnoZVR6vm8), [Eric Soubeyrand de Saint Prix](https://unsplash.com/photos/tU8OJ5pdCUQ), [Thái An](https://unsplash.com/photos/aDOBzWkFI4E), [Vidar Nordli-Mathisen](https://unsplash.com/photos/rfVkYXHoGEo).

## The look

[`examples/concerts.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/concerts.json):

<details class="excerpt"><summary>concerts.json in full</summary><div v-html="data.config.concerts"></div></details>

## Drawing

The concerts at the top were picked from a longer run. Each is an item of `examples/concerts.collection.json` with its stored design, so it draws the same whatever comes before it.

The JavaScript that draws the season: it loads the look and its fonts, reads the collection, composes a design for each concert without one, and draws each item, with its text and photo, as every piece.

<div v-html="data.code.concerts"></div>
