<script setup>
import { data } from './shapes.data.js'
</script>

# Shapes

Shapes are closed paths in the unit box `[-.5, .5]²`, made of `M`, `L`, circular `A` and `Z` commands. Each is drawn below at `size: .8`.

<div class="art-grid">
  <figure v-for="s in data" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

## Parametric shapes

| name | shape |
|---|---|
| `star(n,k)` | the outline of the star polygon {n/k}, with its tips on a circle of diameter 1 and the first tip pointing up. Requires n ≥ 5 and 2 ≤ k < n/2 |
| `polygon(n)` | a regular n-gon inscribed in a circle of diameter 1, with a vertex at the top. Requires n ≥ 3 |

## Notes

- **`band`** runs from corner to corner, with its ends cut flush to the cell's edges, so bands in neighbouring cells join without gaps.
- **`arc`** is a Truchet tile: two quarter rings in opposite corners, each meeting the cell's edges at their midpoints.
- **`lens`** is defined by the shippō recipe, not built in: two arcs of radius √2/2 between the corners of a cell.

## Custom shapes

`config.userShapes` adds named shapes:

```js
userShapes: { kite: [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5], ['L', -.35, 0], ['Z']] }
```

- The commands are `['M', x, y]`, `['L', x, y]`, `['A', r, large, sweep, x, y]` and `['Z']`, and the first must be `M`. Anything else throws.
- Circles, stars, polygons, hexagons and any shape containing arcs keep their proportions when a pattern stretches them; other shapes stretch to the cell.
