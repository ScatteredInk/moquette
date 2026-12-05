<script setup>
import { data } from './drawing.data.js'
</script>

# Drawing

`gen.draw(item, layout, options)` draws one item into a named layout and returns `{ svg, anchors, problems }`: the SVG as a string, the boxes of the regions the layout names with `anchor`, and, with `placeholders`, the fields the drawing missed (see [Missing fields](#missing-fields)).

- `item` is an item of a collection, `{ id, text, content, params, sizes, data, design }`. Its design, `text`, `content` and `params` are drawn, and its `sizes` gives the size (see [Size](#size)); its `id` and `data` don't change the drawing.
- An item without a design is refused, naming the item: `draw` doesn't compose. To draw a design that isn't stored, such as one that `gen.options` returns, give it to the item for that call: `draw({ ...item, design }, layout)`.
- `draw` checks the item as `checkCollection` does, and its design with [`check`](/guide/concepts#checking-a-design).
- An item missing a field the drawing requires is refused, naming the item, the layout and every field; see [Missing fields](#missing-fields).
- The same item, layout, size and options give the same SVG.

The examples on this page use the [records example](/examples/records)'s look and collection, with one layout added, a web banner:

<div v-html="data.setup"></div>

## Changing one drawing

The item holds facts about the item. A value that belongs to one drawing, such as a smaller size for a list or a title shortened to fit, is given in `options`. It applies to that drawing only and isn't stored; the item is unchanged after the call.

`text`, `content` and `params` in `options` are laid over the item's, field by field: a field given in `options` replaces the item's, a field given as `null` is left out of that drawing, and the item's other fields are kept. A param left out takes its `otherwise`; a required field left out is missing.

<div v-html="data.values"></div>

<div class="art-grid">
  <figure><div v-html="data.drawn[0]"></div><figcaption>the item's text</figcaption></figure>
  <figure><div v-html="data.drawn[1]"></div><figcaption>text: { title: 'Lorna (Live)' }</figcaption></figure>
  <figure><div v-html="data.drawn[2]"></div><figcaption>text: { artist: null }, placeholders: true</figcaption></figure>
</div>

## Size

The size of a drawing is taken from, in order:

1. `options.size`;
2. the item's `sizes[layout]`;
3. the look's `sizes[layout]`.

With none of them, `draw` throws, naming the item and the layout. A size is `[width, height]` in pixels, both numbers above 0.

<div v-html="data.sizes"></div>

## Options

| option | type | effect |
|---|---|---|
| `size` | `[width, height]` | the drawing's size, in place of the item's and the look's `sizes[layout]`; numbers above 0 |
| `text` | `{ field: string \| null }` | text for the layout's `text` nodes, laid over the item's `text` |
| `content` | `{ name: url \| null }` | images, each shown in the cutouts whose `content` names it; laid over the item's `content` |
| `params` | object | values for `param()` in the layout and its patterns, laid over the item's `params`. A number must be a number, not text such as `"0.5"` |
| `id` | string | prefix for element ids: letters, digits, `_`, `.` and `-`, starting with a letter or `_`. The default is built from the layout's name, the size in whole pixels, and a hash of the layout's name, the design, `text`, `content`, `params`, `minCell` and the exact size. The hash does not cover the generator: give an `id` to place two copies of the same drawing, or drawings from two generators, on one page |
| `minCell` | number | default 1. `subdivide` and a `ref` to a pattern that refers to itself stop at a cell smaller than twice `minCell` px; larger values give smaller files |
| `inner` | boolean | default `false`. Return the drawing without its `<svg>` wrapper |
| `preserveAspectRatio` | string | set on the `<svg>` element; must be a valid SVG value such as `xMidYMid slice` or `none` |
| `placeholders` | boolean | default `false`. Draw an item that misses required fields instead of refusing it; see [Missing fields](#missing-fields) |

Any other key in `options` is refused, naming it.

`text`, `content` and `params` are plain objects: only their own properties are read.

## Missing fields

Each layout states what it reads from an item, and which fields are required ([What a layout reads](/guide/layouts#what-a-layout-reads)). A field is given when the item or `options` give it; text given as `""` is missing.

<div v-html="data.missing"></div>

- Without `placeholders`, `draw` throws for the missing required fields of the drawing, with one error naming the item, the layout (and the alternative drawn) and every field. `error.problems` lists them as `{ item, layout, alternative, kind, field, problem: 'missing' }`, `kind` being `'text'`, `'content'` or `'params'`; `alternative` is given for a layout with alternatives. A missing optional field draws as it would without the field, and isn't listed.
- With `placeholders: true`, `draw` draws the item: missing text as the field's name, in the node's style; a missing required image as the cutout's outline, in `ink`. It returns the missing fields in `problems`. A missing required param still throws: a param has no neutral value.
- Without `placeholders`, `problems` is `[]`.

`gen.problems(item)` lists an item's problems against the whole look, without drawing:

- `missing`: the required fields each layout needs that the item doesn't give, layout by layout. An item with a design needs what its design reaches; a draft, everything each layout reads.
- `unread`: each field of the item's `text`, `content` or `params` that no layout reads, as `{ item, kind, field, problem: 'unread' }`. Such a field isn't an error: a later layout may read it. It is listed so a misspelt field is found. `data` is never read.

`problems` sees the item alone: a required field that is always given in `draw`'s options is listed as missing. It throws if the item's design doesn't fit the generator.

## Anchors

`draw` returns the box `{ x, y, w, h }` of each region a layout names with `anchor`, in pixels of the drawing; a node that isn't drawn, because its `when` is false, reports no box. [Layouts](/guide/layouts#anchors) shows how to name them.

### Placing HTML over a drawing

A page can place its own HTML in a box: a title set in the page's fonts, a link, a caption. Given as percentages of the drawing's size, the box scales with the drawing.

<div v-html="data.html"></div>

<div v-html="data.figure"></div>

### Reading a box that depends on the design

A box can move from one design to the next. Here the cut between the pattern and the title is a `range`, so each design's `seed` sets it; a layout alternative or a window shape can move a box too. To read every item's box before the page is built, for example to size each title, draw each item and keep only `anchors`. A later drawing with the same item, layout and size is identical, so its box is the same.

<div v-html="data.measure"></div>

<div v-html="data.boxes"></div>

## PNG

`toPng(svg, options)` returns `Promise<Uint8Array>`: the PNG file of an SVG string.

```js
import { toPng } from 'moquette';

const { svg } = gen.draw(item, 'sleeve', { size: [600, 600] });
const bytes = await toPng(svg, { width: 1200 });   // 1200 × 1200
```

| option | type | default | |
|---|---|---|---|
| `width` | whole number above 0 | the SVG's `width` | PNG width in pixels; the height keeps the SVG's aspect ratio |
| `wasm` | URL, `Response` or bytes | read from disk in Node, Bun and Deno | resvg's WebAssembly file, `@resvg/resvg-wasm/index_bg.wasm`; required in a browser; used on the first call only |
| `images` | `(href) => Promise<Uint8Array>` | see [Images](#images) | the bytes of an `<image>`'s `href` |

An unknown option is refused.

The rasteriser is [resvg](https://github.com/linebender/resvg) (`@resvg/resvg-wasm`), loaded on the first call. The same SVG and options give the same bytes in Node, Bun, Deno and browsers. System fonts are not loaded. The background is transparent.

### Images

An `<image>` is drawn with its image: PNG, JPEG or GIF. Its `href` is read:

- `data:` URL: decoded.
- otherwise, with `images` if given;
- otherwise, `http(s)` URLs with `fetch`, and file paths and `file:` URLs from disk. In a browser, every `href` is read with `fetch`, relative to the page.

An image that can't be read or decoded rejects the call; the error names the `href`.

### In a browser

`wasm` is required. With Vite:

```js
import wasm from '@resvg/resvg-wasm/index_bg.wasm?url';

const bytes = await toPng(svg, { width: 1200, wasm });
```
