---
description: Named choices of a look, whose values each design records and layouts, patterns and shapes read.
---

# Named choices

A look can name a choice and list its values, such as six ways of using the inks. Each design holds one value of it, and layouts, patterns and built shapes read that value with `byChoice`, so everything that reads one choice agrees.

```js
const magazine = createGenerator({
  …,
  choices: {
    treatment: ['mono', 'duo', 'paper'],
    geometry: ['now', 'apart', 'overlap'],
  },
  patterns: {
    colony: layers(ground('base'), repeat({ lattice: 'square', across: 4 }, layers(
      shape('circle', { strokeWidth: .05,
        colour: byChoice('treatment', { mono: 'a', duo: 'a', paper: 'ink' }) }),
      shape('circle', {
        colour: byChoice('treatment', { mono: 'a', duo: 'b', paper: 'paper' }),
        size: byChoice('geometry', { now: range(.32, .58), apart: range(.2, .47), overlap: range(.32, .75) }) }),
    ))),
  },
  layouts: { cover: fill('field') },
});

const { collection } = magazine.compose([{ id: 'aerial-history' }, { id: 'open-data' }]);
collection[0].design.choices;                             // { treatment: 'duo', geometry: 'overlap' }, for example
magazine.draw(collection[0], 'cover', { size: [600, 800] });
```

## The look's choices

`look.choices` maps a choice's name to the list of its values.

- A choice has at least one value, and each once.
- Values are text. A `byChoice` table turns them into numbers, slots or nodes.
- A choice's name uses letters, digits, `_`, `-` and `.`. A value can't be `type` or `value`.

## Drawing by choice

`byChoice(name, values, otherwise)` gives the entry of the table `values` for the value the design holds, else `otherwise`. `byChoice(name)` gives the value itself. In JSON it is `{ "value": "byChoice", "name": …, "values": { … }, "otherwise": … }`.

```js
over(solid('base'), byChoice('treatment', { paper: solid('paper') }, fill('field')))
edge({ side: 'left', colour: 'a', when: byChoice('strip', { side: true }, false) })
fill({ pattern: byChoice('texture') })                    // choices: { texture: ['stripes', 'dots'] }
cutout({ shape: byChoice('form'), size: .6, colour: 'a' }) // choices: { form: ['drop', 'triangle'] }
```

- It can be used wherever [`lookup`](/guide/layouts#choosing-by-an-item-s-params) can, in layouts, patterns and [built shapes](/reference/shapes#built-shapes), with the entries a lookup can have: a value, a value node or another table, or in place of a child, a node.
- Without `otherwise`, the table needs an entry for every value of the choice. A choice the look doesn't have is refused, and so is a key that isn't one of the choice's values. `byChoice(name)` takes no `otherwise`.
- Every value is checked when the generator is made: each shape, pattern, colour slot and option it can give.
- Only the entry for the design's value is reached, also under `pick`, `cycle` or another value that differs from cell to cell.
- Random values are keyed by the place of the `byChoice`, not by the entry: a `range` gives the same draw whichever entry it is in, and changing one choice changes no other detail of the drawing.

## Sharing a choice

Two shapes that read one choice have the same form, and each keeps its own random values. Here the smaller piece is cut from the same form as the big piece, at an angle of its own:

```js
choices: { form: ['petal', 'wave', 'leaf'] },
userShapes: {
  petal: …, wave: …, leaf: …,
  big: { parts: [{ shape: byChoice('form'), rotate: range(0, 360) }] },
  accent: { parts: [{ shape: byChoice('form'), rotate: range(0, 360) }] },
}
```

A choice also shares a value between a layout, a pattern and a shape, which `once` with a key can't: see [where a key holds](/guide/patterns#where-a-key-holds).

## In a design

A design holds its choices in `choices`: `{ "treatment": "duo", "geometry": "overlap" }`. Without a palette too, since layouts and shapes can read them; the choices only patterns read aren't read there.

- A choice the design lacks is drawn as its first value. A look gains a choice without redrawing any design when the value that draws as before comes first.
- [`check`](/guide/concepts#checking-a-design) refuses a value the choice doesn't have, and `choices` that isn't an object. `null` counts as absent.
- It reads only the choices items' designs reach: those a layout without a fixed design reads, itself, in any pattern its slots can choose, or in a shape either can draw. In a look with [variants](/guide/variants), those the item's variant reaches. Any other entry, such as one for a choice the look no longer has, isn't read.
- The SVG ids `draw` gives by default depend on `choices` as stored, so a design without them keeps its ids.

## Composing

`compose` and `options` give each design a value of every choice it can read: those listed above, whether or not the pattern the design has reads them.

- Each choice is [spread](/guide/designs#spread) on its own, as a slot's patterns are: every value is used before any is used again, and neighbouring items differ in every choice that has another value free. Pairs of values aren't spread. `spread: false` applies to choices too.
- In a look with [variants](/guide/variants#composing), values are counted within the variant. An item doesn't repeat the value of the item before it in the series, nor of the one before it in its variant; when it can't avoid both, it avoids the first.
- Each choice is drawn from its own stream of the item's id and the choice's name. Adding, removing or changing one choice leaves a design's other choices, patterns, colours and seed as they were.
- A stored design that lacks a choice counts as holding its first value, for the items after it and for `options`. An entry that isn't read doesn't count.
- A choice only layouts with a [fixed design](#fixed-designs) read isn't given to items' designs. A design that reads no choice has no `choices`.
- Without a palette, designs hold the choices layouts and their shapes read. With the palette added, those stay and `compose` adds the ones patterns read.

## Keeping a choice

[`options`](/guide/collections#choosing-a-design) keeps every choice with `'choices'`, or one with `'choices.'` and its name:

```js
// only the geometry changes
magazine.options(collection, 'aerial-history', { keep: ['colours', 'patterns', 'windows', 'layouts', 'seed', 'choices.treatment'] });
// the treatment and the geometry stay; the rest is chosen again
magazine.options(collection, 'aerial-history', { keep: ['choices'] });
```

A choice the look doesn't have is refused. One the item's variant doesn't read keeps nothing. The random values that aren't choices are kept together, by `'seed'`.

For a choice it doesn't keep, `options` offers only the values used least that differ from the neighbours', so not every value need appear, and there can be fewer designs than `count`. When the choice has few values, the only one offered can be the one the design has. To offer every value, list `gen.vocabulary.choices`; to set one, edit `choices` in the design and store it with [`choose`](/guide/collections#choosing-a-design):

```js
const { design } = collection[0];
magazine.choose(collection, 'aerial-history', { ...design, choices: { ...design.choices, geometry: 'apart' } });
```

## Changing the choices

[`changes` and `refit`](/guide/collections#changing-the-look) apply a change to the look's choices as any other:

| change | stored designs |
|---|---|
| a choice added | drawn with its first value, and listed by `changes` if that draws them differently. `refit` stores it |
| a value added after the first | unchanged |
| another value put first | designs that lack the choice are drawn with it, so `changes` lists those it draws differently. `refit` stores the first value of the look it runs with, so store the choices with `refit` before reordering them |
| a value removed | designs that hold it are listed with an error, and `refit` chooses that choice again, keeping the rest |
| a choice removed or renamed | the old entry isn't read; designs are listed only if they draw differently. `refit` leaves the entry in a design it keeps |

`refit` stores a choice a design lacks, so the design's default SVG ids change once.

Without a palette, `changes` compares [geometry](/guide/drawing#geometry), with each node's path in the look. Moving a node under `byChoice` changes its path, so every item is listed once, though nothing moves.

## Turning a slot into a choice

A slot with a pattern for each way of drawing can become one pattern that reads a choice:

```js
// colony(size) makes the pattern; sizes is { now: range(.32, .58), apart: range(.2, .47), overlap: range(.32, .75) }
// before: gen
patterns: { 'colony-now': colony(sizes.now), 'colony-apart': colony(sizes.apart), 'colony-overlap': colony(sizes.overlap) },
layouts: { cover: fill('field') },
// after: next
choices: { geometry: ['now', 'apart', 'overlap'] },
patterns: { colony: { pattern: colony(byChoice('geometry', sizes)), choice: false } },
layouts: { cover: fill({ pattern: 'colony', key: 'field' }) },
```

The slot's name, given as the pattern's `key`, keeps its random values the same ([A pattern placed directly](/guide/layouts#a-pattern-placed-directly)).

moquette doesn't work out the choice from the old pattern's name. A stored design left as it is passes `check`: its entry for the old slot isn't read, and it draws the choice's first value. So write the choice into each stored design:

```js
const rewritten = collection.map((item) => {
  const field = item.design?.patterns?.field;
  if (!field) return item;
  const geometry = field.replace('colony-', '');
  return { ...item, design: { ...item.design, choices: { ...item.design.choices, geometry } } };
});
// before: patterns: { field: 'colony-apart' }
// after:  patterns: { field: 'colony-apart' }, choices: { geometry: 'apart' }

gen.changes(rewritten, next).items; // []: every design draws the same
```

Run on `collection`, the same `changes` lists the designs whose value isn't the first. Keep the old slot's entry until `changes` has run, since the old look draws from it. The new look doesn't read it; removing it changes the design's default SVG ids, not its drawing.

A fixed design is rewritten with the look: give it the choice and remove the old slot's entry.

## Fixed designs

A layout's [fixed design](/guide/layouts#fixed-designs) gives every choice the layout reaches with it: in its alternative, patterns and windows, and in the entries its choices choose. A missing one is refused, naming it. Every value it gives is checked; a choice the look doesn't have is ignored. `byChoice` can be used in such a layout, as it reads nothing of the item. An entry the fixed design doesn't choose isn't drawn, so it can read the item.

## Reads, geometry and vocabulary

- `gen.reads` lists what every entry of a `byChoice` reads, and not the choice. For an item with a design, `draw` and `problems` count only the chosen entry's reads; for a draft, `problems` counts every entry's.
- In `geometry`, a node `byChoice` chooses has a path through its `values` and the value, or through `otherwise`: `['layouts', 'cover', 'children', 1, 'values', 'paper']`. A shape or pattern is given by the name drawn.
- `gen.vocabulary.choices` gives the choices and their values.
