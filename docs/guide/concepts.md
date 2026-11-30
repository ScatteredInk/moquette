# Concepts

## Generator

A generator is created by `createGenerator(config)` from five things:

| config field | content |
|---|---|
| `palette` | the colours available |
| `shapes` | shapes that fill the shape slot of open recipes |
| `outlines` | shapes a cutout may take (default: `shapes`) |
| `patterns` | the recipes looks may use (default: all built-in recipes) |
| `layouts` | named layouts |

Two generators with the same palette but different selections produce different styles. Optional fields: `roles`, `recipes`, `userShapes`, `accents`, `rules` (see [GeneratorConfig](/reference/api/interfaces/GeneratorConfig)).

## Palette and colour roles

The palette maps colour names to hex values. It may also list `loud` names and an `ink` colour.

Patterns and layouts never use colour names; they use **colour roles**:

| role | meaning |
|---|---|
| `base` | the look's ground colour |
| `a`, `b`, `c` … | accents; their number is `config.accents` (default 3) |
| `contrast` | the remaining palette colour furthest from the base and accents |
| `ink` | `palette.ink`, for rules and outlines |
| `null` | draw nothing |

Each look assigns palette colours to the roles. See [Colour](/guide/colour).

## Shapes

A shape is a closed path in the unit box `[-.5, .5]²` made of straight lines and circular arcs. Because arcs stay circular under rotation, mirroring and uniform scaling, every shape transforms exactly. See [Shapes](/reference/shapes) for the built-in set; `star(n,k)` and `polygon(n)` are parametric, and `config.userShapes` adds more.

## Patterns and recipes

A pattern is a tree of plain objects that places shapes in a region: lattices with symmetries, concentric copies, rays, rotated or sheared frames, subdivision and recursion. Settings can vary by cell index or by seeded randomness. See [Patterns](/guide/patterns).

A **recipe** is a named pattern. The library ships a catalogue ([Recipes](/reference/recipes)), and `config.recipes` adds more. An **open** recipe uses the shape `'$shape'`, which is filled from `config.shapes`; the look records the filled name, for example `tiles(triangle)`.

## Layouts and roles

A layout is a tree of plain objects that divides a surface into regions. Each region is filled with a colour role (`solid('base')`) or a **pattern role** (`fill('primary')`). The library defines no surfaces of its own; spines, posters, cards, borders and favicons are all layouts written by the user. See [Layouts](/guide/layouts).

The generator's pattern roles are the union of the roles its layouts use. A look maps each role to a recipe, so every layout drawn from the same look shows the same patterns.

## Looks

A look records the choices for one item:

| field | content |
|---|---|
| `base` | colour name |
| `accents` | colour names, in role order `a`, `b`, `c` … |
| `patterns` | pattern role → recipe name |
| `shapes` | cutout shape role (e.g. `window`) → shape name |
| `layouts` | layout name → alternative name; only for layouts with alternatives |
| `variant` | integer that seeds every other number |

A look is JSON-serialisable. Drawing it again with the same generator, layout and size gives the same SVG. See [Looks and determinism](/guide/looks).

## compose and draw

- `compose(items)` returns one look per item. An item is `{ seed, pinned }`, or a bare string or number as its seed. Items are processed in order; each look depends only on the items before it, and pinned fields override generated ones. `compose` refuses items without a seed, unknown keys in `pinned`, and pinned roles the generator doesn't have.
- `draw(look, layout, width, height, options)` returns `{ svg, anchors }`.
