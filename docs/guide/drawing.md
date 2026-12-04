<script setup>
import { data } from './drawing.data.js'
</script>

# Drawing

`gen.draw(item, layout, options)` draws one item into a named layout and returns `{ svg, anchors }`: the SVG as a string, and the boxes of the regions the layout names with `anchor`.

- `item` is an item of a collection, `{ id, text, content, params, sizes, data, design }`. Its design, `text`, `content` and `params` are drawn, and its `sizes` gives the size (see [Size](#size)); its `id` and `data` don't change the drawing.
- An item without a design is refused, naming the item: `draw` doesn't compose. To draw a design that isn't stored, such as one of `options`' designs, give it to the item for that call: `draw({ ...item, design }, layout)`.
- The item's shape is checked as `compose` checks it, and the values of its `text`, `content`, `params` and `sizes` as `checkCollection` checks them. The design is checked with `check`. A pattern slot or window slot the design lacks is filled from the design's `seed`.
- The same item, layout, size and options give the same SVG.

The examples on this page use the [records example](/examples/records)'s look and collection, with one layout added, a web banner:

<div v-html="data.setup"></div>

## Values of one drawing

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

`text`, `content` and `params` are plain objects: only their own properties are read.

## Anchors

A layout node with `anchor: 'name'` reports its region's box, `{ x, y, w, h }`, in `anchors`, in pixels of the drawing; `anchor(name)` is a node that draws nothing and only reports its box. For a cutout, the box is the outline's bounding square. A node that isn't drawn, because its `when` is false, reports no box. [Layouts](/guide/layouts#anchors) shows how layouts name them.

### Placing HTML over a drawing

A page can place its own HTML in a box: a title set in the page's fonts, a link, a caption. Given as percentages of the drawing's size, the box scales with the drawing.

<div v-html="data.html"></div>

<div v-html="data.figure"></div>

### Reading a box that depends on the design

A box can depend on the design: here the cut between the pattern and the title is a `range`, decided by each design's `seed`, and a layout alternative or a design's window shape can move a box too. To read the boxes without keeping the drawings, for example to set each title's size before the page is built, draw the layout once and keep only `anchors`. The same item, layout and size draw the same, so the box is the box of the drawing made later.

<div v-html="data.measure"></div>

<div v-html="data.boxes"></div>
