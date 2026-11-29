<script setup>
import { data as ex } from './layouts.data.js'
</script>

# Layouts

A layout is a tree of plain objects that divides a surface into regions. A layout is registered by name in `config.layouts` and drawn with `gen.draw(look, name, width, height)`. The examples on this page are all drawn with the same look: base `kinari`, accents `indigo`, `shu` and `kin`, and patterns `seigaiha` (primary), `dots` (secondary) and `zigzag` (trim).

## Nodes

| node | effect |
|---|---|
| `split(axis, parts, { rules })` | cuts the region along `'x'` or `'y'`. Each part is `[size, child]`; `size` is a fraction of the length (or a value), and `'*'` parts share whatever is left. `rules` draws an `ink` line of that width on each cut (`true` = 4) |
| `fill(role)` | fills the region with the look's pattern for `role` |
| `solid(colour)` | fills the region with a colour role |
| `over(...children)` | draws the children over the same region, in order |
| `edge({ side, size, colour, when })` | a stripe along `'left'`, `'right'`, `'top'` or `'bottom'`; `size` is a fraction of the region's width (or height) |
| `cutout({ shape \| shapeRole, at, size, outline, width, colour }, child)` | a region outlined by a shape. `size` is the diameter as a fraction of the region's short side; `at` is its centre. The shape is `shape`, or the look's shape for `shapeRole` (default `'window'`). The region is filled by `child` (a `fill`), or with `colour` when there is no child. `outline` and `width` stroke the edge |
| `panels({ roles, count, jitter, rules })` | a row of panels along the long axis, filled with `roles` in turn. `count` maps minimum lengths to panel counts, e.g. `{ 0: 2, 600: 3, 1000: 4 }`. `jitter` moves each cut by up to ±jitter/2 of the length |
| `border({ t, role, join, corner })` | four strips `t` thick around the region, filled with `role`. See [Borders](#borders) |
| `anchor(name)` | an empty region whose box is reported |

Layout settings accept the same values as patterns (`range`, `pick`, `chance`, `once`, `param` …). They are seeded by the look's `variant`, so a look always gets the same proportions in a given layout.

<div class="example">
<div v-html="ex.split.code"></div>
<div v-html="ex.split.svg"></div>
</div>

<div class="example">
<div v-html="ex.edge.code"></div>
<div v-html="ex.edge.svg"></div>
</div>

<div v-html="ex.panels.code"></div>
<div class="art" v-html="ex.panels.svg"></div>

## Anchors

Any layout node can carry `anchor: 'name'`. `draw` then returns that region's box (`{ x, y, w, h }`) in `anchors`. For a cutout, the box is the outline's bounding square. Use anchors to place text or other elements over the drawing.

<div class="example">
<div v-html="ex.cutout.code"></div>
<div v-html="ex.cutout.svg"></div>
</div>

For the layout above, `anchors` is:

```json-vue
{{ ex.cutout.anchors }}
```

## Cutout content

`draw(look, layout, w, h, { content: { primary: '/photo.jpg' } })` puts an image (`preserveAspectRatio="xMidYMid slice"`) in the cutout filled by `primary`, in place of the pattern.

## Borders

The strips run from the corners. A larger border shows more of the same pattern rather than a stretched one. `join` sets how the strips meet:

| `join` | corners |
|---|---|
| `'mitre'` (default) | full-length strips cut at 45° where they meet |
| `'butt'` | the top and bottom strips run the full width; the sides stop at them |
| `'corner'` | the strips stop at `t × t` corner squares. `corner` is a colour role, `'pattern'` (one cell of the strip's pattern), or a pattern node. Setting `corner` implies `join: 'corner'` |

<div class="art-grid">
  <figure><div v-html="ex.mitre.svg"></div><figcaption>join: 'mitre'</figcaption></figure>
  <figure><div v-html="ex.butt.svg"></div><figcaption>join: 'butt'</figcaption></figure>
  <figure><div v-html="ex.corner.svg"></div><figcaption>corner: 'b'</figcaption></figure>
</div>

Strips use the [strip rules](/guide/patterns#strips): patterns without repetition are tiled in clipped squares, and lattices are drawn one cell deep.

## Alternatives

A layout entry can be a set of named alternatives instead of a single layout:

```js
layouts: {
  card: {
    tall: split('y', [[.5, fill('primary')], ['*', fill('secondary')]]),
    wide: split('x', [[.5, fill('primary')], ['*', fill('secondary')]]),
  },
}
```

`compose` chooses an alternative for each look and records it (`layouts: { card: 'wide' }`). It can be pinned like any other field.

## Roles

The generator's pattern roles are every `role` used by `fill`, `panels` and `border` across its layouts. Its shape roles are every `shapeRole` used by a cutout without a fixed `shape`. `compose` fills each role for every look; `gen.vocabulary.roles` lists them.

`config.roles` limits a pattern role to some of the patterns:

```js
roles: { trim: ['dots', 'zigzag'] }
```
