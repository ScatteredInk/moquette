<script setup>
import { data } from './shapes.data.js'
</script>

# Shape library

A shape is a closed outline drawn in a unit box, from -0.5 to 0.5 each way, made of straight lines, circular arcs and curves. Patterns draw shapes by name, and layouts use them as the outlines of windows.

## Using a shape

- **In a pattern,** a `shape` node draws one by name: `shape('circle', { size: .8, colour: 'a' })`, or in JSON `{ "type": "shape", "kind": "circle", "size": 0.8, "colour": "a" }`. `size` is a fraction of the cell's shorter side; `rotate`, `mirror` and `stretch` turn, flip and stretch it. See [Patterns](/guide/patterns#paint-nodes).
- **As a motif,** a look's `motifs` list the shapes that fill its open patterns: with `motifs: ['quarter']`, a design can use `tiles(quarter)`.
- **As a window,** a layout's `cutout` takes a shape, `cutout({ shape: 'hexagon' }, …)`, or a value that chooses one, or the design's window shape, chosen from the look's `windows`. See [Cutouts](/guide/cutouts#placing-a-cutout).

## Built-in shapes

Shown at `size: .8`.

<div class="art-grid">
  <figure v-for="s in data.shapes" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

### Parametric shapes

| name | shape |
|---|---|
| `star(n,k)` | the outline of the star polygon {n/k}, with its tips on a circle of diameter 1 and the first tip pointing up. Requires whole numbers 5 ≤ n ≤ 360 and 2 ≤ k < n/2 |
| `polygon(n)` | a regular n-gon inscribed in a circle of diameter 1, with a vertex at the top. Requires a whole number 3 ≤ n ≤ 360 |

## Your own shapes

A look's `userShapes` adds named shapes, written as path commands in the unit box or [built from other shapes](#built-shapes). Once added, a shape is used by name like a built-in one. The [Books](/examples/books#the-mark) example adds an ant, and [Socials](/examples/socials#holds-as-shapes) adds climbing holds.

```js
userShapes: { kite: [['M', 0, -.5], ['L', .35, 0], ['L', 0, .5], ['L', -.35, 0], ['Z']] }
```

<figure class="kite" v-html="data.kite"></figure>

`C` and `Q` are SVG's cubic and quadratic curves, so an outline from a font or a drawing program keeps its curves:

```js
userShapes: { leaf: [['M', 0, -.5], ['C', .45, -.2, .35, .25, 0, .5], ['C', -.35, .25, -.45, -.2, 0, -.5], ['Z']] }
```

<figure class="kite" v-html="data.leaf"></figure>

Path commands are in a box from -.5 to .5 on each axis, x to the right and y down; the first command is `M`.

| command | draws |
|---|---|
| `['M', x, y]` | starts an outline at (x, y) |
| `['L', x, y]` | a straight line to (x, y) |
| `['A', r, large, sweep, x, y]` | a circular arc of radius r to (x, y): `large` 1 takes the longer of the two arcs, 0 the shorter; `sweep` 1 runs clockwise, 0 anticlockwise |
| `['C', x1, y1, x2, y2, x, y]` | a cubic curve to (x, y), pulled towards (x1, y1), then (x2, y2) |
| `['Q', x1, y1, x, y]` | a quadratic curve to (x, y), pulled towards (x1, y1) |
| `['Z']` | closes the outline |

- A shape is filled by the nonzero rule: where outlines overlap, an area wound the same way stays filled, and only an area wound against its outline is a hole.
- Circles, stars, polygons, hexagons and any shape containing arcs keep their proportions when a pattern stretches them; other shapes, those with curves among them, stretch to the cell.
- A curve is written to the SVG as the path gives it. The box that frames a shape's child is measured by where a curve runs, not by the points that pull it.

### Built shapes

An entry of `userShapes` can also be built from other shapes: `{ parts: [...] }`. Each part places a shape in the unit box, and the parts are applied in order, each joined to the area built so far or cut from it. moquette works out the outline, so joined parts leave no seam and a cut is always a hole, whichever way either outline was written.

```js
userShapes: {
  heart: [['M', 0, .425], ['L', -.4, -.005], ['A', .25, 1, 1, 0, -.294], ['A', .25, 1, 1, .4, -.005], ['Z']],
  // the heart turned over, and a stem
  spade: { parts: [
    { shape: 'heart', at: [.5, .42], size: .84, mirror: 'y' },
    { shape: 'triangle', at: [.5, .82], size: [.3, .36] },
  ] },
  // three leaves of one random size, a centre that closes the gap between them, and a stem
  club: { parts: [
    { shape: 'circle', at: [.5, range(.26, .3)], size: once(range(.38, .44), 'leaf') },
    { shape: 'circle', at: [range(.27, .31), .55], size: once(range(.38, .44), 'leaf') },
    { shape: 'circle', at: [range(.69, .73), .55], size: once(range(.38, .44), 'leaf') },
    { shape: 'circle', at: [.5, .48], size: .3 },
    { shape: 'triangle', at: [.5, .72], size: [.22, .56] },
  ] },
  'open-heart': { parts: [{ shape: 'heart' }, { shape: 'circle', at: [.5, .45], size: .2, cut: true }] },
}
```

<div class="art-grid">
  <figure v-for="s in data.built" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

A part is `{ shape, at, size, rotate, mirror, cut, when, copies, own, key }`; any other key is refused.

| option | default | meaning |
|---|---|---|
| `shape` | | a shape's name: built-in, parametric, or one of the look's own, including another built shape. A name, `pick`, `lookup`, `byVariant`, `byChoice`, `byContrast` or `once(value, key)`; not `param` |
| `at` | `[.5, .5]` | the part's centre, as fractions of the box from its top-left corner, as a cutout's `at`. Each number can be a value, or the whole point one value that gives `[x, y]`, such as `pick([.3, .5], [.7, .5])` |
| `size` | `1` | a fraction of the box, or `[w, h]`; a value can give either. `[w, h]` only when no shape the part can name keeps its proportions: `createGenerator` refuses one written or given by a value's entries, and drawing refuses one a param gives |
| `rotate` | `0` | degrees about the part's centre |
| `mirror` | | `'x'` or `'y'`, as on a pattern's `shape` |
| `cut` | `false` | `true` cuts the part from the area; `false` joins it |
| `when` | | the part is left out when it is false |
| `copies` | | how many times the part is drawn round the box's centre, a whole number from 1 to 360 ([Copies of a part](#copies-of-a-part)) |
| `own` | `false` | `true` draws the random values of the built shape it names for this part alone ([A draw of its own](#a-draw-of-its-own)); not a value |
| `key` | | a string that names the part for its random values, in place of its place in `parts` |

- A part is sized and mirrored first, then turned, then placed at `at`. A part whose `when` is false, or whose size is 0 or less, is left out.
- A part's area is what its shape fills on its own. A part joined later fills an earlier hole.
- Curves are joined, cut and clipped as lines and arcs are, and the outline keeps them as curves, written as `C`. A curve nothing crosses is exact. One that is crossed is written again between its crossings, and runs within 1/1000 of the box of the curve in the path, its ends included; a built shape named as a part, and crossed again there, can add as much again. Curves that pass within 1/1000 of the box of each other may be taken to touch or to miss.
- The result is clipped to the box: where a part crosses the box's edge, the shape has a straight edge there. Parts that touch at a single point stay separate pieces, and a shape may have several pieces and holes. A shape whose area is empty draws nothing, nor anything it holds, and `geometry` gives no regions inside it.
- A stroke follows the whole outline: the outer edges and the edges of every hole, with no line where joined parts overlap.
- A built shape keeps its proportions when any shape its parts can name does.
- `createGenerator` checks every shape a part can name, including each entry of a `pick`, `lookup`, `byVariant`, `byChoice` or `byContrast`, and refuses a built shape that reaches itself, naming the chain.
- A built shape is used by name wherever a shape is: a pattern's `shape`, a cutout's `shape`, `motifs`, `windows` and open patterns, such as `tiles(club)`. It has no inline form.
- Every time a built shape is drawn, each of its parts counts against the drawing's [limits](/guide/patterns#output) as a pattern node does, and a part that names a built shape counts that shape's parts as well. Each of a part's `copies` counts as a part. A part that is left out counts as one node.
- Joining takes longer the more parts there are and the more they cross: a hundred thin petals round one centre take a tenth or two of a second as `copies` and about a second as parts written out, and 360 `copies` take about a second. A drawing whose shapes with curves, `copies` or `own` need more than about two seconds' work is refused with an error that names the shape. The work is counted, not timed, so the same drawing is refused on every machine. A larger `size`, or an item's params, can add work, so in a look near the limit one item can be drawn and another refused. A shape of lines and arcs alone, without `copies` or `own`, has no such limit.
- A built shape holds a child as any shape does, in a cutout or a pattern's `shape`, and the child is clipped to its outline, holes included. A cutout's `fill` is painted in the same box for every design: 1.2 × the cutout's size about its centre (for `[w, h]`, each side). Any other child, such as a `split`, is framed by the outline's bounding box at its drawn size, so a layout inside a built shape whose parts vary follows the outline from design to design.
- The outline is the same in every JavaScript engine. Placing a part turns it with sine and cosine when `rotate` isn't a right angle, as `star(n,k)` and `polygon(n)` place their points; each point is then rounded to 6 decimal places, and the rest is worked out with arithmetic and square roots only. Points that round to the same place are one point, and an edge that passes that close to a point passes through it.

#### Copies of a part

`copies` places the part as its other options say, then draws it that many times, each copy turned a further 1/`copies` of a turn about the box's centre, clockwise, as `rotate` turns.

- `copies` is a number, `pick`, `lookup`, `byVariant`, `byChoice`, `byContrast`, `param` or `once(value, key)`, drawn once per design for the part. `createGenerator` refuses `range`, `chance` and any number that isn't whole; drawing refuses one a param gives.
- Every other option is worked out for each copy, with random values of its own: `rotate: range(-7, 7)` turns each a little differently, and `when: chance(.9)` leaves out some. `once(value, key)` is still one value for the whole shape.
- The copies are joined, or cut, where the part stands in `parts`. They are no counter, so `cycleBy('copy', …)` is refused in a part.
- `among(value)` is the value divided by the number of copies: `among(5)` is 1 with five copies and 1.25 with four. It is for a width that shrinks as the copies grow. It takes a number or a value that gives one, but not another `among`, and only the `size` and `rotate` of a part with `copies` can use it.

#### A draw of its own

A built shape named as a part is the same shape wherever one design draws it. With `own: true`, the part draws the shape it names, and those that one names in turn, with random values for that part alone. With `copies` as well, each copy is a draw of its own. On a part whose shape is a path, `own` does nothing. Two shapes that should match read a [named choice](/guide/choices#sharing-a-choice) instead.

#### Values in parts

A part's options other than `shape`, `copies`, `own` and `key` can be `pick`, `range`, `chance`, `lookup`, `byVariant`, `byChoice`, `byContrast`, `param` or `once(value, key)`. A shape belongs to the item, not to a cell, so `createGenerator` refuses `cycle`, `step`, `shared`, and `once` without a key, in a part.

- `pick`, `range` and `chance` are drawn once per design, not per cell, from the design's seed. One design draws the same shape in every layout, cutout and pattern cell, and inside other shapes; the next design draws its own. `compose` and the design record nothing for a shape's parts.
- A value's key is the design's seed, the built shape's name, the part's `key` or place, the copy's number for a part with `copies`, and the option (and for `at` and `[w, h]`, which number); a `key` of "1" is not the place 1. Adding a part after the others leaves the numbers of the others unchanged; to insert one before them, give the parts `key`s. Renaming a built shape redraws it, and so does adding `copies` to a part.
- `once(value, key)` gives every part of the shape that uses the same key one value per design, so a random shape can be symmetrical, as the club's three leaves are. Its key is the design's seed, the shape's name and the `once` key, and it holds within that shape only, not across the design's layouts and patterns. Two built shapes that should draw the same form read a [named choice](/guide/choices#sharing-a-choice).
- A built shape named as a part is keyed by its own name, so two parts that name the same built shape draw the same shape, unless one has `own: true`, whose key then comes before the shape's.

#### An outline that varies

The numbers in a shape's path are the same in every design, but a built shape can repeat one path in copies that vary. Here one petal, drawn from the box's centre to its top edge, is copied round the centre. The design picks the number of petals, `among` keeps their width in step with it, and each petal has its own length and a small turn of its own. `other` is a second bloom on the same design, with values of its own.

```js
userShapes: {
  petal: [
    ['M', .05, 0], ['C', .05, -.12, .155, -.17, .155, -.3], ['C', .155, -.41, .086, -.5, 0, -.5],
    ['C', -.086, -.5, -.155, -.41, -.155, -.3], ['C', -.155, -.17, -.05, -.12, -.05, 0], ['Z'],
  ],
  bloom: { parts: [{
    shape: 'petal', copies: pick(4, 5, 6, 7), rotate: range(-7, 7), size: [among(range(3.9, 4.7)), range(.72, 1)],
  }] },
  other: { parts: [{ shape: 'bloom', own: true }] },
}
```

<div class="art-grid">
  <figure v-for="s in data.blooms" :key="s.name"><div v-html="s.svg"></div><figcaption>{{ s.name }}</figcaption></figure>
</div>

- `size: [w, h]` can size the petal because it has curves and no arcs.
- Parts are placed, sized, turned, mirrored and cut whole. A path's own numbers can't be values: `createGenerator` refuses them, so one point of an outline can't move on its own.
