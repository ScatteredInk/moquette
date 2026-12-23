---
description: Named choices of a look, whose values each design records and layouts, patterns and shapes read.
---

# Named choices

A look can name a choice and list its values, such as six ways of using the inks. Each design holds one value of it, and layouts, patterns and built shapes read that value with `byChoice`, so everything that reads one choice agrees.

```js
const magazine = createGenerator({
  …,
  choices: {
    treatment: ['mono', 'duo', 'paper'],
    geometry: ['now', 'apart', 'overlap'],
  },
  patterns: {
    colony: layers(ground('base'), repeat({ lattice: 'square', across: 4 }, layers(
      shape('circle', { strokeWidth: .05,
        colour: byChoice('treatment', { mono: 'a', duo: 'a', paper: 'ink' }) }),
      shape('circle', {
        colour: byChoice('treatment', { mono: 'a', duo: 'b', paper: 'paper' }),
        size: byChoice('geometry', { now: range(.32, .58), apart: range(.2, .47), overlap: range(.32, .75) }) }),
    ))),
  },
  layouts: { cover: fill('field') },
});

const design = { base: 'natural', accents: ['red', 'navy'], patterns: { field: 'colony' }, seed: 7,
  choices: { treatment: 'duo', geometry: 'overlap' } };
magazine.draw({ id: 'aerial-history', design }, 'cover', { size: [600, 800] });
```

`compose`, `options`, `choose`, `refit`, `changes` and `changesSince` refuse a look with choices.

## The look's choices

`look.choices` maps a choice's name to the list of its values.

- A choice has at least one value, and each once.
- Values are text. A `byChoice` table turns them into numbers, slots or nodes.
- A choice's name uses letters, digits, `_`, `-` and `.`. A value can't be `type` or `value`.

## Drawing by choice

`byChoice(name, values, otherwise)` gives the entry of the table `values` for the value the design holds, else `otherwise`. `byChoice(name)` gives the value itself. In JSON it is `{ "value": "byChoice", "name": …, "values": { … }, "otherwise": … }`.

```js
over(solid('base'), byChoice('treatment', { paper: solid('paper') }, fill('field')))
edge({ side: 'left', colour: 'a', when: byChoice('strip', { side: true }, false) })
fill({ pattern: byChoice('texture') })                    // choices: { texture: ['stripes', 'dots'] }
cutout({ shape: byChoice('form'), size: .6, colour: 'a' }) // choices: { form: ['drop', 'triangle'] }
```

- It can be used wherever [`lookup`](/guide/layouts#choosing-by-an-item-s-params) can, in layouts, patterns and [built shapes](/reference/shapes#built-shapes), with the entries a lookup can have: a value, a value node or another table, or in place of a child, a node.
- Without `otherwise`, the table needs an entry for every value of the choice. A choice the look doesn't have is refused, and so is a key that isn't one of the choice's values. `byChoice(name)` takes no `otherwise`.
- Every value is checked when the generator is made: each shape, pattern, colour slot and option it can give.
- Only the entry for the design's value is reached, also under `pick`, `cycle` or another value that differs from cell to cell.
- Random values are keyed by the place of the `byChoice`, not by the entry: a `range` gives the same draw whichever entry it is in, and changing one choice changes no other detail of the drawing.

## Sharing a choice

Two shapes that read one choice have the same form, and each keeps its own random values. Here the accent is cut from the same form as the big piece, at an angle of its own:

```js
choices: { form: ['petal', 'wave', 'leaf'] },
userShapes: {
  petal: …, wave: …, leaf: …,
  big: { parts: [{ shape: byChoice('form'), rotate: range(0, 360) }] },
  accent: { parts: [{ shape: byChoice('form'), rotate: range(0, 360) }] },
}
```

A choice also shares a value between a layout, a pattern and a shape, which `once` with a key can't: see [where a key holds](/guide/patterns#where-a-key-holds).

## In a design

A design holds its choices in `choices`: `{ "treatment": "duo", "geometry": "overlap" }`. Without a palette too, since layouts and shapes can read them; the choices only patterns read aren't read there.

- A choice the design lacks is drawn as its first value. A look gains a choice without redrawing any design when the value that draws as before comes first.
- [`check`](/guide/concepts#checking-a-design) refuses a value the choice doesn't have, and `choices` that isn't an object. `null` counts as absent.
- It reads only the choices items' designs reach: those a layout without a fixed design reads, itself, in any pattern its slots can choose, or in a shape either can draw. In a look with [variants](/guide/variants), those the item's variant reaches. Any other entry, such as one for a choice the look no longer has, isn't read.
- The SVG ids `draw` gives by default depend on `choices` as stored, so a design without them keeps its ids.

## Fixed designs

A layout's [fixed design](/guide/layouts#fixed-designs) gives every choice the layout reaches with it: in its alternative, patterns and windows, and in the entries its choices choose. A missing one is refused, naming it. Every value it gives is checked; a choice the look doesn't have is ignored. `byChoice` can be used in such a layout, as it reads nothing of the item. An entry the fixed design doesn't choose isn't drawn, so it can read the item.

## Reads, geometry and vocabulary

- `gen.reads` lists what every entry of a `byChoice` reads, and not the choice. For an item with a design, `draw` and `problems` count only the chosen entry's reads; for a draft, `problems` counts every entry's.
- In `geometry`, a node `byChoice` chooses has a path through its `values` and the value, or through `otherwise`: `['layouts', 'cover', 'children', 1, 'values', 'paper']`. A shape or pattern is given by the name drawn.
- `gen.vocabulary.choices` gives the choices and their values.
