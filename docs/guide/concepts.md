# Concepts

- A **look** is the aesthetic you define once: a palette, fonts, the patterns and shapes that may be used, and the layouts. In code it is a generator.
- A **design** is one item's record of choices within that look: its colours, patterns, shapes and a seed for everything else. `compose` makes designs; `draw` renders a design into a layout.

## Generator

A generator is created by `createGenerator(config)`:

| config field | content |
|---|---|
| `palette` | the colours available |
| `shapes` | shapes that fill the shape slot of open recipes |
| `outlines` | shapes a cutout may take (default: `shapes`, without `bar`, `arc`, `band` and `lens`) |
| `patterns` | the recipes designs may use (default: every recipe, leaving out open recipes when there are no `shapes`) |
| `layouts` | named layouts |

Two generators with the same palette but different selections produce different styles. Optional fields: `roles`, `recipes`, `userShapes`, `accents`, `rules` (see [GeneratorConfig](/reference/api/interfaces/GeneratorConfig)).

## Palette and colour roles

The palette maps colour names to hex values. It may also list `loud` names and an `ink` colour.

Patterns and layouts never use colour names; they use **colour roles**:

| role | meaning |
|---|---|
| `base` | the design's ground colour |
| `a`, `b`, `c` … | accents; their number is `config.accents` (default 3) |
| `contrast` | the remaining palette colour furthest from the base and accents |
| `ink` | `palette.ink`, for rules and outlines |
| `null` | draw nothing |

Each design assigns palette colours to the roles. See [Colour](/guide/colour).

## Shapes

A shape is a closed path in the unit box `[-.5, .5]²` made of straight lines and circular arcs. Because arcs stay circular under rotation, mirroring and uniform scaling, every shape transforms exactly. See [Shapes](/reference/shapes) for the built-in set; `star(n,k)` and `polygon(n)` are parametric, and `config.userShapes` adds more.

## Patterns and recipes

A pattern is a tree of plain objects that places shapes in a region: lattices with symmetries, concentric copies, rays, rotated or sheared frames, subdivision and recursion. Settings can vary by cell index or by seeded randomness. See [Patterns](/guide/patterns).

A **recipe** is a named pattern. The library ships a catalogue ([Recipes](/reference/recipes)), and `config.recipes` adds more. An **open** recipe uses the shape `'$shape'`, which is filled from `config.shapes`; the design records the filled name, for example `tiles(triangle)`.

## Layouts and roles

A layout is a tree of plain objects that divides a surface into regions. Each region is filled with a colour role (`solid('base')`) or a **pattern role** (`fill('primary')`). The library defines no surfaces of its own; spines, posters, cards, borders and favicons are all layouts written by the user. See [Layouts](/guide/layouts).

The generator's pattern roles are the union of the roles its layouts use. A design maps each role to a recipe, so every layout drawn from the same design shows the same patterns.

## Designs

A design records the choices for one item:

| field | content |
|---|---|
| `base` | colour name |
| `accents` | colour names, in role order `a`, `b`, `c` … |
| `patterns` | pattern role → recipe name |
| `shapes` | cutout shape role (e.g. `window`) → shape name |
| `layouts` | layout name → alternative name; only for layouts with alternatives |
| `variant` | integer that seeds every other number |

A design is JSON-serialisable. Drawing it again with the same generator, layout and size gives the same SVG. See [Designs and determinism](/guide/designs).

## compose and draw

- `compose(items)` returns one design per item. An item is `{ seed, pinned }`, or a bare string or number as its seed. Items are processed in order; each design depends only on the items before it, and pinned fields override generated ones. `compose` refuses items without a seed, unknown keys in `pinned`, and pinned roles the generator doesn't have.
- `draw(design, layout, width, height, options)` returns `{ svg, anchors }`.

## Names and spelling

- Option names and values use British spelling; the American spelling is accepted too. Keys: `colour`/`color`, `colours`/`colors`, `ruleColour`/`ruleColor`. Values: `'centre'`/`'center'`, `'mitre'`/`'miter'`. Giving both spellings of one key is an error.
- A user shape or recipe may not have the name of a built-in shape or recipe; `createGenerator` throws, naming the clash.
