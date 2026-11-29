---
layout: home
hero:
  name: cover-composer
  tagline: Artwork for every post, product or project on your site, generated in your own style and matched across every place it appears.
  actions:
    - theme: brand
      text: Getting started
      link: /guide/getting-started
    - theme: alt
      text: How it works
      link: /guide/concepts
    - theme: alt
      text: Pattern catalogue
      link: /reference/recipes
---

<script setup>
import { data } from './index.data.js'
</script>

<div class="home-body">

<div class="wall">
  <figure v-for="(t, i) in data.wall" :key="i" :class="['wall-' + t.layout]" v-html="t.svg"></figure>
</div>
<div class="banners">
  <figure v-for="(b, i) in data.banners" :key="i" v-html="b"></figure>
</div>

<p class="caption">Everything above is generated: four styles, each a palette plus a choice of patterns and layouts, drawn for 40 made-up items.</p>

## What it's for

A blog, a shop, a podcast or a portfolio has many items, and each one needs artwork, usually in several places at once: a thumbnail, a page header, a social card, a favicon. Designing every item by hand doesn't scale, and placeholder images all look the same.

cover-composer generates that artwork:

- **Every item gets its own design.** Each post, product or episode gets its own combination of colours and patterns, chosen so that neighbouring items look different from each other.
- **The design matches everywhere it appears.** The same item looks like itself as a poster, a card, a round badge, a banner or a 16-pixel favicon.
- **The style is yours.** You supply the palette, choose which patterns and shapes may be used, and lay out each surface. Two sites using the library look nothing alike.
- **Designs don't change once made.** An item's design is a small saved record. It redraws exactly the same every time, and adding new items never changes old ones. A design you like can be pinned, and any part of it overridden.
- **The output is plain SVG.** It's drawn by a small JavaScript library with no dependencies, in Node, Bun, Deno or the browser, or from the command line.

<div class="shelf">
  <div v-for="(s, i) in data.shelf" :key="i" class="spine" v-html="s"></div>
</div>
<p class="caption">The covers of a personal site, generated as video-tape spines.</p>

## How it works

**1. Describe your style once.** A generator is a palette, the patterns and shapes it may use, and the surfaces it draws: a poster, a card, a banner, and so on. This is plain data, so it can live in a JSON file.

**2. Each item gets a look.** Give the generator your items, for example by their URL slugs. For each one it picks colours and patterns and records them as a look:

<div class="language-yaml"><pre class="record"><code>{{ data.record }}</code></pre></div>

**3. Draw the look anywhere.** The same look rendered into five surfaces of different shapes and sizes:

<div class="layouts-row">
  <figure v-for="a in data.one" :key="a.layout" :style="{ width: a.width + 'px' }" v-html="a.svg"></figure>
</div>
<div class="art" v-html="data.divider"></div>

The patterns come from a library of 38: grids, stripes, bands, sunrises, Truchet tiles, seigaiha waves, asanoha, Islamic star patterns, Mondrian blocks and more, all written as data and extendable with your own. See the [pattern catalogue](/reference/recipes).

## Next

- [Getting started](/guide/getting-started): install it, and draw a first design in a few lines of code.
- [Concepts](/guide/concepts): generators, looks, patterns and layouts.
- [Command line](/guide/cli): generate a folder of SVG files or a preview page from a JSON file.
- [Examples](/examples): two complete styles across nine surfaces.

</div>
