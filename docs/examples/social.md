---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Social cards

Link previews for a blog: [`examples/social.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/social.json).

The two layouts are:
- **`card`:** 1200 × 630, the size used for Open Graph and social link previews, with the post's title and the site's name in Archivo Black.
- **`avatar`:** the same look as a small round image.

<div class="example-set posts-set">
  <figure v-for="p in data.posts" :key="p.title" class="post"><div class="avatar" v-html="p.avatar"></div><div class="card" v-html="p.card"></div></figure>
</div>

## Config

<div v-html="data.social.config"></div>

## Drawing

<div v-html="data.social.code"></div>

To use a card as a link preview, convert it to PNG; most social sites don't accept SVG. Any SVG rasteriser will do, for example `resvg` or a headless browser.
