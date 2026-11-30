<script setup>
import { data } from './shapes.data.js'
</script>

# Shape library

A shape is a closed outline drawn in a unit box, from -0.5 to 0.5 each way, made of straight lines and circular arcs. Patterns draw shapes by name, and layouts use them as the outlines of windows. This page covers how a shape is used, the built-in shapes, and how to add your own.

## Using a shape

- **In a pattern,** a `shape` node draws one by name: `shape('circle', { size: .8, colour: 'a' })`, or in JSON `{ "type": "shape", "kind": "circle", "size": 0.8, "colour": "a" }`. `size` is a fraction of the cell's shorter side; `rotate`, `mirror` and `stretch` turn, flip and stretch it. See [Patterns](/guide/patterns#paint-nodes).
- **As a motif,** a look's `motifs` list the shapes that fill its open patterns: with `motifs: ['quarter']`, a design can use `tiles(quarter)`.
- **As a window,** a layout's `cutout` takes a shape, `cutout({ shape: 'hexagon' }, …)`, or the design's window shape, chosen from the look's `windows`. See [Layouts](/guide/layouts).

## Built-in shapes

Shown at `size: .8`.

<div class="art-grid">
  <figure v-for="s in data.shapes" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

### Parametric shapes

| name | shape |
|---|---|
| `star(n,k)` | the outline of the star polygon {n/k}, with its tips on a circle of diameter 1 and the first tip pointing up. Requires n ≥ 5 and 2 ≤ k < n/2 |
| `polygon(n)` | a regular n-gon inscribed in a circle of diameter 1, with a vertex at the top. Requires n ≥ 3 |

## Your own shapes

A look's `userShapes` adds named shapes, written as path commands in the unit box. Once added, a shape is used by name like a built-in one. The [Books](/examples/books#the-mark) example adds an ant, and [Socials](/examples/social#holds-as-shapes) adds climbing holds.

```js
userShapes: { kite: [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5], ['L', -.35, 0], ['Z']] }
```

<figure class="kite" v-html="data.kite"></figure>

- The commands are `['M', x, y]`, `['L', x, y]`, `['A', r, large, sweep, x, y]` and `['Z']`, and the first must be `M`.
- Circles, stars, polygons, hexagons and any shape containing arcs keep their proportions when a pattern stretches them; other shapes stretch to the cell.
