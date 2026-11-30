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

## How it works

<p class="how-lede">moquette produces unique but visually consistent SVG designs across a series of items. Here is how one record from the series above is made.</p>

<div class="how">
  <section class="how-step">
    <h3>Look</h3>
    <div class="how-body">
      <p>A look defines the visual elements shared across a series, as JSON: a palette, fonts, patterns, and the shapes that patterns and cutouts may use.</p>
      <div class="look-parts">
        <div class="chips"><span v-for="c in data.how.colours" :key="c.name" :style="{ background: c.hex }" :title="c.name"></span></div>
        <figure class="specimen"><div v-html="data.how.font"></div><figcaption>Font: Anton</figcaption></figure>
        <div class="swatches"><figure v-for="p in data.how.patterns" :key="p.name"><div v-html="p.svg"></div><figcaption>{{ p.name }}</figcaption></figure></div>
      </div>
    </div>
  </section>
  <section class="how-step">
    <h3>Layouts</h3>
    <div class="how-body">
      <p>A layout defines where and how each item's patterns, colours, text and photos are placed. A series can have as many layouts as it needs.</p>
      <div class="how-pair blank"><figure v-for="b in data.how.blank" :key="b.layout" v-html="b.svg"></figure></div>
    </div>
  </section>
  <section class="how-step">
    <h3>Generator</h3>
    <div class="how-body">
      <p>A generator is a look and its layouts together. Give it the list of items in a series, by title, slug or ID, and it composes a design for each one, so that neighbouring items differ. Items added later get designs of their own, and the earlier ones don't change.</p>
      <pre class="record"><code>const generator = createGenerator(look)
const designs = generator.compose([
  'Second Shift',
  'Telephone Exchange',
  'For Auntie Lorna',
  'Low Tide at Margate',
])</code></pre>
      <ol class="how-items"><li v-for="r in data.records" :key="r.title" :class="{ on: r.title === data.how.title }"><span>{{ r.title }}</span><div v-html="r.sleeve"></div></li></ol>
    </div>
  </section>
  <section class="how-step">
    <h3>Designs</h3>
    <div class="how-body">
      <p>A design records the choices made for one item: its colours from the palette and a pattern for each slot. It draws the same way every time, in every layout. If you want a particular choice, such as this pattern for this release, you can set it yourself and the generator makes the rest.</p>
      <pre class="record"><code>{{ data.how.design }}</code></pre>
      <div class="how-pair"><figure v-for="b in data.how.drawn" :key="b.layout" v-html="b.svg"></figure></div>
    </div>
  </section>
  <section class="how-step">
    <h3>Library</h3>
    <div class="how-body">
      <p>Patterns, motifs, windows and layouts are all written in one grammar of plain data, so a look can add its own: this series uses only patterns written for it. The built-in <a href="/moquette/reference/patterns">pattern catalogue</a> is a starting point, with grids, stripes, Truchet tiles, seigaiha waves, Islamic star patterns and more.</p>
      <p>The output is plain SVG, with text drawn as outlines, so it looks the same everywhere. moquette runs in Node, Bun, Deno or the browser, or from the command line.</p>
    </div>
  </section>
</div>

</div>
