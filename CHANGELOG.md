# Changelog

## Versioning

moquette follows semantic versioning, with one addition for rendered output, which users save and compare:

- **0.x:** a minor version (0.1 → 0.2) may change rendered SVG, composed designs or the API. A patch version (0.1.0 → 0.1.1) never changes rendered SVG or composed designs.
- **1.0 and later:** a change to rendered SVG or composed designs is a major version.
- Upgrading the pinned font reader (opentype.js) can change how text renders, so it follows the same rule.
- `moquette/unstable` may change in any 0.x release, including a patch.

The snapshot tests (`test/catalogue.snapshot.json`, `test/draw.snapshot.json`) pin rendered output; a release that changes them says so here.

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
