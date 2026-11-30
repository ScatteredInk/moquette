---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Social cards

Images for sharing the posts of a bouldering magazine: [`examples/socials.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/socials.json).

Every post is drawn from one design in these layouts:
- **`card`:** 1200 × 630, for Open Graph link previews.
- **`square`:** 1080 × 1080.
- **`story`:** 1080 × 1920.
- **`banner`:** 1500 × 500.

The site's **`mark`** (200 × 200) is drawn from one fixed design.

<div class="mark-row"><div v-html="data.mark"></div><div v-html="data.mark"></div></div>

<div class="example-set posts-set" v-for="p in data.posts" :key="p.title">
  <figure v-html="p.story"></figure>
  <div class="formats"><figure class="wide" v-html="p.card"></figure><figure v-html="p.square"></figure><figure class="wide" v-html="p.banner"></figure></div>
</div>

**How the config gets this result:**
- **Holds and walls.** `userShapes` defines the holds (crimp, sloper, pinch) and a rounded tile. The patterns bolt them to a wall: `route` (a grid of bolt holes with holds in one colour), `volumes` (triangular facets), `panels` (alternating boards) and `macro` (big holds close up).
- **The route tag.** Each layout places a white tag with a stripe in the design's first accent, the title and the site's name, in Barlow Black.
- **Photos.** `draw(…, { content: { photo: url }, params: { photo: true } })` puts an image in the rounded tile; the cutout is drawn only when `param('photo')` is true. `duotone: ['ink', ['a', 'b', 'c']]` recolours it from ink to the first accent that stands off ink, so each photo takes its design's colours.
- **Pinned designs.** The posts shown are pinned.

Photos from Unsplash (Unsplash License): [Corentin Bruneau](https://unsplash.com/photos/xpkVVBbVk9U), [Ryunosuke Kikuno](https://unsplash.com/photos/XSEazbZB0WY), [Derick Anies](https://unsplash.com/photos/ZHsG61qr5ak).

## Config

<div v-html="data.config.socials"></div>

## Drawing

<div v-html="data.code.socials"></div>

To use a card as a link preview, convert it to PNG; most social sites don't accept SVG. Any SVG rasteriser will do, for example `resvg` or a headless browser.
