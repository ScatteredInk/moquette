---
layout: home
---

<script setup>
import { data } from './index.data.js'
import { withBase } from 'vitepress'
</script>

<div class="home-body">

<header class="masthead">
  <h1 class="sr-only">moquette</h1>
  <div class="mark" v-html="data.mark"></div>
  <p class="tagline">Endless patterns. One consistent look. For whatever you need to make.</p>
  <p class="actions">
    <a class="btn brand" :href="withBase('/guide/getting-started.html')">Getting started</a>
    <a class="btn" :href="withBase('/guide/concepts.html')">How it works</a>
    <a class="btn" :href="withBase('/reference/recipes.html')">Pattern catalogue</a>
  </p>
</header>

<div class="showcase">
  <div class="row lps"><figure v-for="(s, i) in data.lps" :key="i" v-html="s"></figure></div>
  <div class="row books"><figure v-for="(s, i) in data.books" :key="i" v-html="s"></figure></div>
  <div class="row cards"><figure v-for="(s, i) in data.cards" :key="i" v-html="s"></figure></div>
</div>

<p class="caption">Three styles, each a palette plus a choice of patterns and layouts, applied to four records, four books and four blog posts. Each item's design is generated from its name.</p>

## What it's for

A record label, a publisher, a blog or a shop has many items, and each one needs artwork, usually in several places: a cover, a page header, a link preview, a thumbnail. Designing every item by hand doesn't scale, and stock placeholder images look the same from one site to the next.

moquette generates that artwork:

- **Every item gets its own design.** Each record, book or post gets its own combination of colours and patterns, chosen so that neighbouring items look different from each other.
- **The design matches everywhere it appears.** The same item looks like itself as a cover, a card, a round badge, a banner or a 16-pixel favicon.
- **The style is yours.** You supply the palette, choose which patterns and shapes may be used, and lay out each surface. Different palettes and choices give clearly different styles.
- **Designs don't change once made.** An item's design is a small saved record. It redraws exactly the same every time, and adding new items never changes old ones. A design you like can be pinned, and any part of it overridden.
- **The output is plain SVG.** It's drawn by a small JavaScript library with no dependencies, in Node, Bun, Deno or the browser, or from the command line.

## How it works

**1. Describe your style once.** A generator is a palette, the patterns and shapes it may use, and the surfaces it draws: a cover, a card, a banner, and so on. This is plain data, so it can live in a JSON file.

**2. Each item gets a look.** Give the generator your items, for example by their URL slugs. For each one it picks colours and patterns and records them as a look:

<pre class="record"><code>{{ data.record }}</code></pre>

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
