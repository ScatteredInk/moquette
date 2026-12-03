# Changelog

## Versioning

moquette follows semantic versioning, with one addition for rendered output, which users save and compare:

- **0.x:** a minor version (0.1 → 0.2) may change rendered SVG, composed designs or the API. A patch version (0.1.0 → 0.1.1) never changes rendered SVG or composed designs.
- **1.0 and later:** a change to rendered SVG or composed designs is a major version.
- Upgrading the pinned font reader (opentype.js) can change how text renders, so it follows the same rule.
- `moquette/unstable` may change in any 0.x release, including a patch.

The snapshot tests (`test/catalogue.snapshot.json`, `test/draw.snapshot.json`) pin rendered output; a release that changes them says so here.

## Unreleased

Breaking: a generator's `compose` takes a collection of items, each named by an `id`, and returns the collection with a design for every item that had none.

Composed designs change when items are composed after stored designs.

- A stored design whose base has already been used now resets the record of used bases, as a drawn base does. Composing items after the stored designs of earlier items now gives the same designs as composing all the items in one call; before, the designs differed once every base of one kind (loud or quiet) had been used. Items composed with no stored design before them are unchanged.
- Rendered SVG changes: an `edge` whose thickness is 0 or less writes no rect; before, it wrote one with a width or height of 0.
- Rendered SVG changes: the built-in `lens` shape and `shippo` pattern use √2 exactly (`Math.SQRT1_2`, `Math.SQRT2`) in place of `.7071` and `1.414`, so shippo's circles and lenses are drawn very slightly larger (at a 300 px cell, the circles by 0.06 px across).
- Breaking: a generator's `compose(items)`, which took seeds or `{ seed, pinned }` items and returned a list of designs, is removed. `compose(collection, { strict })` takes a collection: a list of items in the series' order, each `{ id, text, content, params, sizes, data, design }`. It gives every item without a design one, composed after the items before it, returns `{ collection, added }` (a new collection, and the ids of the items given designs), and reads only each item's `id` and `design`. It checks every stored design against the generator, wherever the design is in the collection. It refuses a collection that isn't a list, an item that isn't an object (including a hole in the list), an unknown key, a missing, empty or repeated id, and a design that isn't an object; it doesn't check the values of `text`, `content`, `params` and `sizes`. An optional field given as `null` counts as absent, so `design: null` is an item without a design. For the same ids, items without designs get the designs `compose(items)` gave. An item with `seed` or `pinned`, or given as a seed alone, is refused. With `strict: true`, an item without a design is an error and nothing is composed.
- A 0.1 seed that was a number becomes a string id: the seed `3` is the id `"3"`, which gives the same design.
- `checkCollection`, `parseCollection` and `formatCollection` check a collection's shape, including the values of `text`, `content`, `params` and `sizes`, read it from JSON, and write it as JSON with one item per line, leaving out fields given as `null`. The type `Item` is now an item of a collection; `Collection`, `ComposeOptions` and `ComposeResult` are added.
- The CLI's commands and items files are unchanged.
- Breaking: a design's `variant`, the whole number that seeds every detail the design doesn't name, is renamed `seed`. `compose` and the CLI write `seed`, with the numbers 0.1 composed; the design's other fields are unchanged, and it draws the same SVG. The type `Design` has `seed` in place of `variant`.
- Designs saved by 0.1, with `variant`, still read: a design with a whole-number `variant` and no `seed` is read as having that seed by `check`, `draw` and `compose`, and in pinned fields. `compose` and `formatCollection` return such a design unchanged. A design with both `seed` and `variant` is refused.
- Breaking: a generator's `draw(design, layout, width, height, options)` is removed. `draw(item, layout, options)` draws an item of a collection with its design, `text`, `content`, `params` and `sizes`, and returns `{ svg, anchors }` as before. An item without a design is refused, naming the item: `draw` doesn't compose. A design passed in place of an item, or a width and height in place of the options, is refused with a message saying so. The item's shape is checked as `compose` checks it, and the values of its `text`, `content`, `params` and `sizes` as `checkCollection` checks them. `text`, `content` and `params` in the options are laid over the item's field by field, for that drawing only; a field given as `null` is left out of the drawing. The item is unchanged. The options `id`, `inner`, `preserveAspectRatio` and `minCell` are unchanged, and for the same values the SVG is the same as 0.1's `draw`.
- `draw` takes the size from its new option `size` (`[width, height]`), else the item's `sizes[layout]`, else the look's `sizes[layout]`; with none, it throws, naming the item and the layout. The look's `sizes`, until now read only by the CLI, is read by `draw`.
- A generator's `options(collection, id, { count, roll, keep, current, at })` returns up to `count` (default 6) distinct designs for one item, each composed after the items before it with this generator, as `compose` composes an item in that place; drafts before the item count as the designs `compose` gives them. Nothing is stored. The same arguments give the same designs; another `roll` (a whole number, default 0) gives others. `keep` lists parts that are the same in every design: `colours` (base, accents and contrast), `patterns`, `windows`, `layouts` and `seed`; they are taken from `current` if it is given (a design not stored yet, which must pass `check`), else from the item's stored design, and with neither the call throws, naming the item. An id not in the collection is a new item: its designs are composed after the whole collection, or before place `at`. `at` for an item in the collection is refused. Fewer than `count` designs are returned when no more distinct ones are found. Every stored design is checked, as `compose` checks it. The types `OptionsOptions` and `DesignPart` are added.
- A generator's `choose(collection, id, design, { at })` returns a new collection with `design` stored on the item; every other item, and every other field of the item, is unchanged, and the collection given isn't changed. A new id is added as `{ id, design }` at place `at`, the end by default. A design that fails `check` is refused, naming the item. The type `ChooseOptions` is added.
- Breaking: `check` refuses a design whose `contrast` is its base or one of its accents. `compose` and `draw`, which check every stored design, refuse such a design, naming the item, and so do `choose` and `options` (for `current`). A pinned contrast that is also a pinned accent is refused.
- Breaking: `check` accepts a design that lacks a pattern slot or window slot the generator has, such as one the look gained after the design was stored; before, it refused it. `draw` fills the missing choice from the design's `seed` alone, so it is the same whatever items surround the design, and layouts that don't use the slot draw as before. `compose` and `options` use the filled choice when the design is context for the items after it.
- A generator's `changes(collection, next, { sizes })` lists the stored items whose drawings `next`, a generator with a changed look, would change: `{ id, layouts }`, with the layouts whose drawings differ, for each. A layout `next` doesn't have counts as a change. An item either generator can't draw is listed as `{ id, error }`, the error beginning "the current look" or "the new look" and giving the reason. Each item is drawn with both generators in every layout of the generator, with one fixed SVG id prefix (SVG ids aren't compared). Each generator draws it at the size it resolves, the item's `sizes[layout]`, else its own look's `sizes[layout]`, so a change to the look's sizes is listed, and a layout `next` has no size for counts as a change. Both also draw it at every size the option `sizes` (layout → list of `[width, height]`) adds. The cost is two drawings per item, layout and size. A layout the generator has no size for, with none added, isn't compared, and is listed in the item's `unsized`. Drafts are skipped. Nothing is changed. The types `ChangesOptions` and `LookChange` are added.
- A generator's `refit(collection)` applies a look change and returns `{ collection, renewed }`. Every stored design the generator can draw is kept, with the choices `draw` fills in for slots it lacks stored on it, so it draws as before. Every stored design it can't draw (the items `changes` lists with an error) is given a new design, composed in its place after the items before it, keeping every choice of the old design the generator accepts: its seed, each layout's alternative, each window slot's shape, each pattern slot's pattern, its base and contrast, and each accent in its place. Only the others are chosen again: removing a pattern renews only the slots that used it, and removing a colour only the base or accent that was that colour; `renewed` lists those items' ids. Drafts and every other field are unchanged, and the collection given isn't changed. When `changes` lists nothing, nothing is renewed, and the collection returned is equal to the one given apart from stored filled-in choices. The type `RefitResult` is added.

## 0.1.1

No change to rendered SVG or composed designs.

- A line's `dash: 0` is read as no dash, like `null` and `false`. `''` and `true` are still refused.
- An item's pinned `patterns`, `windows` or `layouts` of `false` or `[]` pins nothing, like `null`.
- The published types are now generated with TypeScript 6, so optional properties accept `undefined` (`ink?: string | undefined`).

## 0.1.0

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
