# Designs and determinism

## Format

```ts
interface Design {
  base: string;                      // colour name
  accents: string[];                 // colour names, slots a, b, c …
  patterns: Record<string, string>;  // pattern slot → pattern ("dots", "tiles(triangle)")
  windows?: Record<string, string>;  // window slot → shape, for cutouts shaped by the design
  layouts?: Record<string, string>;  // layout → alternative, for layouts with alternatives
  variant: number;                   // integer seed for every other number
  contrast?: string;                 // pinned contrast colour
}
```

Every field is a name or an integer, so a design can be stored as JSON or YAML and drawn again. `gen.check(design)` throws if the design names anything the generator doesn't have.

## What determines the output

`draw(design, layout, w, h)` depends only on:

- the design;
- the generator's palette, patterns, motifs, windows and layouts;
- the layout name and size;
- the `id`, `params`, `content`, `text` and `minCell` options, and the generator's fonts.

The output doesn't depend on the time or on what else has been drawn. It is designed not to depend on the JavaScript engine either:

- **Seeded randomness:** a 32-bit seed (FNV-1a) feeds a mulberry32 generator. The seed for each random value is built from the design's `variant`, the slot, the node's path in the pattern, the cell's index and the option name. Changing one part of a pattern therefore doesn't change random values elsewhere.
- **Rounding:** coordinates are rounded to two decimal places, so tiny floating-point differences between engines almost never change the output.
- **Exact rotations:** right-angle rotations use exact values, not `Math.cos`.
- **Ordering:** no sorting depends on engine behaviour. Colour distances are exact integers, and shuffles use Fisher-Yates with the seeded generator.

**Limits.** `Math.sin`, `Math.cos`, `Math.tan`, `Math.hypot` and `**` are approximated by each engine, and the ECMAScript specification allows the results to differ in the last bit. Rounding hides such differences except when a coordinate falls exactly on a rounding boundary, which is rare but possible.

**Tested.** The test suite pins an SVG hash for every built-in pattern at several sizes, a hash of every example config's layouts drawn in full (layouts, borders, cutouts and text), and a snapshot of composed designs. CI runs it on Linux, macOS and Windows under Node, Bun and Deno, and compares the built-in patterns' hashes rendered in Chromium, Firefox and WebKit. Byte-identical output is guaranteed for those combinations; elsewhere it is very likely but not guaranteed.

## Spread

By default, for each pattern slot, window slot and layout with alternatives, `compose` picks among the options used least by the earlier items, never repeating the previous item's choice when another exists. The design's random draw breaks ties. Over a sequence, every option is used before any is used again: a slot with six patterns gives six different patterns to the first six items.

`spread` is on by default. With `spread: false` in the config, `compose` picks at random among all options except the previous item's choice.

## Stability of a sequence

`compose(items)` processes items in order. The design for item `n` depends only on items `0…n`, so:

- appending an item never changes earlier designs;
- changing or pinning item `n` can change designs after `n`, because each design avoids the colours of the one before it and is spread against the choices before it;
- to keep a design fixed whatever happens to earlier items, pin all of its fields.

## Stability under config changes

Each choice in a design is drawn from its own random stream, keyed by the item's seed and the name of what is chosen: the base, the accents, each pattern slot, each window slot, each layout's alternatives, and the variant.

| config change | effect on existing designs |
|---|---|
| a layout that uses no new slot | none |
| a layout with a new pattern slot, window slot or alternatives | the design gains that choice; its other choices are unchanged |
| a layout removed | the choices for slots no other layout uses are dropped; the rest are unchanged |
| a pattern added to or removed from a slot's choices, or `patterns`, `motifs`, `windows` changed | that slot's choice can change, and through the spread rule so can the same slot in later designs |
| palette colours, `loud`, `accents` or `rules` changed | colours can change |

Pinned fields are never changed.

## Changes between versions

A change to a pattern, a layout or the drawing code changes the output for existing designs. Saved designs store names, not geometry, so they stay valid; they just draw differently. The snapshot tests fail on any such change, and `npm run snapshot` records an intended one.
