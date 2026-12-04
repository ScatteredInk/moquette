---
layout: home
---

<script setup>
import { ref, onMounted } from 'vue'
import { withBase } from 'vitepress'
import { data } from './index.data.js'
const tabs = [['records', 'Records'], ['books', 'Books'], ['socials', 'Socials'], ['concerts', 'Concerts']]
const tab = ref('records')
// the step after Collections: its key and label are set here only
const changes = { key: 'changes', label: 'Changes' }
const steps = [['series', 'Series'], ['look', 'Look'], ['layouts', 'Layouts'], ['designs', 'Designs'], ['collections', 'Collections'], [changes.key, changes.label], ['grammar', 'Grammar'], ['runs', 'Where it runs']]
const how = ref('series')
// the install command, copied on request; if the clipboard is refused the command stays selectable
const copied = ref(false)
const copy = async () => { try { await navigator.clipboard.writeText('npm install moquette'); copied.value = true; setTimeout(() => { copied.value = false }, 1600) } catch {} }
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
  <p class="tagline">One look. Endless designs. For whatever you make.</p>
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

<p class="how-lede">moquette produces unique but visually consistent SVG designs across a series of items.</p>

<div class="how showcase">
  <div class="index" role="tablist">
    <button v-for="[key, label] in steps" :key="key" role="tab" :id="'how-tab-' + key" :aria-controls="'how-panel-' + key" :aria-selected="how === key" :class="{ on: how === key }" @click="how = key">{{ label }}</button>
  </div>
  <div class="stage">
    <div v-show="how === 'series'" id="how-panel-series" role="tabpanel" aria-labelledby="how-tab-series" class="how-body">
      <p>You make things in series: record releases, books, posts, event posters. Each one needs its own design, and together they should look like one set — even the ones you haven't made yet.</p>
      <figure class="series-diagram wide-only" v-html="data.how.series"></figure>
      <figure class="series-diagram phone-only" v-html="data.how.seriesTall"></figure>
      <button class="how-next" @click="how = 'look'">Next: Look →</button>
    </div>
    <div v-show="how === 'look'" id="how-panel-look" role="tabpanel" aria-labelledby="how-tab-look" class="how-body">
      <p>A look defines the visual elements shared across a series: a palette, fonts, patterns and shapes.</p>
      <div class="look-parts">
        <div class="chips"><span v-for="c in data.how.colours" :key="c.name" :style="{ background: c.hex }" :title="c.name"></span></div>
        <figure class="specimen"><div v-html="data.how.font"></div><figcaption>font: Anton</figcaption></figure>
        <div class="swatches"><figure v-for="p in data.how.patterns" :key="p.name"><div v-html="p.svg"></div><figcaption>{{ p.name }}</figcaption></figure></div>
      </div>
      <button class="how-next" @click="how = 'layouts'">Next: Layouts →</button>
    </div>
    <div v-show="how === 'layouts'" id="how-panel-layouts" role="tabpanel" aria-labelledby="how-tab-layouts" class="how-body">
      <p>A layout defines where and how each item's patterns, colours, text and images are placed. A series can have as many layouts as it needs.</p>
      <div class="how-pair blank"><figure v-for="b in data.how.blank" :key="b.layout" v-html="b.svg"></figure></div>
      <button class="how-next" @click="how = 'designs'">Next: Designs →</button>
    </div>
    <div v-show="how === 'designs'" id="how-panel-designs" role="tabpanel" aria-labelledby="how-tab-designs" class="how-body">
      <p>Each item gets a design: its own base colour, accents, a pattern for each slot, and a seed for the details, all taken from the look. moquette can design sample items, so you can see a look and adjust it before you use it on a real series.</p>
      <figure class="annotated wide-only" v-html="data.how.annotated"></figure>
      <div class="how-pair phone-only"><figure v-for="b in data.how.drawn" :key="b.layout" v-html="b.svg"></figure></div>
      <button class="how-next" @click="how = 'collections'">Next: Collections →</button>
    </div>
    <div v-show="how === 'collections'" id="how-panel-collections" role="tabpanel" aria-labelledby="how-tab-collections" class="how-body">
      <p>A collection holds the items in your series, in order, along with their designs and any text and images. moquette picks a design for each new item so that the collection stays balanced: patterns are used evenly, and neighbouring items get different colours. Then it draws each item in each of your layouts, at the size you need.</p>
      <figure v-for="[g, only] in [[data.how.generator, 'wide-only'], [data.how.generatorTall, 'phone-only']]" :key="only" class="generator-diagram layout-swap" :class="only" tabindex="0"><div v-html="g.frame"></div><div v-for="(r, i) in g.records" :key="r.title" class="flip" :style="{ left: r.left, top: r.top, width: r.width, height: r.height, '--i': i }"><div class="flip-card"><div class="face front" v-html="r.sleeve"></div><div class="face back" v-html="r.disc"></div></div></div></figure>
      <button class="how-next" @click="how = changes.key">Next: {{ changes.label }} →</button>
    </div>
    <div v-show="how === changes.key" :id="'how-panel-' + changes.key" role="tabpanel" :aria-labelledby="'how-tab-' + changes.key" class="how-body">
      <p>A series changes over time: items are added, reordered and corrected, and the look evolves. moquette keeps what you've made and makes each change deliberate. It never changes an item's design on its own: adding, removing or reordering items leaves every design as it is. You can change the look at any time and see which items it affects first.</p>
      <figure class="changes-diagram wide-only" v-html="data.how.changes"></figure>
      <figure class="changes-diagram phone-only" v-html="data.how.changesTall"></figure>
      <button class="how-next" @click="how = 'grammar'">Next: Grammar →</button>
    </div>
    <div v-show="how === 'grammar'" id="how-panel-grammar" role="tabpanel" aria-labelledby="how-tab-grammar" class="how-body">
      <p>Looks are built from a small grammar of plain data: shapes; patterns made of lattices, symmetries, rings, rays and recursion; and layouts. There is a library of built-in patterns and you can write your own, so the possibilities are almost endless.</p>
      <ol class="grammar-steps"><li v-for="g in data.grammar" :key="g.action" tabindex="0"><span class="g-action">{{ g.action }}</span><figure><div v-html="g.svg"></div><pre class="g-code"><code>{{ g.code }}</code></pre></figure></li></ol>
      <button class="how-next" @click="how = 'runs'">Next: Where it runs →</button>
    </div>
    <div v-show="how === 'runs'" id="how-panel-runs" role="tabpanel" aria-labelledby="how-tab-runs" class="how-body">
      <p>moquette is a JavaScript library and a command-line tool. It runs in Node, Bun, Deno and the browser.</p>
      <ul class="runtimes"><li v-for="r in data.runtimes" :key="r.name"><span v-html="r.svg"></span>{{ r.name }}</li></ul>
    </div>
  </div>
</div>


<div class="ending">
<section class="cta">
  <h2>Get started</h2>
  <div class="cta-row">
    <div class="cta-body">
      <p class="install"><code>npm install moquette</code> <button @click="copy" :aria-label="copied ? 'Copied' : 'Copy the install command'" :title="copied ? 'Copied' : 'Copy'"><svg v-if="!copied" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M11 3V2H2v9h1" fill="none" stroke="currentColor" stroke-width="1.4"/></svg><svg v-else viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></p>
      <p class="docs"><a class="cta-docs" :href="withBase('/guide/getting-started')">Read the documentation <span class="arrow" aria-hidden="true">→</span></a></p>
    </div>
    <dl class="definition">
      <dt><span class="headword">mar·ket·ing</span> <span class="pron">/ˈmɑːkɪtɪŋ/</span> <span class="pos">verb</span></dt>
      <dd>To spend one's time arguing with Photoshop.</dd>
      <dt><span class="headword">mo·quet·ting</span> <span class="pron">/mɒˈkɛtɪŋ/</span> <span class="pos">verb</span></dt>
      <dd>To make marketing a breeze by using moquette.</dd>
    </dl>
  </div>
</section>
<div class="enjoy" v-html="data.enjoy"></div>
<footer class="colophon">
  <p class="colophon-copy">© 2026 Jack Lord</p>
  <ul class="colophon-links">
    <li>Released under the <a href="https://github.com/ScatteredInk/moquette/blob/main/LICENSE">MIT licence</a></li>
    <li><a href="https://github.com/ScatteredInk/moquette">GitHub</a></li>
    <li><a href="https://github.com/ScatteredInk/moquette/blob/main/CHANGELOG.md">Changelog</a></li>
  </ul>
</footer>
</div>

</div>
