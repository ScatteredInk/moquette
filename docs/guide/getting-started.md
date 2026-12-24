<script setup>
import { data } from './getting-started.data.js'
</script>

# Getting started

These pages are also published as markdown, for agents: each page's copy is at its path ending in `.md`, and [llms.txt](/llms.txt) lists them.

## Install

```sh
npm install moquette
```

The library runs in Node 20+, Bun, Deno and browsers; the CLI needs Node 20+.

## Create a generator

`createGenerator` takes a look: a palette; the patterns, motifs and window shapes to use; the layouts; and the size of each layout. Layouts are built from layout nodes. Each `fill(slot)` names a pattern slot, and every design assigns a pattern to each slot. [Looks](/reference/looks) lists everything a look can contain.

<div v-html="data.create"></div>

`createGenerator` throws if the look has an unknown key, if a pattern or layout names an unknown pattern, shape, colour slot, font or `ref` target, or if the layouts have pattern slots and the generator has no patterns to choose; the error gives the path in the look. It also refuses a look whose `moquette` names another version: see [The look's version](/guide/designs#the-look-s-version).

## Compose a collection

A collection is a list of items in the series' order. Each item is named by an `id`, such as a post's slug, and can hold its `text`, `content` (images), `params`, `sizes`, `data` (the application's own, which moquette keeps and doesn't read) and `design`; see [Items](/guide/concepts#items).

<div v-html="data.compose"></div>

`compose` returns a new collection in which every item has a design, and `added`, the ids of the items it gave designs to. Each design is composed after the designs of the items before it. The collection given is unchanged.

## Draw

<div v-html="data.draw"></div>

The two items drawn as posters, `first-post` on the left:

<div class="gs-posters"><figure v-for="(p, i) in data.posters" :key="i" v-html="p"></figure></div>

`draw(item, layout)` draws an item with its design, at the look's `sizes[layout]`, and returns `{ svg, anchors, problems }`: the SVG, the boxes of the regions the layout names with `anchor`, and the fields a drawing with placeholders missed. An item without a design is refused, and so is an item missing a field the layout requires. [Drawing](/guide/drawing) describes sizes, text, images, params and anchors.

## Save the collection

Save the collection between runs, so that each item keeps its design. On the next run, `compose` keeps every saved design and gives designs only to new items:

<div v-html="data.save"></div>

`formatCollection` writes one item per line, so a new design is a one-line change in the file:

<div v-html="data.file"></div>

Alternatively, build the collection at each run from the items' own records, with each record holding its design, for example in a post's frontmatter. The first post's design, whose `colours` are those of the look's [colour roles](/guide/colour#roles), here the default ones:

<div v-html="data.saved"></div>

[Collections and changes](/guide/collections) describes both ways of storing a collection, items without designs, choosing a design and changing the look.
