# Looks and determinism

## Format

```ts
interface Look {
  base: string;                      // colour name
  accents: string[];                 // colour names, roles a, b, c …
  patterns: Record<string, string>;  // pattern role → recipe ("dots", "tiles(triangle)")
  shapes?: Record<string, string>;   // cutout shape role → shape
  layouts?: Record<string, string>;  // layout → alternative, for layouts with alternatives
  variant: number;                   // integer seed for every other number
  contrast?: string;                 // pinned contrast colour
}
```

Every field is a name or an integer, so a look can be stored as JSON or YAML and drawn again. `gen.check(look)` throws if the look names anything the generator doesn't have.

## What determines the output

`draw(look, layout, w, h)` depends only on:

- the look;
- the generator's palette, recipes, shapes and layouts;
- the layout name and size;
- the `id` and `params` options.

The output doesn't depend on the JavaScript engine, the time, or what else has been drawn. Four things make this hold:

- **Seeded randomness:** a 32-bit seed (FNV-1a) feeds a mulberry32 generator. The seed for each random value is built from the look's `variant`, the role, the node's path in the pattern, the cell's index and the option name. Changing one part of a pattern therefore doesn't change random values elsewhere.
- **Rounding:** coordinates are rounded to two decimal places, so tiny floating-point differences between engines don't change the output.
- **Exact rotations:** right-angle rotations use exact values, not `Math.cos`.
- **Ordering:** no sorting depends on engine behaviour. Shuffles use Fisher-Yates with the seeded generator.

The test suite pins an SVG hash for every recipe at four sizes, and a snapshot of composed looks. It runs under Node, Bun and Deno, and all three must produce the same hashes.

## Spread

By default, for each pattern role, shape role and layout with alternatives, `compose` picks among the options used least by the earlier items, never repeating the previous item's choice when another exists. The look's random draw breaks ties. Over a sequence, every option is used before any is used again: a role with six patterns gives six different patterns to the first six items.

`spread` is on by default. With `spread: false` in the config, `compose` picks at random among all options except the previous item's choice.

## Stability of a sequence

`compose(items)` processes items in order. The look for item `n` depends only on items `0…n`, so:

- appending an item never changes earlier looks;
- changing or pinning item `n` can change looks after `n`, because each look avoids the colours of the one before it and is spread against the choices before it;
- to keep a look fixed whatever happens to earlier items, pin all of its fields.

## Stability under config changes

Each choice in a look is drawn from its own random stream, keyed by the item's seed and the name of what is chosen: the base, the accents, each pattern role, each shape role, each layout's alternatives, and the variant.

| config change | effect on existing looks |
|---|---|
| a layout that uses no new role | none |
| a layout with a new pattern role, shape role or alternatives | the look gains that choice; its other choices are unchanged |
| a layout removed | the choices for roles no other layout uses are dropped; the rest are unchanged |
| a recipe added to or removed from a role's choices, or `patterns`, `shapes`, `outlines` changed | that role's choice can change, and through the spread rule so can the same role in later looks |
| palette colours, `loud`, `accents` or `rules` changed | colours can change |

Pinned fields are never changed.

## Changes between versions

A change to a recipe, a layout or the drawing code changes the output for existing looks. Saved looks store names, not geometry, so they stay valid; they just draw differently. The recipe snapshot test fails on any such change, and `npm run snapshot` records an intended one.
