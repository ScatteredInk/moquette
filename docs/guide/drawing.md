<script setup>
import { data } from './drawing.data.js'
</script>

# Drawing

`gen.draw(item, layout, options)` draws one item into a named layout and returns `{ svg, anchors, problems }`: the SVG as a string, the boxes of the regions the layout names with `anchor`, and, with `placeholders`, the fields the drawing missed (see [Missing fields](#missing-fields)).

- `item` is an item of a collection, `{ id, text, content, params, sizes, data, design }`. Its design, `text`, `content` and `params` are drawn, and its `sizes` gives the size (see [Size](#size)); its `id` and `data` don't change the drawing.
- An item without a design is refused, naming the item: `draw` doesn't compose. So is a design that holds only layout choices ([A design without colours](/guide/concepts#a-design-without-colours)). A layout with a [fixed design](/guide/layouts#fixed-designs) is drawn with it for any item, a draft included, and reads nothing of the item but its size.
- In a look without a palette, `draw` throws "the look has no palette"; [geometry](#geometry) gives what the layout places. To draw a design that isn't stored, such as one that `gen.options` returns, give it to the item for that call: `draw({ ...item, design }, layout)`.
- `draw` checks the item as `checkCollection` does, and its design with [`check`](/guide/concepts#checking-a-design).
- An item missing a field the drawing requires is refused, naming the item, the layout and every field; see [Missing fields](#missing-fields).
- The same item, layout, size and options give the same SVG.

The examples on this page use the [records example](/examples/records)'s look and collection, with one layout added, a web banner:

<div v-html="data.setup"></div>

## Changing one drawing

The item holds facts about the item. A value that belongs to one drawing, such as a smaller size for a list or a title shortened to fit, is given in `options`. It applies to that drawing only and isn't stored; the item is unchanged after the call.

`text`, `content` and `params` in `options` are laid over the item's, field by field: a field given in `options` replaces the item's, a field given as `null` is left out of that drawing, and the item's other fields are kept. A param left out takes its `otherwise`; a required field left out is missing. A cutout whose image is left out shows its child, and needs what the child reads.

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
| `content` | `{ name: path \| url \| { src, show, darkness } \| null }` | images, each shown in the cutouts whose `content` names it; laid over the item's `content`, each value replacing the item's whole, `show` and `darkness` included. A path is a path beside the collection ([Image paths](#image-paths)); `show` names the part to show ([The part of an image](#the-part-of-an-image)), and `darkness` holds what the patterns that read the image as a relief need ([An image's darkness](#an-image-s-darkness)) |
| `images` | `(path) => Uint8Array \| string \| { href, size }` | reads a path beside the collection: its bytes, PNG, JPEG or GIF, a URL to write in its place, or a URL with the image's size; see [Image paths](#image-paths) |
| `params` | object | values for `param()` and `lookup()` in the layout and its patterns, laid over the item's `params`. A number must be a number, not text such as `"0.5"` |
| `id` | string | prefix for element ids: letters, digits, `_`, `.` and `-`, starting with a letter or `_`. The default is built from the layout's name, the size in whole pixels, and a hash of the layout's name, the design, `text`, `content`, `params`, `minCell`, the exact size and, in a look with [variants](/guide/variants), the item's variant; for a layout with a [fixed design](/guide/layouts#fixed-designs), of the layout's name, the fixed design, `minCell` and the exact size, so every item's drawing at one size has the same ids. The hash does not cover the generator: give an `id` to place two copies of the same drawing, or drawings from two generators, on one page. Two drawings of a fixed layout at one size are identical, so they may share their ids on one page; give an `id` to a page that hides or removes one of them |
| `minCell` | number | default 1. `subdivide` and a `ref` to a pattern that refers to itself stop at a cell smaller than twice `minCell` px; larger values give smaller files |
| `inner` | boolean | default `false`. Return the drawing without its `<svg>` wrapper |
| `preserveAspectRatio` | string | set on the `<svg>` element; must be a valid SVG value such as `xMidYMid slice` or `none` |
| `placeholders` | boolean | default `false`. Draw an item that misses required fields instead of refusing it; see [Missing fields](#missing-fields) |
| `paintText` | boolean | default `true`. `false` leaves the text nodes' glyphs and their `<defs>` out of the drawing, so a page can set the text itself on the lines [geometry](#geometry) gives ([Setting the text in the page](#setting-the-text-in-the-page)). Each glyph still takes its id, so the rest of the SVG, ids included, is the same. Sizes, anchors and `problems` don't change |

Any other key in `options` is refused, naming it.

`text`, `content` and `params` are plain objects: only their own properties are read.

## Image paths

A series kept as files is a folder: the collection, with its images beside it. A value in `content` is either a path to one of those files or a URL:

- A value with a scheme (letters, digits, `+`, `-` or `.` before a `:` that comes before any `/`, as in `https:`, `data:`, `file:` or `C:\`), or starting with `/`, is a URL. It is written into the SVG as given.
- Any other value is a path beside the collection: `photos/botany-bay-1965.jpg` is the file `photos/botany-bay-1965.jpg` in the collection's folder. A leading `./` is left off: `./images/a.png` is `images/a.png`. A path is used as written, not URL-decoded, and its case counts.
- `""` is no image.

A path with a `..` segment or a `\` is refused, naming the item and the image: in an item, by `checkCollection`, `parseCollection`, `draw`, `geometry` and `problems`; in `options.content`, by `draw`. A path can't leave the collection's folder.

`draw` reads a path with `options.images`, called once a drawing for each path the drawing shows. In the records example, the `picture` layout shows an item's `photo` across the face of a picture disc, and Low Tide at Margate gives one beside the collection:

```js
import { join } from 'node:path';

const folder = 'examples';
const tide = collection.find((one) => one.id === 'low-tide-at-margate');
// tide.content: { photo: 'photos/botany-bay-1965.jpg' }
gen.draw(tide, 'picture', { images: (path) => readFileSync(join(folder, path)) });
// <image href="data:image/jpeg;base64,/9j/4AAQSkZJRg…" x="-42" y="-42" width="684" height="684" preserveAspectRatio="xMidYMid slice" …/>
gen.draw(tide, 'picture');
// Error: item "low-tide-at-margate": image "photo" is a path beside the collection, photos/botany-bay-1965.jpg; give draw's images to read it
```

- Bytes (a `Uint8Array`) are written as a `data:` URL, its type read from the first bytes. Only PNG, JPEG and GIF are taken, the types `toPng` reads; other bytes throw, naming the item, the image and the path. The drawing holds its images, so it shows them wherever it is opened, and `toPng` needs no `images` for it.
- A string is written as the `href`, such as an object URL for bytes a page holds: `blob:http://localhost:5317/9f1c…`.
- `{ href, size }` is written as a string is, its `href`; `size` is the image's `[width, height]` in pixels, numbers above 0, used to place [a part](#the-part-of-an-image) or [a whole image](/guide/cutouts#the-whole-image): `images: (path) => ({ href: urls.get(path), size: [1600, 1200] })`.
- Without `images`, `draw` throws for a path, naming the item, the image and the path. A path is never written into SVG.
- If `images` throws or returns nothing, `draw` throws, naming the item, the image and the path. `placeholders` doesn't change this.

`images` is called synchronously, as `draw` is. `geometry`, `reads` and `problems` read no file. `changes` and `changesSince` write each path as itself and read no file: they compare looks, not images.

## The part of an image

An image in `content` may name the part of it to show, `{ src, show }`. Every cutout that shows the image shows that part as large as fits in its outline, and fills the rest with the image around it, so a circle, a square and a tall window all show the same part.

```js
const arch = {
  ...tide,
  content: { photo: { src: 'photos/botany-bay-1965.jpg', show: [0.2, 0.25, 0.4, 0.45] } },
};
gen.draw(arch, 'picture', { images: (path) => readFileSync(join(folder, path)) });
// photos/botany-bay-1965.jpg is 1000 × 909; the part 20–60% across and 25–70% down, the arch, fills the face
// <image href="data:image/jpeg;base64,…" x="-257.39" y="-301.67" width="1393.47" height="1266.67" preserveAspectRatio="none" …/>
```

- `src` is the image, as a string in `content` is. `{ src }`, or `show: null`, is the string `src`: it draws the same SVG, ids included.
- `show` is `[x, y, width, height]`, fractions of the image's width and height from its top-left: `x` and `y` at least 0, `width` and `height` above 0, `x + width` and `y + height` at most 1. `[0, 0, 1, 1]` is the whole image.
- With a `show`, `src` is a path beside the collection or a `data:` URL: `draw` reads the image's width and height from its bytes.
- The only other key is [`darkness`](#an-image-s-darkness).

`checkCollection`, `parseCollection` and `draw` (for `options.content` too) refuse a malformed value, and a `show` whose `src` is `""` or isn't a path or a `data:` URL, naming the item and the image. `formatCollection` writes the value as given.

In a cutout with [`fit: 'contain'`](/guide/cutouts#the-whole-image), only the part shows, whole inside the outline. In any other, the part is placed in the cutout's frame, the bounding box of its outline (`[15, 15, 570, 570]` for the picture disc's face):

- The image is scaled to the largest size at which the part fits in the frame, but never below the size at which it covers the frame with a bleed of 1 on each side (`[14, 14, 572, 572]` for the face), so no edge of the image meets the outline.
- The part's centre goes to the frame's centre, moved only as far as the image needs to keep covering the frame.
- The outline clips the image. A part the size of the whole image gives the image covering the frame.

Without a `show`, and without `fit: 'contain'` on the cutout, an image covers 1.2 × the cutout's size around its centre, with `preserveAspectRatio="xMidYMid slice"`, and its header isn't read. A `show` changes the default ids.

`geometry` takes `{ src, show }` in `options.content`, and places what it places without one. `changes` and `changesSince` give both generators each image without its `show`: they don't compare how a part is placed. A generator from a version without [perturbations](/guide/perturbations) is given the `src` string.

## An image's darkness

A pattern can follow an image of the item, as [`engrave`](/guide/perturbations#images) does to print it in flat colours. It reads the image's `darkness`, numbers measured once, when the image is put on the item, and kept with it:

```js
import { readFileSync } from 'node:fs';
import { toDarkness } from 'moquette';

const darkness = await toDarkness(readFileSync('photos/botany-bay-1965.jpg'));
// { size: [1000, 909], columns: 70, cells: 'kjjkkl…' }
const tide = { id: 'low-tide', content: { photo: { src: 'photos/botany-bay-1965.jpg', darkness } } };
```

`toDarkness(image, options)` takes the bytes of a PNG, JPEG or GIF and returns a promise. `draw` waits for nothing and reads no image for it, so a drawing is the same in every engine. For a series in a file, [`moquette darkness`](/guide/cli#darkness) measures the images and writes the numbers in.

| option | type | does |
|---|---|---|
| `across` | number | how many cells lie along the image's shorter side, a whole number from 8 to 128 (default 64); fewer in an image so long that it would have more than 32,768 cells |
| `wasm` | as [`toPng`](#png)'s | resvg's WebAssembly file, required in a browser; one file serves both calls |

- `size` is the image's width and height in pixels. Only their proportions are used, so a smaller copy of the image needs no new numbers.
- `columns` is how many cells lie across the width, and `cells` has a character for each cell, row by row from the top left: `0`–`9`, `A`–`Z`, `a`–`z`, `-` and `_` stand for 0, white, to 63, black. What is transparent counts as white. An image has about 4,000 to 7,000 of them, and a long one more.
- They cover the whole image, whatever `show` says, so `show` can change without measuring again. `src` may be any URL.
- `draw` can't tell numbers of another image from the right ones. Measure again when the image changes; `moquette darkness --check` finds those that are out of date.
- `checkCollection`, `parseCollection` and `draw` refuse malformed numbers, naming the item and the image. `darkness: null` counts as absent.
- Only a drawing that reads them is changed by them: a cutout that shows the image draws the same SVG, ids included.
- [`gen.reads`](#missing-fields) marks an image a pattern reads so with `darkness: true`.

`toDarkness` refuses bytes that aren't a PNG, JPEG or GIF, an image whose size it can't read or that has more than 74 million pixels, a JPEG whose EXIF orientation isn't 1, and an image resvg draws nothing from: one it can't decode, such as a JPEG in CMYK, or one that is wholly transparent.

## The size of an image

An image with a `show`, and every image in a cutout with `fit: 'contain'`, is placed by its width and height. `draw` reads them from the header of a PNG, JPEG or GIF: the bytes `images` returns, or a `data:` URL's. `images` may give the size instead, as `{ href, size }`. It throws, naming the item, the image and the path, with `placeholders` too:

- for a string from `images`, which gives no size;
- for any other URL in `content`, such as `https:`, in a cutout with `fit: 'contain'` (with a `show`, it is refused wherever it is);
- for a header whose size it can't read, or a `data:` URL that isn't PNG, JPEG or GIF;
- for a JPEG whose EXIF orientation isn't 1. A browser turns such an image and `toPng` doesn't, so each would show it differently; store the image upright.

`changes` and `changesSince` read no file, and place every image in a cutout with `fit: 'contain'` as if it were square, for both generators.

## Missing fields

Each layout states what it reads from an item, and which fields are required ([What a layout reads](/guide/layouts#what-a-layout-reads)). A field is given when the item or `options` give it; text given as `""` is missing.

<div v-html="data.missing"></div>

- Without `placeholders`, `draw` throws for the missing required fields of the drawing, with one error naming the item, the layout (and the alternative drawn) and every field. `error.problems` lists them as `{ item, layout, alternative, kind, field, problem: 'missing' }`, `kind` being `'text'`, `'content'` or `'params'`; `alternative` is given for a layout with alternatives. A missing optional field draws as it would without the field, and isn't listed.
- A param whose value matches no key of a [lookup](/guide/layouts#choosing-by-an-item-s-params) the drawing reaches, when the lookup has no `otherwise`, is unmatched. `draw` throws for it in the same error as the missing fields, listing it in `error.problems` as `{ item, layout, alternative, kind: 'params', field, value, problem: 'unmatched' }`.
- With `placeholders: true`, `draw` draws the item: missing text as the field's name, in the node's style; a missing required image as the cutout's outline, in `ink`. It returns the missing fields in `problems`. A missing required param or an unmatched param still throws: a param has no neutral value.
- An image a pattern reads as a relief, and that has no [`darkness`](#an-image-s-darkness), is listed with `problem: 'darkness'`, and `draw` throws for it, saying how to make it. With `placeholders`, the pattern is drawn without following the image.
- Without `placeholders`, `problems` is `[]`.

`gen.problems(item)` lists an item's problems against the whole look, without drawing:

- `missing`: the required fields each layout needs that the item doesn't give, layout by layout. An item with a design needs what its design reaches; a draft, what its params and images reach in each layout's alternatives and in every pattern its slots allow ([What a layout reads](/guide/layouts#what-a-layout-reads)).
- `unmatched`: each param whose value matches no key of a lookup without `otherwise` that a layout reaches, once per field and layout, as `{ item, layout, alternative, kind: 'params', field, value, problem: 'unmatched' }`. `alternative` is given for a design in a layout with alternatives; a draft is checked in every alternative at once.
- `unread`: each field of the item's `text`, `content` or `params` that no layout reads, as `{ item, kind, field, problem: 'unread' }`. Such a field isn't an error: a later layout may read it. It is listed so a misspelt field is found. `data` is never read.
- `from` and `against`: each colour of the item's stored design that doesn't keep to its [role](/guide/colour#roles), as `{ item, kind: 'colour', field, value, problem: 'from' }`, `field` being the role and `value` the colour, for one the role's `from` doesn't list; and as `{ item, kind: 'colour', field, value, problem: 'against', against, needs, contrast }` for one with too little contrast against the role `against`. The item draws with these colours. In a role with a rhythm, a colour in any of its lists is in its `from`. A role the design lacks is listed when the colour it is drawn with doesn't keep to it.
- a problem of the kind `variant`, when the item's variant isn't one the look has, or the look has none; see [Variants](/guide/variants#changing-an-item-s-variant).

`problems` sees the item alone: a required field that is always given in `draw`'s options is listed as missing. It throws if the item's design doesn't fit the generator.

## Anchors

`draw` returns the box `{ x, y, w, h }` of each region a layout names with `anchor`, in pixels of the drawing; a node that isn't drawn, because its `when` is false, reports no box. [Layouts](/guide/layouts#anchors) shows how to name them.

### Placing HTML over a drawing

A page can place its own HTML in a box: a title set in the page's fonts, a link, a caption. Given as percentages of the drawing's size, the box scales with the drawing.

<div v-html="data.html"></div>

<div v-html="data.figure"></div>

### Reading a box that depends on the design

A box can move from one design to the next. Here the cut between the pattern and the title is a `range`, so each design's `seed` sets it; a layout alternative or a window shape can move a box too. To read every item's box before the page is built, for example to size each title, read `anchors` from [geometry](#geometry), which doesn't draw: its anchors equal `draw`'s for the same item, layout, size and options.

<div v-html="data.measure"></div>

<div v-html="data.boxes"></div>

## Content policies

A drawing has no `style` attributes, except where a layout says [`overprint`](/guide/layouts#overprint): SVG has no attribute for blending, so there it writes two, always exactly `style="mix-blend-mode:multiply"` and `style="isolation:isolate"`.

A page whose `Content-Security-Policy` refuses inline styles drops them from a drawing written into its HTML: each ink, or the image, then covers what is under it. Such a page can:

- show the drawing as an image, `<img src="cover.svg">`, whose styles the page's policy doesn't affect;
- or allow the two texts by their hashes:

```
Content-Security-Policy: style-src 'self' 'unsafe-hashes' 'sha256-Hh1lTrc8K17dkzSeEDH6rqZpsbxnLcSh5tfh0QP+3HI=' 'sha256-mphXy28Cik+EmLheYvpSj2uy1PF9LqZBo9wDi2UR/+k='
```

[`opacity`](/guide/layouts#opacity) is an SVG attribute, which a policy doesn't affect.

## Geometry

`gen.geometry(item, layout, options)` gives what a layout places for an item as data, without drawing: each region with its box, where the item's text lines and images fall, set in the look's fonts, and each cutout's outline. An application draws its own wireframe from it. It needs no palette.

```js
const { collection } = gen.compose([
  { id: 'second-shift', text: { title: 'Second Shift', artist: 'Clarice Odom' } },
]);
gen.geometry(collection[0], 'sleeve');
// { size: [600, 600], alternative: 'right', anchors: {}, problems: [], regions: [
//   { path: ['layouts', 'sleeve', 'right'], type: 'split', box: [0, 0, 600, 600] },
//   { path: ['layouts', 'sleeve', 'right', 'parts', 0, 1], type: 'fill', slot: 'primary', box: [0, 0, 360, 600] },
//   …
//   { path: [ …, 'child', 'parts', 0, 1], type: 'text', field: 'title', box: [384, 268.8, 192, 211.68],
//     lines: [{ text: 'SECOND', box: [384, 381.49, 139.16, 42.34] }, { text: 'SHIFT', box: [384, 438.14, 97.61, 42.34] }],
//     rotate: 0, font: 'anton', fontSize: 49.26 },
//   … ] }
```

It returns `{ size, alternative, anchors, problems, regions }`:

| field | content |
|---|---|
| `size` | `[width, height]`, resolved as `draw` resolves it |
| `alternative` | the alternative drawn, or `null` for a layout without alternatives |
| `anchors` | the boxes of the regions the layout names with `anchor`, as `draw` returns them |
| `problems` | the required text fields and images the layout reaches that are missing |
| `regions` | every node the layout places, in the order `draw` walks them: each node before the nodes inside it |

Each region has:

| field | content |
|---|---|
| `path` | the keys that locate the node in the look, e.g. `['layouts', 'disc', 'children', 3]`. It is not a stable id: editing the layout changes it |
| `type` | the node's type |
| `slot`, `slots`, `field`, `content` | as the node names them |
| `shape` | the name of the shape a cutout draws: its `shape`, or the name a value gives there. Not given for a window, or when a value gives the shape and the node's `when` is false |
| `pattern` | the pattern a `fill` or `border` [places directly](/guide/layouts#a-pattern-placed-directly), its name resolved; in a `panels` node's `slots`, `{ pattern }`. A name given by a value is left out when the node's `when` is false, and for a `fill` behind an image that covers its cutout when the item's params don't give it |
| `grid` | a `fill`'s [grid](/guide/layouts#a-grid-over-a-region), `[columns, rows]`, its values resolved: with the region's `box`, `[x, y, w, h]`, its column lines are at `x + w * i / columns` and its row lines at `y + h * j / rows`. Left out where `pattern` is: a grid given by a value, when the node's `when` is false, and for a `fill` behind an image that covers its cutout when the item's params don't give one or give a wrong one |
| `box` | `[x, y, width, height]`: the region the node is drawn in. For a `box` node, the box it places its child in; for a cutout, its size box, as its anchor: a square, or the rectangle a `size` of `[w, h]` or `'auto'` gives. A text in a cutout with `size: 'auto'` has the box of a cutout's child, below |
| `lines` | a text node's lines, each `{ text, box }`: the text after `case`, and its box from cap height to baseline, turned with the node's `rotate`. `[]` when the node sets nothing. In a text with [`fit: 'fill'`](/guide/layouts#text-that-fills-its-region), each line also has its `fontSize` and `stretch`, and from the second copy of a repeated text on, `copy`: `1`, `2`, …. When the node's `colour` counts lines or copies, each line has `colour`, its slot |
| `font` | a text node's font, as its name in `look.fonts`. Given when the node sets text |
| `fontSize` | a text node's font size in px, after fitting. Given when the node sets text, except with `fit: 'fill'`, whose lines have their own |
| `stretch` | how much taller than at `fontSize` a text node's letters are drawn, when that isn't 1 |
| `rotate` | a text node's `rotate`: `0`, `90` or `270`. It says which edge of each line's box is the baseline: the bottom edge for `0`, the left edge for `90`, the right edge for `270` |
| `outline` | a cutout's outline, as SVG path data. For a [built shape](/reference/shapes#built-shapes), the outline built for the design, its `shape` the shape's name; its parts are not regions. `""` for a shape whose area is empty, whose box is still its size box; as `draw` paints nothing inside it, it gives no regions inside it. `""` too for a cutout with `size: 'auto'` and no text to go round, whose box has no size and lies where the text would have started |
| `transform` | in a cutout with a turn, the matrix that puts the region on the page ([Turned cutouts](#turned-cutouts)) |
| `missing` | `true` for a required text field or image the item doesn't give |
| `when` | `false` for a node whose `when` is false |

A cutout's child is a region of its own, its path ending in `'child'`, clipped by the outline. Its box is:

- when the item gives the image the cutout's `content` names: the cutout's box 1.2 × `size` about its centre, whatever the child is, with no regions inside it. The child isn't drawn; the image covers that box. With a part (`show`), `draw` writes the image larger than the box and the outline clips it; the region's box is still the 1.2 × `size` box. A lookup in the child's place that chooses nothing for the item's params gives no child region.
- with `fit: 'contain'`, whose image lies over the child: as when the image isn't given. The image's own rectangle isn't given, as `geometry` reads no image.
- when the image isn't given, or the cutout has no `content`: for a `fill` child, the 1.2 × `size` box its pattern is painted in; for any other child, the outline's bounding box, and the regions inside it follow.

The 1.2 × `size` box is grown to cover a shape that reaches past it ([Layouts](/guide/layouts)). Nothing inside a pattern has a region.

```js
gen.geometry(collection[0], 'disc').regions[6];
// { path: ['layouts', 'disc', 'children', 3], type: 'cutout', shape: 'circle', box: [219, 219, 162, 162],
//   outline: 'M219 300A81 81 0 0 1 381 300A81 81 0 0 1 219 300Z' }
gen.geometry(tide, 'picture').regions[3];
// the face's child, a fill the photo stands in for: the 1.2 × size box
// { path: ['layouts', 'picture', 'children', 1, 'child'], type: 'fill', slot: 'primary', box: [-42, -42, 684, 684] }
```

- Geometry comes from the same walk of the layout as `draw`, and equals `draw` with `placeholders: true` for the same item, layout, size and options: its anchors, text lines and outlines are those of the drawing.
- A missing required text field gives the lines of its field name, as `placeholders` sets them, and `missing: true`. A missing required image gives `missing: true`. Both are listed in `problems`. A missing required param throws, naming the item, the layout and every missing field, with `error.problems`.
- A node whose `when` is false gives its region with the box it would have had and `when: false`, and no regions inside it.
- A lookup in place of a child gives the regions of the node it chooses only, with a path through the lookup's `values` and key, or through `otherwise`: `['layouts', 'face', 'panel', 'children', 1, 'child', 'values', '12']`. The lookup has no region of its own.
- Numbers are rounded to 2 decimal places, as anchors are; a `transform`'s and a `stretch` to 6.
- Geometry doesn't compose: an item without a design is refused, naming the item. It reads only the design's `windows`, `layouts`, `seed` and `choices`; a window slot the design lacks is filled as `draw` fills it. Its colours are read only to resolve a [`byContrast`](/guide/colour#drawing-by-contrast). A design that holds only layout choices is accepted, except in a layout that reaches a `byContrast`: it has no colours to measure, and the error names the layout.
- Its missing fields are those the design reaches, as for `draw`, without patterns: a param that only a pattern reads isn't needed. A param that matches no entry of a lookup on a layout node it reaches (standing for a child, in `when` or in an option), or in the parts of a reached cutout's shape, throws, as a missing param does; a lookup in a pattern isn't read.
- `options` takes `size`, `text`, `content` and `params`, as `draw` does. Any other key is refused, naming it. Text nodes need the look's fonts.

### Turned cutouts

In a [cutout](/guide/cutouts#placing-a-cutout) with `rotate` or `mirror`, the cutout's own region, every region inside it and every anchor on them give their boxes, text lines and outlines as they lie before the turn, and `transform`, the matrix `[a, b, c, d, e, f]` that puts them on the page. It is SVG's `matrix(a b c d e f)`, about the drawing's top-left corner; in CSS, `matrix(a, b, c, d, e, f)` with `transform-origin` there. Turned cutouts inside one another give one matrix. Without a turn there is no `transform`.

```js
// cutout({ shape: 'leaf', at: [.3, .22], size: .62, rotate: 180, anchor: 'leaf' }) in a layout of 740 × 1050
gen.draw(item, 'cover').anchors.leaf;
// { x: -7.4, y: 1.6, w: 458.8, h: 458.8, transform: [-1, 0, 0, -1, 444, 462] }
```

### Setting the text in the page

A page can set a drawing's text itself, so that it can be selected, searched and read aloud. `draw` with `paintText: false` leaves the letters out and changes nothing else, and `geometry` gives each text's lines. Set them as SVG text, in an `<svg>` with the drawing's `viewBox` laid over the drawing, from the font file moquette was given:

```js
const { svg } = gen.draw(item, 'cover', { paintText: false });
const { size: [w, h], regions } = gen.geometry(item, 'cover');
const title = regions.find((r) => r.type === 'text' && r.field === 'title');

const escaped = (s) => s.replace(/[&<]/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = title.lines.map(({ text, box: [x, y, , height] }) =>
  `<text x="${x}" y="${y + height}">${escaped(text)}</text>`);
const turn = title.transform ? ` transform="matrix(${title.transform.join(' ')})"` : '';
const fill = gen.textColour(item.design, { on: 'base' });       // the text node's own on, colour and light

const html = `<style>
  @font-face { font-family: Display; src: url(display.ttf) }
  .cover { position: relative; width: ${w}px }
  .cover svg { display: block; width: 100%; height: auto }
  .cover .text { position: absolute; inset: 0 }
</style>
<div class="cover">
  ${svg}
  <svg class="text" viewBox="0 0 ${w} ${h}">
    <g${turn} font-family="Display" font-size="${title.fontSize}" fill="${fill}">${lines.join('')}</g>
  </svg>
</div>`;
```

- The lines lie on the drawing's own to about a tenth of a pixel, turned with the sheet they sit on, and scale with the drawing.
- `x` and the box's bottom edge are where a line's baseline starts, for a text whose `rotate` is `0`. For `90`, it starts at the box's top-left corner, `transform="translate(x y) rotate(90)"` on the `<text>`; for `270`, at its bottom-right corner, `translate(x + width, y + height) rotate(270)`.
- Letters with a `stretch` are set at `fontSize` and scaled upwards from the baseline by it: `transform="translate(x y) scale(1 stretch)"` on the `<text>`, at the baseline's start. In a text with `fit: 'fill'` that is each line's own `fontSize` and `stretch`; `aria-hidden="true"` on the lines with a `copy` has the title read aloud once.
- Where a line has a `colour`, it is the slot the node's `colour` counts to. Give it to `textColour` with the node's own `on` and `light`, `gen.textColour(item.design, { on: 'base', light: 'a', colour: line.colour })`, for the line's `fill`.
- `geometry` doesn't give a text's `tracking`: write it as `letter-spacing`, in `em`.
- HTML lines placed in the same boxes are less exact. Chrome moves each line of HTML text to a whole pixel, by a different amount for each line, so a line can lie about a pixel from where the drawing has it. In a drawing with no other text that may not matter. For HTML in a turned cutout, turn an element the size of the cutout's box by `matrix(a, b, c, d, 0, 0)`, the `transform`'s first four numbers, about its centre.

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

resvg limits how far a clipped, masked or faded group may reach outside the picture. Where part of the picture would be lost, `toPng` draws everything, cut-off parts included, on a larger canvas and crops the picture out:

- Such a drawing takes longer: up to 12 times as long on the example looks with every fill faded, and up to 5 seconds. A strip of a layout made for a tall page can take far longer for its size: an 800 × 100 one of the concert poster takes 6 seconds.
- What must fit on the canvas may cover up to 74 million pixels: the picture and each group that would lose something, with all it holds and the control points of its curves, or everything drawn if a group lies wholly past the limit. Near that, a 1000 × 1400 drawing takes 6 to 26 seconds and up to 1.9 GB of memory, and a cut of a cut round a `wrap`, 2,220 pixels wide, over a minute.
- One that covers more is refused. The error gives a smaller `width` that will do; keeping a pattern's shapes nearer the picture also helps.
- An SVG from elsewhere is measured only if it holds nothing but shapes, groups, images, clips, masks, gradients and colour filters. One with nested `<svg>`, `<text>`, `<style>`, comments or other filters, or whose root has `preserveAspectRatio`, a prefix (`<svg:svg>`) or no size and no `viewBox`, is drawn as it is, and can lose part of the picture, or be refused where resvg stops at it.

### Images

An `<image>` is drawn with its image: PNG, JPEG or GIF. Its `href` is read:

- `data:` URL: decoded. `draw` writes the images it reads with its own `images` this way ([Image paths](#image-paths)).
- otherwise, with `images` if given;
- otherwise, `http(s)` URLs with `fetch`, and file paths and `file:` URLs from disk. In a browser, every `href` is read with `fetch`, relative to the page.

An image that can't be read or decoded rejects the call; the error names the `href`.

### In a browser

`wasm` is required. With Vite:

```js
import wasm from '@resvg/resvg-wasm/index_bg.wasm?url';

const bytes = await toPng(svg, { width: 1200, wasm });
```
