---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Concerts

A chamber music season at a small concert hall, Wrenfield Hall: [`examples/concerts.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/concerts.json).

Every concert is drawn from one design in these layouts:
- **`poster`** (600 × 850): the hall and series, a band of pattern with the photo in it, the performers, the composers and the date.
- **`handout`** (420 × 690): the programme on one sheet: the date and times, the performers, then each work with its composer, dates and movements, two before the interval and one or two after it.
- **`ticket`** (640 × 224): a band of pattern, the performers, the date and the seat, with a stub for the door.
- **`tile`** (480 × 480): for the season's listings: the date large, the performers and composers, the pattern and the photo.
- **`screen`** (1280 × 720): for the foyer on the night: the performers and the evening's timings.

The fonts are Hanken Grotesk, at two weights, and Newsreader, roman and italic.

On this page the poster steps back on hover or focus, and the handout and ticket slide out from behind it.

<div class="wf-season">
  <figure v-for="c in data.season" :key="c.title" class="wf-concert" tabindex="0" :aria-label="c.title">
    <div class="wf-cs"><div class="wf-pc wf-hand" v-html="c.handout"></div><div class="wf-pc wf-tick" v-html="c.ticket"></div><div class="wf-pc wf-post" v-html="c.poster"></div></div>
  </figure>
</div>

Each concert's pieces:

<div class="wf-family" v-for="c in data.season" :key="c.title">
  <h3>{{ c.title }}</h3>
  <div class="wf-row wf-top"><figure v-html="c.poster"></figure><figure v-html="c.handout"></figure><figure v-html="c.tile"></figure></div>
  <div class="wf-row wf-bot"><figure v-html="c.ticket"></figure><figure v-html="c.screen"></figure></div>
</div>

**How the config gets this result:**
- **One ink and one stock per concert.** `accents: 1` gives each design a base colour and one accent. Every base is one of the inks (`rules.rhythm: [1]` with the inks listed as `loud`), and `rules.minContrast: 6` leaves only the pale colours as accents, so each concert is printed in one dark ink on one tinted stock. All the text is set in the ink. `palette.fixed.paper` is available to layouts but given to no design.
- **Patterns from notation.** Every pattern is defined in `recipes`: staves (`stave`), stemless notes on the staves (`melody`), a string's standing waves (`modes`), bar lines in 3 + 3 + 2 (`metre`) and long slurs (`phrases`). They share a stave unit of 7 px: lattices with `cell` fix their scale on every surface, and every band of pattern is a whole number of staves deep, so no stave is cut at a band's edge. `line(…, { dash })` draws the ticket's perforation.
- **Photos.** `draw(…, { content: { photo: url } })` puts an image in the cutout filled by `photo`, in the design's window shape: a circle, a square or a tall rectangle (`userShapes.tall`), chosen by `compose`. `duotone: ['base', 'a']` recolours it from the concert's ink to its stock.
- **The handout.** The works fall on a fixed rhythm of slots, two before the interval and one or two after it. A missing field draws nothing, so a three-work programme leaves the fourth slot empty. The band of pattern at the foot takes up the slack: two boxes carry `when: param('three', true)` and `when: param('four', false)`, and each draw passes `params: { three, four }`.
- **Text.** Every piece's text comes from one `draw(…, { text })` object per concert. Each field has a fixed place and cap height, so the pieces of every concert line up. A duo's names are split over two fields, so a line break falls after "and".
- **Variable fonts.** Each entry in `fonts` is `{ path, variation }`: Hanken Grotesk at `wght` 300 and 500, Newsreader at `wght` 400 and `opsz` 14.
- **Pinned designs.** The concerts shown are pinned.

Photos from Unsplash (Unsplash License): [Alberto Bigoni](https://unsplash.com/photos/AAnoZVR6vm8), [Eric Soubeyrand de Saint Prix](https://unsplash.com/photos/tU8OJ5pdCUQ), [Thái An](https://unsplash.com/photos/aDOBzWkFI4E), [Vidar Nordli-Mathisen](https://unsplash.com/photos/rfVkYXHoGEo).

## Config

<div v-html="data.concerts.config"></div>

## Drawing

<div v-html="data.concerts.code"></div>
