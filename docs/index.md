---
layout: home
---

<script setup>
import { ref, onMounted } from 'vue'
import { data } from './index.data.js'
const tabs = [['records', 'Records'], ['books', 'Books'], ['socials', 'Socials'], ['concerts', 'Concerts']]
const tab = ref('records')
// the open tab's drawings load first; once the page has loaded and the browser is idle, the other tabs' drawings load too,
// so switching tabs shows them at once
onMounted(() => {
  const preload = () => document.querySelectorAll('.showcase img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(preload, { timeout: 2000 }) : setTimeout(preload, 300));
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
})
</script>

<div class="home-body">

<header class="masthead">
  <h1 class="sr-only">moquette</h1>
  <div class="mark" v-html="data.mark"></div>
  <p class="tagline">One look. Endless patterns. For whatever you make.</p>
</header>

<p class="lede">Use moquette when things need to look consistently good. Define your look and layouts, then generate designs that belong together, from <button class="lw" :class="{ on: tab === 'records' }" @click="tab = 'records'">records</button> and <button class="lw" :class="{ on: tab === 'books' }" @click="tab = 'books'">books</button> to <button class="lw" :class="{ on: tab === 'socials' }" @click="tab = 'socials'">social shares</button> and <button class="lw" :class="{ on: tab === 'concerts' }" @click="tab = 'concerts'">event posters</button>.</p>

<div class="showcase">
  <div class="index" role="tablist">
    <button v-for="[key, label] in tabs" :key="key" role="tab" :id="'tab-' + key" :aria-controls="'panel-' + key" :aria-selected="tab === key" :class="{ on: tab === key }" @click="tab = key">{{ label }}</button>
  </div>
  <div class="stage">
<div v-show="tab === 'records'" id="panel-records" role="tabpanel" aria-labelledby="tab-records" class="panel">
    <div class="releases">
      <figure v-for="r in data.records" :key="r.title" class="release" tabindex="0" :aria-label="r.title">
        <div class="disc" v-html="r.disc"></div>
        <div class="sleeve" v-html="r.sleeve"></div>
      </figure>
    </div>
  </div>
  <div v-show="tab === 'books'" id="panel-books" role="tabpanel" aria-labelledby="tab-books" class="panel">
    <div class="books">
      <figure v-for="b in data.books" :key="b.title" class="book" tabindex="0" :aria-label="b.title">
        <div class="book-3d"><div class="book-spine" v-html="b.spine"></div><div class="book-cover" v-html="b.cover"></div></div>
      </figure>
    </div>
  </div>
  <div v-show="tab === 'socials'" id="panel-socials" role="tabpanel" aria-labelledby="tab-socials" class="panel">
    <div class="profile"><div class="avatar" v-html="data.siteMark"></div><div class="who"><b>Problems</b><span>@problemsmag</span></div></div>
    <div class="posts">
      <figure v-for="p in data.posts" :key="p.title" class="post" tabindex="0" :aria-label="p.title">
        <div class="fmt story" v-html="p.story"></div><div class="fmt square" v-html="p.square"></div><div class="fmt banner" v-html="p.banner"></div><div class="fmt card" v-html="p.card"></div>
      </figure>
    </div>
  </div>
  <div v-show="tab === 'concerts'" id="panel-concerts" role="tabpanel" aria-labelledby="tab-concerts" class="panel">
    <div class="wf-season">
      <figure v-for="c in data.concerts" :key="c.title" class="wf-concert" tabindex="0" :aria-label="c.title">
        <div class="wf-cs"><div class="wf-pc wf-hand" v-html="c.handout"></div><div class="wf-pc wf-tick" v-html="c.ticket"></div><div class="wf-pc wf-post" v-html="c.poster"></div></div>
      </figure>
    </div>
  </div>
  </div>
</div>

## What it does

moquette is a JavaScript library and command-line tool that generates SVG artwork for a sequence of items.

- **Every item gets its own design.** Each record, book, post or concert gets its own combination of colours and patterns, chosen so that neighbouring items look different from each other.
- **The design matches everywhere it appears.** The same item looks like itself as a sleeve, a record label, a card, a badge or a 16-pixel favicon.
- **The style is yours.** You supply the palette and the fonts, choose which patterns and motifs may be used, and lay out each surface.
- **Designs don't change once made.** An item's design is a small saved record. It redraws exactly the same every time, and adding new items never changes old ones. A design you like can be pinned, and any part of it overridden.
- **The output is plain SVG,** with text as outlines, so it looks the same everywhere. It runs in Node, Bun, Deno or the browser, or from the command line.

## How it works

**1. Describe your style once.** A generator is a palette, fonts, the patterns and motifs it may use, and the surfaces it draws: a sleeve, a cover, a card, and so on. This is plain data, so it can live in a JSON file.

**2. Each item gets a design.** Give the generator your items, for example by their URL slugs. For each one it picks colours and patterns and records them as a design:

<pre class="record"><code>{{ data.record }}</code></pre>

**3. Draw the design anywhere.** The same design rendered into surfaces of different shapes and sizes:

<div class="layouts-row">
  <figure v-for="a in data.one" :key="a.layout" :style="{ width: a.width + 'px' }" v-html="a.svg"></figure>
</div>
<div class="art" v-html="data.divider"></div>

The patterns come from a built-in catalogue: grids, stripes, sunrises, Truchet tiles, seigaiha waves, asanoha, Islamic star patterns, Mondrian blocks and more, all written as data and extendable with your own. See the [pattern catalogue](/reference/patterns).

</div>
