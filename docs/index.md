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

<p class="lede">You want things to look good, and you want them to look consistent: whether you're putting out a series of rare groove bootlegs, publishing neglected authors, or sharing links on your socials.</p>

<section class="case">
  <h2>A series of rare groove bootlegs</h2>
  <p>Every release gets its own sleeve, and the record inside matches it. One typeface runs through the whole series. Point at a sleeve to slide its record out.</p>
  <div class="releases">
    <figure v-for="r in data.records" :key="r.title" class="release" tabindex="0" :aria-label="r.title">
      <div class="disc" v-html="r.disc"></div>
      <div class="sleeve" v-html="r.sleeve"></div>
    </figure>
  </div>
  <p class="more"><a :href="withBase('/examples/records.html')">How the records are made</a></p>
</section>

<section class="case">
  <h2>Neglected authors, back in print</h2>
  <p>Each book has its own pattern. The ivory title plate and the typeface make them a series, down to the spines on the shelf.</p>
  <div class="books">
    <figure v-for="b in data.books.filter((b) => !b.onShelfOnly)" :key="b.title" v-html="b.cover"></figure>
    <div class="shelf-row"><div v-for="b in data.books" :key="b.title" class="spine" v-html="b.spine"></div></div>
  </div>
  <p class="more"><a :href="withBase('/examples/books.html')">How the books are made</a></p>
</section>

<section class="case">
  <h2>Links on your socials</h2>
  <p>Every post gets a link-preview card and a matching avatar, so a feed of your links reads as yours.</p>
  <div class="posts">
    <figure v-for="p in data.posts" :key="p.title" class="post"><div class="avatar" v-html="p.avatar"></div><div class="card" v-html="p.card"></div></figure>
  </div>
  <p class="more"><a :href="withBase('/examples/social.html')">How the cards are made</a></p>
</section>

## What it does

moquette is a JavaScript library and command-line tool that generates SVG artwork for a sequence of items.

- **Every item gets its own design.** Each record, book or post gets its own combination of colours and patterns, chosen so that neighbouring items look different from each other.
- **The design matches everywhere it appears.** The same item looks like itself as a sleeve, a record label, a card, a badge or a 16-pixel favicon.
- **The style is yours.** You supply the palette and the fonts, choose which patterns and shapes may be used, and lay out each surface.
- **Designs don't change once made.** An item's design is a small saved record. It redraws exactly the same every time, and adding new items never changes old ones. A design you like can be pinned, and any part of it overridden.
- **The output is plain SVG,** with text as outlines, so it looks the same everywhere. It runs in Node, Bun, Deno or the browser, or from the command line.

## How it works

**1. Describe your style once.** A generator is a palette, fonts, the patterns and shapes it may use, and the surfaces it draws: a sleeve, a cover, a card, and so on. This is plain data, so it can live in a JSON file.

**2. Each item gets a look.** Give the generator your items, for example by their URL slugs. For each one it picks colours and patterns and records them as a look:

<pre class="record"><code>{{ data.record }}</code></pre>

**3. Draw the look anywhere.** The same look rendered into five surfaces of different shapes and sizes:

<div class="layouts-row">
  <figure v-for="a in data.one" :key="a.layout" :style="{ width: a.width + 'px' }" v-html="a.svg"></figure>
</div>
<div class="art" v-html="data.divider"></div>

The patterns come from a library of 38: grids, stripes, sunrises, Truchet tiles, seigaiha waves, asanoha, Islamic star patterns, Mondrian blocks and more, all written as data and extendable with your own. See the [pattern catalogue](/reference/recipes).

## Next

- [Getting started](/guide/getting-started): install it, and draw a first design in a few lines of code.
- [Concepts](/guide/concepts): generators, looks, patterns and layouts.
- [Command line](/guide/cli): generate a folder of SVG files or a preview page from a JSON file.
- [Examples](/examples/records): the three styles above, with their configs.

</div>
