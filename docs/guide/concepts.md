# Concepts

- A **[generator](#generator)** holds a look and its layouts. The **look** is what every item in a series shares: the palette, fonts, shapes and patterns.
- The **[palette](#palette-and-colour-slots)** holds the colours; patterns and layouts refer to them through **colour slots**.
- A **[shape](#shapes)** is a closed path in a unit box, built in or your own.
- A **[pattern](#patterns)** places shapes in a region, chosen by name.
- A **[layout](#layouts-and-slots)** divides a surface into regions and fills them through **pattern slots**.
- A **[design](#designs)** is one item's choices: its colours, a pattern for each slot, window shapes and a seed for everything else.
- **[Composing](#compose-and-draw)** makes a design for each item, with `compose`; **[drawing](#compose-and-draw)** renders a design into a layout, with `draw`.

## Generator

A generator is created by `createGenerator(config)`:

| config field | content |
|---|---|
| `palette` | the colours available |
| `motifs` | shapes that fill the motif of open patterns |
| `windows` | shapes a cutout may take (default: `motifs`, without `bar`, `arc`, `band` and `lens`) |
| `patterns` | the patterns designs may use: built-in names, or `{ name: true \| pattern \| { pattern, choice: false } }` to add patterns of your own (default: every built-in pattern the generator can draw, leaving out open patterns when there are no `motifs`, and patterns that need more accent slots than `accents`) |
| `layouts` | named layouts |
| `fonts` | fonts for text, by name, each loaded with `loadFont` |

Two generators with the same palette but different selections produce different looks. Optional fields: `slots`, `userShapes`, `accents`, `rules`, `spread`, and `sizes` (the size `draw` uses for a layout when neither its options nor the item give one; the CLI reads it too); any other key is refused (see [GeneratorConfig](/reference/api/interfaces/GeneratorConfig)).

## Palette and colour slots

The palette maps colour names to hex values. It may also list `loud` names and an `ink` colour.

Patterns and layouts never use colour names; they use **colour slots**:

| slot | meaning |
|---|---|
| `base` | the design's ground colour |
| `a`, `b`, `c` … | accents; their number is `config.accents` (default 3) |
| `contrast` | `design.contrast`: when composed, the remaining palette colour furthest from the base and accents |
| `ink` | `palette.ink`, for rules and outlines |
| fixed colours | each colour named in `palette.fixed`: the same on every design, and never chosen as a base or accent |
| `null` | draw nothing |

Each design assigns palette colours to the colour slots. See [Colour](/guide/colour).

## Shapes

A shape is a closed path in the unit box `[-.5, .5]²` made of straight lines and circular arcs. Because arcs stay circular under rotation, mirroring and uniform scaling, every shape transforms exactly. See the [Shape library](/reference/shapes) for the built-in set; `star(n,k)` and `polygon(n)` are parametric, and `config.userShapes` adds more.

## Patterns

A pattern is a tree of plain objects that places shapes in a region: lattices with symmetries, concentric copies, rays, rotated or sheared frames, subdivision and recursion. Settings can vary by cell index or by seeded randomness. See [Patterns](/guide/patterns).

Patterns are chosen by name. moquette has a library of built-in patterns ([Pattern library](/reference/patterns)), and `config.patterns` can add more. An **open** pattern uses the shape `'$motif'`, which is filled from `config.motifs`; the design records the filled name, for example `tiles(triangle)`.

## Layouts and slots

A layout is a tree of plain objects that divides a surface into regions. Each region is filled with a colour slot (`solid('base')`) or a **pattern slot** (`fill('primary')`). The library defines no surfaces of its own; spines, posters, cards, borders and favicons are all layouts written by the user. See [Layouts](/guide/layouts).

The generator's pattern slots are every slot its layouts fill. A design maps each slot to a pattern name, so every layout drawn from the same design shows the same patterns.

## Designs

A design records the choices for one item:

| field | content |
|---|---|
| `base` | colour name |
| `accents` | colour names, in slot order `a`, `b`, `c` … |
| `patterns` | pattern slot → pattern name |
| `windows` | window slot (e.g. `window`) → shape name, for cutouts shaped by the design |
| `layouts` | layout name → alternative name; only for layouts with alternatives |
| `seed` | integer that seeds every other number |
| `contrast` | colour name for the `contrast` slot |

For example, one release from the [records example](/examples/records):

```json
{
  "base": "burnt",
  "accents": ["denim", "chocolate", "pink"],
  "patterns": { "primary": "petals", "secondary": "grille", "grooves": "grooves" },
  "layouts": { "sleeve": "right" },
  "seed": 922094,
  "contrast": "sky"
}
```

A design is JSON-serialisable. Drawing it again with the same generator, layout and size gives the same SVG. See [Designs and determinism](/guide/designs).

## compose and draw

A series is composed as a sequence: each item's design depends only on the items before it.

- `compose(items)` returns one design per item. An item is `{ seed, pinned }`, or a bare string or number as its seed. Items are processed in order; each design depends only on the items before it, and pinned fields override generated ones; a pinned `patterns`, `windows` or `layouts` of `null`, `false` or `[]` pins nothing. `compose` refuses items without a seed, unknown keys in `pinned`, and pinned slots the generator doesn't have; a pinned alternative for a layout the generator doesn't have is dropped. Messages number items from 1.
- `draw(item, layout, options)` draws an item with its design, text, content and params, and returns `{ svg, anchors }`. The size is `options.size`, else the item's `sizes[layout]`, else the look's `sizes[layout]`. An item without a design is refused. See [Draw](/guide/getting-started#draw).

```js
import { readFileSync } from 'node:fs';
import { createGenerator, loadFont } from 'moquette';

const look = JSON.parse(readFileSync('records.json', 'utf8'));   // palette, fonts, patterns, layouts
look.fonts.anton = loadFont(readFileSync('fonts/Anton-Regular.ttf'));
const generator = createGenerator(look);

const { collection } = generator.compose([
  { id: 'second-shift', text: { title: 'Second Shift', artist: 'Clarice Odom' } },
  { id: 'for-auntie-lorna', text: { title: 'For Auntie Lorna', artist: 'Winston Abara Quintet' } },
]);
const { svg } = generator.draw(collection[1], 'sleeve');   // at the look's sizes.sleeve
```

From the command line, `moquette render records.json --items items.json -o out` does the same for every item and layout, loading the fonts named in the config, and writes `out/For-Auntie-Lorna-sleeve.svg` and so on. Each item in `items.json` can carry its own `text`. See [CLI](/guide/cli).

## Names and spelling

- Option names and values use British spelling; the American spelling is accepted too. Keys of pattern, layout and value nodes: `colour`/`color`, `ruleColour`/`ruleColor`. The palette's own key: `colours`/`colors`. Values: text's `align` `'centre'`/`'center'` and border's `join` `'mitre'`/`'miter'`. Names of layouts, alternatives, patterns, slots, colours, fixed colours, fonts, shapes, anchors and fields are used as given.
- A user shape or pattern may not have the name of a built-in shape or pattern. Its name uses letters, digits, `_`, `-` and `.`.
