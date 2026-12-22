---
description: Variants of a look, for a series of several kinds of item with colours, patterns and settings of their own.
---

# Variants

A series can hold several kinds of item that differ in colour and pattern but share layouts, shapes, fonts and sizes, such as a magazine's art, tools and research issues. A look gives each kind a variant: settings used in place of the look's own. An item names its variant.

```js
const magazine = createGenerator({
  palette: {
    colours: { pink: '#e8488a', red: '#d8322a', …, natural: '#e9dfc8', blush: '#f0d3cc' },
    loud: ['pink', 'red'],
    ink: '#1b1b1f',
    fixed: { paper: '#f4efe4', white: '#ffffff' },
  },
  accents: 2,
  rules: { minContrast: 2.2 },
  variants: {
    art: {
      accents: 3,
      palette: { colours: ['navy', 'red', …], loud: ['navy', 'red'], ink: '#17171b', fixed: { paper: '#f5efe2' } },
      rules: { minContrast: 1.25, rhythm: [1] },
    },
    tools: { palette: { colours: ['pink', 'yellow', …] } },
    research: { palette: { colours: ['natural', 'blush', …] }, slots: { field: ['cells', 'spots'] } },
  },
  defaultVariant: 'tools',
  layouts: { cover: over(solid('base'), byVariant({ art: artCover, research: fill('field') }, toolsCover)) },
});

magazine.draw({ id: 'aerial-history', variant: 'research', design }, 'cover', { size: [600, 800] });
```

`compose`, `options`, `choose`, `problems`, `changes`, `changesSince` and `refit` don't take a look with variants, and a look with variants can't have [fixed designs](/guide/layouts#fixed-designs): each is refused with an error.

## Settings

`look.variants` maps a variant's name to its settings. A variant can hold these, and any other key is refused:

| setting | in place of the look's |
|---|---|
| `accents` | the number of accents |
| `rules` | each [rule](/guide/colour#rules) the variant gives; the others are the look's |
| `patterns` | the list: names of the look's patterns |
| `slots` | the list of each slot the variant gives; the others are the look's |
| `palette.colours` | the list: names of the look's colours, each once, in the order used in composing |
| `palette.loud` | the list |
| `palette.ink` | the colour |
| `palette.fixed` | the value of each fixed colour the variant gives; the others are the look's |

- What a variant leaves out is the look's. The look's `loud`, and its list of patterns for a slot, lose the colours and patterns the variant leaves out.
- A variant can't add a colour, a pattern or a fixed colour, or give a colour of the palette another value.
- A variant's list of patterns limits what its slots can choose. A pattern the look names itself, through `ref` or [placed directly](/guide/layouts#a-pattern-placed-directly), is drawn in every variant, listed or not. A pattern with `choice: false` can't be listed.
- A variant can't be named `type` or `value`.

When the generator is made, each variant is checked as a look of its own, and an error names the variant:

- it has at least `accents + 3` colours;
- its layouts, and the patterns its slots can choose or its layouts place directly, use only the colour slots it has: `c` can stand in the cover of a variant with three accents when the others have two;
- each slot its layouts reach has a pattern to choose.

A pattern no variant can draw is checked with the highest number of accents. The look's own `accents`, `rules` and `palette` are checked only as part of each variant.

In [a look without a palette](/guide/concepts#a-look-without-a-palette), a variant's settings are neither checked nor read. Its name still counts, for `byVariant`.

## The item's variant

An item names its variant in `variant`; `null` counts as none. `defaultVariant` is the variant of an item that names none, and isn't written to the item. Without it, `draw` and `geometry` refuse such an item. They also refuse an item that names a variant the look doesn't have:

```js
magazine.draw({ id: 'new-post', design }, 'cover');
// without defaultVariant: item "new-post" names no variant, and the look has no defaultVariant; the variants are art, tools, research
```

`draw` and `geometry` have no `variant` option: `draw({ ...item, variant: 'art' }, 'cover')` draws an item in another variant. A design never holds its variant. A design whose `variant` is a string is refused (in moquette 0.1, `variant` was the name of the seed, a number).

`check`, `colours` and `textColour` take a design without its item, so they take the variant as an option, by default `defaultVariant`:

```js
magazine.check(design, { variant: 'research' });
magazine.colours(design, { variant: 'research' });
magazine.textColour(design, { on: 'base', variant: 'research' });
```

A design fits a variant when its base, accents and contrast are the variant's colours, it has the variant's number of accents, and its patterns are allowed for the slots the variant reaches. A pattern it holds for any other slot isn't read.

A look without variants doesn't read an item's `variant`, or the `variant` option. In any look, the three calls refuse an option they don't have; `check` and `colours` ignore a second argument that isn't an object, so `designs.map(gen.check)` runs.

## Drawing by variant

`byVariant(values, otherwise)` gives the entry of the table `values` for the item's variant, else `otherwise`. In JSON it is `{ "value": "byVariant", "values": { … }, "otherwise": … }`.

```js
over(solid('base'), byVariant({ art: artCover, research: fill('field') }, toolsCover))
solid(byVariant({ art: 'c' }, 'b'))
border({ slot: 'trim', thickness: 8, when: byVariant({ research: false }, true) })
fill({ pattern: byVariant({ art: 'stripes' }, 'waves') })
cutout({ shape: byVariant({ art: 'square' }, 'circle'), size: byVariant({ art: [1, .5] }, .8) })
```

- It can be used wherever [`lookup`](/guide/layouts#choosing-by-an-item-s-params) can, in layouts, patterns and [built shapes](/reference/shapes#built-shapes), with the entries a lookup can have: a value, a value node or another table, or in place of a child, a node.
- Without `otherwise`, the table needs an entry for every variant. A key that isn't a variant is refused, and so is `byVariant` in a look without variants.
- Only the entry for the item's variant is reached, also under `pick`, `cycle` or another value that differs from cell to cell.
- `lookup` reads the item's params, not its variant.

## Reads, geometry and ids

- `gen.reads[layout]` covers every variant, and `gen.reads[layout].variants` gives what the layout reads in each, as `{ text, content, params }` ([What a layout reads](/guide/layouts#what-a-layout-reads)).
- `gen.vocabulary.variants` lists the variants. The other lists cover every variant.
- In `geometry`, a node `byVariant` chooses has a path through its `values` and the variant, or through `otherwise`: `['layouts', 'cover', 'children', 1, 'values', 'art']`.
- The SVG ids `draw` gives by default also depend on the item's variant, since one design can draw differently in two. Naming the default variant gives the same ids as naming none. Adding variants to a look changes its default ids.
