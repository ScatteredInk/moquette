# Designs and determinism

A design holds one item's choices as names and one number, so it draws the same wherever and whenever it is drawn. This page gives the design format, what decides a drawing, and how designs stay stable as the series and the look change.

## Format

```ts
interface Design {
  base: string;                      // colour name
  accents: string[];                 // colour names, slots a, b, c …
  patterns: Record<string, string>;  // pattern slot → pattern ("dots", "tiles(triangle)")
  windows?: Record<string, string>;  // window slot → shape, for cutouts shaped by the design
  layouts?: Record<string, string>;  // layout → alternative, for layouts with alternatives
  seed: number;                      // integer seed for every other number
  contrast?: string;                 // contrast colour; compose stores the one it derives
}
```

Every field is a name or an integer, so a design can be stored as JSON or YAML and drawn again. `gen.check(design)` throws if the design names anything the generator doesn't have; see [Checking a design](/guide/concepts#checking-a-design).

## Seed

A design's `seed` is a whole number that seeds every detail the design doesn't name: layout proportions and pattern details. It is kept in the design, so the details stay with the design wherever it is stored.

In 0.2, `compose` writes `seed`; moquette 0.1 wrote the same number as `variant`. A design with a whole-number `variant` and no `seed` is read as having that seed by `check`, `draw`, `compose` and every other call that reads designs, and draws the same. `compose` and `formatCollection` return such a design unchanged. A design with both `seed` and `variant` is refused.

## Slots a design lacks

When a design lacks a slot that `draw` fills from its seed, `compose` and `options` use the filled choice for the items after it. See [Adding a layout](/guide/collections#adding-a-layout).

## What determines the output

`draw(item, layout, options)` depends only on:

- the design;
- the generator's palette, patterns, motifs, windows and layouts;
- the layout name and size;
- the item's `text`, `content` and `params` with the options' laid over them, the `id` option (not the item's `id`), the `minCell` option, and the generator's fonts.

It doesn't depend on the item's `data`.

The output doesn't depend on the time or on what else has been drawn. It is designed not to depend on the JavaScript engine either:

- **Seeded randomness:** a 32-bit seed (FNV-1a) feeds a mulberry32 generator. The seed for each random value is built from the design's `seed`, the slot, the node's path in the pattern, the cell's index and the option name. Changing one part of a pattern therefore doesn't change random values elsewhere.
- **Rounding:** coordinates are rounded to two decimal places, so tiny floating-point differences between engines almost never change the output.
- **Exact rotations:** right-angle rotations use exact values, not `Math.cos`.
- **Ordering:** no sorting depends on engine behaviour. Colour distances are exact integers, and shuffles use Fisher-Yates with the seeded generator.

**Limits.** `Math.sin`, `Math.cos`, `Math.tan`, `Math.hypot` and `**` are approximated by each engine, and the ECMAScript specification allows the results to differ in the last bit. Rounding hides such differences except when a coordinate falls exactly on a rounding boundary, which is rare but possible.


## Spread

By default, for each pattern slot, window slot and layout with alternatives, `compose` picks among the options used least by the earlier items, never repeating the previous item's choice when another exists. The design's random draw breaks ties. Over a series, every option is used before any is used again: a slot with six patterns gives six different patterns to the first six items.

`spread` is on by default. With `spread: false` in the look, `compose` picks at random among all options except the previous item's choice.

## Stability of a series

A stored design stays as it is when items are added, removed or reordered, or their text changes: see [Composing](/guide/concepts#composing). A draft's design can change when the items before it change, because each design avoids the colours of the one before it and is spread against the choices before it. Storing the design keeps it.

## Stability under look changes

Each choice in a design is drawn from its own random stream, keyed by the item's id and the name of what is chosen: the base, the accents, each pattern slot, each window slot, each layout's alternatives, and the design's seed.

A stored design names its choices, and a change to the look leaves them as they are. Its drawings change where the look draws what it names differently, such as a changed pattern or layout, and it can't be drawn when it names something the look no longer has. `changes` lists such items and `refit` applies the change; see [Changing the look](/guide/collections#changing-the-look).

A stored design names its contrast colour too, so adding a colour to the palette changes no stored design's drawing. A design saved before 0.2 has no `contrast` and draws with the one derived from the palette, which an added colour can change, until `refit` stores the contrast it derives with the look it runs with.

For a draft, which is composed again at each run:

| look change | effect on a draft's design |
|---|---|
| a layout that uses no new slot | none |
| a layout with a new pattern slot, window slot or alternatives | the design gains that choice; its other choices are unchanged |
| a layout removed | the choices for slots no other layout uses are dropped; the rest are unchanged |
| a pattern added to or removed from a slot's choices, or `patterns`, `motifs`, `windows` changed | that slot's choice can change, and through the spread rule so can the same slot in later designs |
| palette colours, `loud`, `accents` or `rules` changed | colours can change |

## Changes between versions

A change to a pattern, a layout or the drawing code changes the output for existing designs. Stored designs store names, not geometry, so they stay valid; they just draw differently. A patch release never changes the output; a minor release may. To keep drawings identical, pin moquette's minor version, for example `~0.2.0`.
