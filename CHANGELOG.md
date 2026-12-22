# Changelog

## Versioning

moquette follows semantic versioning, with one addition for rendered output, which users save and compare:

- **0.x:** a minor version (0.1 → 0.2) may change rendered SVG, composed designs or the API. A patch version (0.1.0 → 0.1.1) never changes rendered SVG or composed designs.
- **1.0 and later:** a change to rendered SVG or composed designs is a major version.
- Upgrading the pinned font reader (opentype.js) can change how text renders, so it follows the same rule.
- `moquette/unstable` may change in any 0.x release, including a patch.

The snapshot tests (`test/catalogue.snapshot.json`, `test/draw.snapshot.json`) pin rendered output; a release that changes them says so here.

## 0.4.0 - 2026-12-22

No change to composed designs. Rendered SVG is the same as 0.3.0's, ids included, except for images, for what the CLI draws in place of missing fields, for a `ref` drawn inside a `ref` to another pattern, and for drawings in which 0.3.0 repeated an id: see the image, placeholder, `ref` and id lines. `test/draw.snapshot.json` adds `records/picture` and `records/disc-framed`, and changes every other entry but `indigo/favicon` and `geometric/favicon`, because the tests now draw items with other text and params, which the default ids hash; 0.3.0 draws the same SVG for those items. `test/catalogue.snapshot.json` is unchanged. To upgrade a look, see [From 0.3 to 0.4](https://scatteredink.github.io/moquette/guide/designs#from-0-3-to-0-4).

### Changed

- **Breaking:** Refuse in `draw` an item without the text or a param its layout needs; 0.3 left missing text out, and needed a param only when the drawing used its value. `optional: true` on a text node draws nothing for missing text. `moquette render` and `gallery` list every such item and write nothing ([#154](https://github.com/ScatteredInk/moquette/pull/154))
- **Breaking:** Show an image only in the cutouts whose `content` names it; 0.3 showed it in every cutout whose child fills the slot of that name. `moquette draw --content <name>=<url>` takes the same name ([#154](https://github.com/ScatteredInk/moquette/pull/154))
- **Breaking:** Read an image path beside the collection through `draw`'s new option `images`, and refuse a path with a `..` segment or a `\`; `draw` throws for a path without `images`, where 0.3 wrote the path into the SVG. The CLI reads the file, a PNG, JPEG or GIF, and writes it into the SVG ([#174](https://github.com/ScatteredInk/moquette/pull/174))
- **Breaking:** Return `{ fixed, items }` from `changes` in place of a list. Each entry of `items` has the lists `layouts`, `errors`, `unsized` and `problems`, and an item with problems is listed even when its drawings are equal ([#154](https://github.com/ScatteredInk/moquette/pull/154), [#173](https://github.com/ScatteredInk/moquette/pull/173), [#193](https://github.com/ScatteredInk/moquette/pull/193))
- **Breaking:** Refuse a second argument to `createGenerator` that isn't its options, as `looks.map(createGenerator)` gives ([#159](https://github.com/ScatteredInk/moquette/pull/159))
- **Breaking:** Refuse items with fields no layout reads in `moquette render --strict` and `gallery --strict`; without `--strict`, list the fields on stderr ([#154](https://github.com/ScatteredInk/moquette/pull/154))
- **Breaking:** Make `base`, `accents` and `patterns` optional in the type `Design`, and `palette` in `GeneratorConfig`; type an image in an item's `content` as `string | ImagePart` ([#155](https://github.com/ScatteredInk/moquette/pull/155), [#175](https://github.com/ScatteredInk/moquette/pull/175))
- Draw placeholders for missing text and images in `moquette draw --design`, in `render` and `gallery` with ids as arguments, and in `gallery` without items; 0.3 left them out ([#154](https://github.com/ScatteredInk/moquette/pull/154))

### Added

- Add `gen.reads`, the fields each layout reads from an item, and `gen.problems(item)`, the item's missing, unmatched and unread fields ([#154](https://github.com/ScatteredInk/moquette/pull/154), [#162](https://github.com/ScatteredInk/moquette/pull/162))
- Add `placeholders` to `draw`, to draw an item without its required text or images and return them as `problems` ([#154](https://github.com/ScatteredInk/moquette/pull/154))
- Add `gen.geometry(item, layout, options)`, the boxes, text lines and outlines a layout places, without drawing ([#155](https://github.com/ScatteredInk/moquette/pull/155))
- Accept a look without a `palette`, for `compose` and `geometry`, and a design that holds only layout choices, which `compose` keeps ([#155](https://github.com/ScatteredInk/moquette/pull/155))
- Add `gen.colours(design)`, the hex value of each colour slot, and `gen.textColour(design, options)`, the colour a text node draws in ([#156](https://github.com/ScatteredInk/moquette/pull/156))
- Add the size `'auto'` to `split`, the length a part's text needs, and `min`, the least another part gives way to ([#157](https://github.com/ScatteredInk/moquette/pull/157))
- Add `paintText` to `draw`, to leave the text out of the SVG ([#157](https://github.com/ScatteredInk/moquette/pull/157))
- Add `changesSince`, to list the stored items a previous version of moquette draws differently; `moquette` in a look, the version its designs were approved under, which `createGenerator` checks unless given `upgrading: true`; and `version`, the installed version ([#159](https://github.com/ScatteredInk/moquette/pull/159), [#193](https://github.com/ScatteredInk/moquette/pull/193))
- Add `lookup(name, values, otherwise)`, to choose a value or a node by one of the item's params ([#162](https://github.com/ScatteredInk/moquette/pull/162))
- Accept pattern and layout nodes in every region of a pattern, including a child in `shape` and `rays`; any layout node as a cutout's child; and a value as `ref`'s name ([#164](https://github.com/ScatteredInk/moquette/pull/164))
- Accept a shape built from other shapes, `{ parts }`, in `userShapes` ([#165](https://github.com/ScatteredInk/moquette/pull/165))
- Add `fixed` to a look, the design a layout is drawn with on every item ([#173](https://github.com/ScatteredInk/moquette/pull/173))
- Accept an image `{ src, show }` in `content`, to show one part of it ([#175](https://github.com/ScatteredInk/moquette/pull/175))
- Add `moquette changes`, to list the items a new config or, with `--since`, a new version draws differently, and `moquette refit`, to apply a new config ([#176](https://github.com/ScatteredInk/moquette/pull/176), [#193](https://github.com/ScatteredInk/moquette/pull/193))
- Add `--strict` to `moquette draw`, to refuse an item with fields no layout reads ([#154](https://github.com/ScatteredInk/moquette/pull/154))
- Add a type for each kind of node in its JSON form, such as `ShapeNode` and `TextNode`, and the types `PaletteColours` and `UserShapes`; the constructors' optional options accept `undefined` ([#180](https://github.com/ScatteredInk/moquette/pull/180))

### Fixed

- Keep the ids in a drawing unique: in long strips and in patterns with `clip: true`, two could be equal, and a clip or a reused cell drew the wrong element ([#192](https://github.com/ScatteredInk/moquette/pull/192))
- Count a `ref`'s `depth` by the refs that drew the same pattern, not every enclosing `ref`: a `ref` inside a `ref` to another pattern could draw nothing. Patterns that refer to each other nest deeper ([#170](https://github.com/ScatteredInk/moquette/pull/170))

## 0.3.0 - 2026-12-05

No change to rendered SVG or composed designs.

### Changed

- **Breaking:** `draw` refuses an option it doesn't have, naming it, as `compose`, `options`, `choose` and `changes` do; it was ignored ([#145](https://github.com/ScatteredInk/moquette/pull/145))

### Added

- Add `toPng(svg, options)`, the PNG file of an SVG, drawn by resvg; the same SVG and options give the same bytes in Node, Bun, Deno and browsers. Adds the dependency `@resvg/resvg-wasm` ([#148](https://github.com/ScatteredInk/moquette/pull/148))

## 0.2.1 - 2026-12-05

No change to rendered SVG or composed designs.

### Fixed

- Read a stored design's `contrast` of `null` as absent: `refit` stores the contrast it derives. `check` refuses a `contrast` of `""`, which `draw` already refused ([#144](https://github.com/ScatteredInk/moquette/pull/144))
- Read `moquette draw --design` text starting with `[` as inline JSON, so a list gives the "one design, not a list" error rather than `ENOENT` ([#140](https://github.com/ScatteredInk/moquette/pull/140))
- Make `moquette compose`, `render` and `gallery` refuse an `--items` file that holds no items, naming the file; `gallery` drew sample drafts ([#142](https://github.com/ScatteredInk/moquette/pull/142))

## 0.2.0 - 2026-12-05

Composed designs and rendered SVG change: see the contrast, base cycle, `shippo` and `edge` lines. `test/catalogue.snapshot.json` changes for `shippo`; `test/draw.snapshot.json` changes for the default SVG ids of newly composed designs, which now store `contrast`.

### Changed

- **Breaking:** `compose(collection)` takes a collection of items, each with an `id`, and returns `{ collection, added }`; 0.1's `compose(items)` with seeds and pinned fields is removed. A number seed becomes a string id and gives the same design ([#55](https://github.com/ScatteredInk/moquette/pull/55))
- **Breaking:** `draw(item, layout, options)` replaces `draw(design, layout, width, height)`. The size comes from `options.size`, the item's `sizes` or the look's `sizes` ([#85](https://github.com/ScatteredInk/moquette/pull/85))
- **Breaking:** rename a design's `variant` to `seed`. Designs saved by 0.1 still read and draw the same ([#83](https://github.com/ScatteredInk/moquette/pull/83))
- **Breaking:** the CLI keeps a series in one collection file. `compose` writes designs into it; `render` and `gallery` never write it; `draw --seed` is removed in favour of `draw --items <file> --item <id>`; `render` no longer writes `designs.json` ([#91](https://github.com/ScatteredInk/moquette/pull/91))
- **Breaking:** `check` refuses a design whose `contrast` is its base or one of its accents ([#86](https://github.com/ScatteredInk/moquette/pull/86))
- **Breaking:** `createGenerator` refuses a value that counts by a counter its context doesn't provide, such as `cycle` in a layout; it was read as 0 ([#94](https://github.com/ScatteredInk/moquette/pull/94))
- Store each design's contrast colour as `contrast`, so adding a colour to the palette no longer changes how stored designs draw. Designs stored without it draw as before ([#96](https://github.com/ScatteredInk/moquette/pull/96))
- Compose items after stored designs as one call would: a stored design's base now moves the base cycle ([#52](https://github.com/ScatteredInk/moquette/pull/52))
- Accept a design that lacks a slot the look has; `draw` fills the slot from the design's `seed` ([#89](https://github.com/ScatteredInk/moquette/pull/89))
- Draw the `shippo` pattern and `lens` shape with exact √2, very slightly larger ([#90](https://github.com/ScatteredInk/moquette/pull/90))
- Write no rect for an `edge` with no thickness ([#88](https://github.com/ScatteredInk/moquette/pull/88))

### Added

- Add `checkCollection`, `parseCollection` and `formatCollection` to check, read and write a collection ([#55](https://github.com/ScatteredInk/moquette/pull/55))
- Add `options` and `choose`, to list design options for an item and store the one chosen ([#86](https://github.com/ScatteredInk/moquette/pull/86))
- Add `changes` and `refit`, to list the items a change to the look would redraw and apply it ([#89](https://github.com/ScatteredInk/moquette/pull/89))
- Add `--strict` to `moquette render` and `gallery`, to refuse items without designs ([#91](https://github.com/ScatteredInk/moquette/pull/91))

## 0.1.1 - 2026-12-01

No change to rendered SVG or composed designs.

- A line's `dash: 0` is read as no dash, like `null` and `false`. `''` and `true` are still refused.
- An item's pinned `patterns`, `windows` or `layouts` of `false` or `[]` pins nothing, like `null`.
- The published types are now generated with TypeScript 6, so optional properties accept `undefined` (`ink?: string | undefined`).

## 0.1.0 - 2026-11-30

First release.

- `createGenerator(config)` builds a generator from a palette, fonts, shapes, patterns and layouts. `compose(items)` gives each item a design (its colours, patterns, window shapes and a variant); `draw(design, layout, width, height)` renders it as SVG.
- Designs are composed oldest first: appending an item never changes earlier designs, and each choice draws from its own seeded stream, so adding a slot or layout leaves existing choices unchanged. Pinned fields always win.
- Patterns are plain data built from a grammar: lattices with symmetries, concentric and radial construction, recursion, and values that vary by cell or by seed. A built-in catalogue of patterns; user patterns and shapes.
- Layouts: `split`, `fill`, `solid`, `over`, `edge`, `cutout` (with images, optionally in duotone), `panels`, `border`, `anchor`, `box`, `text`.
- Text in the user's own fonts (TrueType, OpenType, WOFF, variable fonts at a chosen instance), drawn as outlines.
- Configs are validated when a generator is made; errors name the path of the problem.
- The `moquette` CLI: `init`, `vocabulary`, `compose`, `draw`, `render`, `gallery`.
- Layout alternatives, like patterns and window shapes, never repeat the previous item's choice when another exists.
- A drawing's default SVG id prefix holds the layout's name, the size and a hash of everything else it was drawn from, so two different drawings from one generator never share ids on a page.
