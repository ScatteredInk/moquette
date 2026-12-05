<script setup>
import { data } from './drawing.data.js'
</script>

# Drawing

`gen.draw(item, layout, options)` draws one item into a named layout and returns `{ svg, anchors }`: the SVG as a string, and the boxes of the regions the layout names with `anchor`.

- `item` is an item of a collection, `{ id, text, content, params, sizes, data, design }`. Its design, `text`, `content` and `params` are drawn, and its `sizes` gives the size (see [Size](#size)); its `id` and `data` don't change the drawing.
- An item without a design is refused, naming the item: `draw` doesn't compose. To draw a design that isn't stored, such as one that `gen.options` returns, give it to the item for that call: `draw({ ...item, design }, layout)`.
- `draw` checks the item as `checkCollection` does, and its design with [`check`](/guide/concepts#checking-a-design).
- The same item, layout, size and options give the same SVG.

The examples on this page use the [records example](/examples/records)'s look and collection, with one layout added, a web banner:

<div v-html="data.setup"></div>

## Changing one drawing

The item holds facts about the item. A value that belongs to one drawing, such as a smaller size for a list or a title shortened to fit, is given in `options`. It applies to that drawing only and isn't stored; the item is unchanged after the call.

`text`, `content` and `params` in `options` are laid over the item's, field by field: a field given in `options` replaces the item's, a field given as `null` is left out of that drawing, and the item's other fields are kept.

<div v-html="data.values"></div>

<div class="art-grid">
  <figure><div v-html="data.drawn[0]"></div><figcaption>the item's text</figcaption></figure>
  <figure><div v-html="data.drawn[1]"></div><figcaption>text: { title: 'Lorna (Live)' }</figcaption></figure>
  <figure><div v-html="data.drawn[2]"></div><figcaption>text: { artist: null }</figcaption></figure>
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
| `content` | `{ slot: url \| null }` | an image shown in the cutout filled by that pattern slot, instead of its pattern; laid over the item's `content` |
| `params` | object | values for `param()` in the layout and its patterns, laid over the item's `params`. A number must be a number, not text such as `"0.5"` |
| `id` | string | prefix for element ids: letters, digits, `_`, `.` and `-`, starting with a letter or `_`. The default is built from the layout's name, the size in whole pixels, and a hash of the layout's name, the design, `text`, `content`, `params`, `minCell` and the exact size. The hash does not cover the generator: give an `id` to place two copies of the same drawing, or drawings from two generators, on one page |
| `minCell` | number | default 1. `subdivide` and a `ref` to a pattern that refers to itself stop at a cell smaller than twice `minCell` px; larger values give smaller files |
| `inner` | boolean | default `false`. Return the drawing without its `<svg>` wrapper |
| `preserveAspectRatio` | string | set on the `<svg>` element; must be a valid SVG value such as `xMidYMid slice` or `none` |

Any other key in `options` is refused, naming it.

`text`, `content` and `params` are plain objects: only their own properties are read.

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

`toPng(svg, options)` draws an SVG string to a PNG and returns `Promise<Uint8Array>`, the PNG file's bytes. It takes any SVG, not only `draw`'s.

```js
import { toPng } from 'moquette';

const { svg } = gen.draw(item, 'sleeve', { size: [600, 600] });
const bytes = await toPng(svg, { width: 1200 });   // a 1200 × 1200 PNG
```

- The rasteriser is [resvg](https://github.com/linebender/resvg), compiled to WebAssembly (`@resvg/resvg-wasm`, a dependency of moquette). The same SVG and options give the same bytes in Node, Bun, Deno and a browser.
- The rasteriser is loaded on the first `toPng` call and shared by later calls. Importing `moquette` loads none of it.
- System fonts are not loaded and the background is transparent, so the PNG depends only on the SVG. `draw` sets text as outlines, so its drawings need no fonts.

| option | type | effect |
|---|---|---|
| `width` | number | the PNG's width in pixels, a whole number above 0. The height keeps the SVG's proportions. Default: the SVG's own `width`, 1 unit = 1 px |
| `wasm` | URL, `Response` or bytes | the rasteriser's WebAssembly file, `@resvg/resvg-wasm/index_bg.wasm`. Needed in a browser; Node, Bun and Deno find it themselves. Ignored once the rasteriser is loaded |
| `images` | `async (href) => Uint8Array` | the bytes of the image at an `<image>`'s `href`, for every `href` but a `data:` URL |

An unknown option is refused, naming it.

### Images

Each `<image>` in the SVG, such as the image in a [cutout](/guide/layouts#cutout-content), is read before drawing, and drawn with it. resvg reads PNG, JPEG and GIF.

- A `data:` URL is read directly.
- Any other `href` goes to `images`. Without `images`, `http(s)` URLs are read with `fetch`, and file paths and `file:` URLs from disk; in a browser, every `href` is read with `fetch`, and a relative URL against the page.
- If an image can't be read, or isn't one resvg reads, `toPng` rejects, naming the `href`. It never leaves a gap where the image would be.

```js
const bytes = await toPng(svg, { images: async (href) => store.bytes(href) });
```

### In a browser

A browser has no filesystem, so the WebAssembly file is passed as `wasm`: its URL, a `Response` or its bytes. Without it, `toPng` rejects and says what to pass. With Vite:

```js
import wasm from '@resvg/resvg-wasm/index_bg.wasm?url';
import { toPng } from 'moquette';

const bytes = await toPng(svg, { width: 1200, wasm });
const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
```
