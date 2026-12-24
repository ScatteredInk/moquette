<script setup>
import { data } from './colour.data.js'
</script>

# Colour

Each design takes its colours from the look's palette. Patterns and layouts don't name the palette's colours: they name colour slots, such as `base` or `ink`, so one layout draws in each design's colours. The look's roles list its colour slots and say which colours each can have. `compose` chooses a colour for each role of a design, so that neighbouring items differ and a role's colours are used evenly.

## Palette

```js
palette: {
  colours: { cobalt: '#1f3fa6', saffron: '#f2a71b', … },   // name → #rrggbb
}
```

`palette` is optional: a look without one gives geometry and no drawings ([A look without a palette](/guide/concepts#a-look-without-a-palette)). Adding a palette to such a look leaves every design's layout choices, and so every geometry, as they were.

## Roles

`roles` lists the look's colour slots:

```js
palette: { colours: { butter: '#ffe08a', mint: '#bfe8cf', navy: '#1b2a5e', brick: '#a63d2f', plum: '#5b2a52' } },
roles: {
  base: { from: ['butter', 'mint'] },   // the stock: one of two pale colours
  a: { against: { base: 3 } },          // an ink that stands off it
  b: { against: { base: 3 } },
  paper: '#f4ecd8',                     // the same on every design
  ink: '#1b1b1f',
}
```

Each role is a colour slot, by its name. Its value is a hex colour, the same in every design, or an object: the slot's colour is chosen from the palette for each design and stored in it, as `colours: { base: 'butter', a: 'navy', b: 'plum' }`.

| key | default | meaning |
|---|---|---|
| `from` | every colour of the palette | the names of the colours the role may take, each once |
| `against` | none | `{ role: ratio }`: the least WCAG contrast ratio, from 1 to 21, between the role's colour and another role's. The other is a hex colour or is written earlier. A colour of `from` that can't have it in any design is never used, without an error: [`gen.roles()`](#choosing), or `moquette vocabulary`, gives those that are |
| `rhythm` | none | the list of `from` used at each place in the series, in turn. `from` is then a list of lists, counted from 0: `{ from: [pale, strong], rhythm: [0, 0, 1] }` gives a strong colour to every third design. Roles with rhythms of one length keep step |

A look that gives `roles` has those roles only. Without `roles`, a look has the default ones, which moquette exports as `DEFAULT_ROLES`, read-only:

<div v-html="data.defaults"></div>

A pattern or layout that names a colour slot the look has no role for is refused by `createGenerator`. A slot that arrives through `param()` is checked when it is drawn. `null` in place of a colour slot, in a pattern's paint (`ground`, `shape`, `line`, `rays`), draws nothing. For a rule's colour, in a pattern or a layout, it is `'ink'`. For a layout node's other colours, it is the option's default, as if it were left out: `'base'` for a cutout's `colour`, `'contrast'` for an `edge`'s, `'ink'` for a text's, and no line for a cutout's `stroke`. A value that gives `null` for a layout node's colour is refused when drawn, except for a text's `on`, where it is as if `on` were left out; so is `solid(null)`.

### Choosing

`compose` fills a draft's roles in the order written. A role takes a colour of its `from` that no other role of the design has, that meets every `against`, and that leaves each later role a colour. These always hold. Among such colours it prefers, in this order:

1. one that isn't the previous design's colour in that role;
2. the one the role has used least so far in the series;
3. of those, the one that has been least often in a design with the colours this design's other roles have so far;
4. one the previous design has in no other role.

With `spread: false`, it leaves out the second and third.

The design's own random draw settles the rest. In a look with variants, the previous design is both the one before in the series and the one before in the variant, and uses and rhythms are counted within the variant.

- `createGenerator` refuses a look in which no design is possible, at any place of its rhythms, with the role and what it needs: `role "a" needs 3 against base; no colour of its 6 reaches it on any base`. The palette needs no spare colour.
- Working out which colours go together is limited to a number of steps, the same on every machine, which only looks with many roles that need contrast with each other reach. Past it, `createGenerator` refuses the look, naming those roles; `compose` gives the roles it hasn't settled the colours of a design it has found, which meet every `against`; a call given colours to keep throws; and `gen.roles()` lists a colour it hasn't settled as one the role can have.
- `gen.roles()` returns what each role can have: its hex colour, or the names of the colours some design can have there. `against` can make these fewer than `from`: with the look above and `against: { base: 7 }` on `a`, `gen.roles().a` is `['navy', 'plum']`. In a look with variants, `gen.roles({ variant })` returns a variant's.
- `gen.problems(item)` lists the colours of a stored design that don't keep to the roles ([Missing fields](/guide/drawing#missing-fields)). They draw all the same.
- `ink` is the default colour of text and rules, `contrast` of an `edge`, and `base` of a cutout and of a text's `light`. Without one of these roles, a node that leaves the option out is refused, naming it. `overprint` leaves `base` unprinted; without it, every colour multiplies.
- A role can't be named with a whole number, such as `2`: JavaScript lists such names before others, and roles are filled in the order written.
- `check` accepts a design whose roles have colours of the palette, no two the same. It doesn't read `from` or `against`, so a colour chosen by hand stays.
- A stored design that lacks a role is drawn with a colour chosen for it from the design's seed, one that meets the role's `against` if there is one, and `refit` stores it. A design that `refit` changes so is written with `colours`, in whichever form its colours were.
- A design with `colours`, a `seed` and no `patterns`, such as `{ colours: { a: 'navy' }, seed: 7 }`, is a draft: `compose` keeps those colours and chooses the other roles' colours to go with them. It throws, naming the role, when they leave a role none.
- `options` keeps every colour with `keep: ['colours']` and one role's with `keep: ['colours.base']`. With the first, colours stored for roles the variant fixes or lacks stay too.
- A variant's `roles` are laid over the look's: an entry replaces the role of that name, `null` takes it away, and a new name comes after the others. The look's `from` loses the colours the variant's `palette.colours` leaves out. In a look without `roles`, a variant's are laid over the default ones.

## Example

The colours of consecutive designs from `examples/geometric.json`, whose `base` turns between a list of quiet colours and one of strong ones:

<table>
<thead><tr><th></th><th v-for="r in data.roles" :key="r"><code>{{ r }}</code></th></tr></thead>
<tbody>
<tr v-for="(row, i) in data.series" :key="i">
<td>{{ i }}</td>
<td v-for="(c, j) in row" :key="j"><span :style="{ display: 'inline-block', width: '14px', height: '14px', background: c.hex, verticalAlign: 'middle', marginRight: '6px', outline: '1px solid var(--vp-c-divider)' }"></span><code>{{ c.name }}</code></td>
</tr>
</tbody>
</table>

## Drawing by contrast

`byContrast(role, { other: n }, then, otherwise)` gives `then` when the design's colours in the slots `role` and `other` have a WCAG contrast ratio of at least `n`, else `otherwise`. In JSON it is `{ "value": "byContrast", "role": …, "against": { "ink": 9 }, "then": …, "otherwise": … }`.

```js
// ink over the whole title on a pale base; on a stronger one, only over the other inks
text({ field: 'title', font: 'black', overprint: byContrast('base', { ink: 9 }, 'all', 'inks') })
over(fill('field'), byContrast('a', { base: 3 }, anchor('title'), solid('paper')))
```

- It can be used wherever [`lookup`](/guide/layouts#choosing-by-an-item-s-params) can, in layouts, patterns and [built shapes](/reference/shapes#built-shapes). `then` and `otherwise` are both given, each what an entry of a lookup can be.
- It reads the design's colours and nothing else, so a composed design, a stored one and one whose colours were chosen by hand are answered alike. The design records nothing for it.
- `n` is a number from 1 to 21. `role` and `other` are colour slots of the look, in every variant that reaches it; otherwise the generator is refused, as is a look without a palette. As with any colour slot, that holds in a node that is never drawn too, such as one with `when: false`, an entry no param chooses or a pattern no slot can choose, but not in a built shape nothing draws.
- Both entries are checked when the generator is made. Only the one given is reached: for an item with a design, `draw` and `problems` count its reads alone; `gen.reads`, and `problems` for a draft, count both entries'.
- In [`geometry`](/guide/drawing#geometry), a node it gives has a path through `then` or `otherwise`.

## Colours in CSS

A page can use a design's colours around its drawing. With the generator and collection of [Getting started](/guide/getting-started):

<div v-html="data.hex"></div>

<div v-html="data.css"></div>

`gen.colours(design)` returns the map from colour slot to hex value that `draw` paints the design with, one for each role. A role the design lacks has the colour `draw` gives it.

`gen.textColour(design, { on, colour, light })` returns the hex value a `text` node with the same `on`, `colour` and `light` draws in ([Text](/guide/layouts#text)): `colour` (default `'ink'`), or `light` (default `'base'`) if that contrasts more with `on`. `on` is required. Each value is a colour slot. A page's own text over a drawing, given the same options, takes the same colour as the drawing's text.

| option | default | value |
|---|---|---|
| `on` | none (required) | the colour slot the text sits on, such as `'base'` |
| `colour` | `'ink'` | the text's colour slot |
| `light` | `'base'` | the colour slot taken instead when it contrasts more with `on`, such as `'paper'` for a role `paper: '#ffffff'` |

`gen.hex(name)` returns the hex value of one colour in `palette.colours`. It throws for a name that isn't in `palette.colours`, including the names of roles.

- `colours` and `textColour` check the design as `draw` does, and throw for a design that holds only layout choices.
- `textColour` accepts `color` for `colour`. It throws without `on`, for a key other than `on`, `colour` and `light`, for both `colour` and `color`, and for a value that isn't one of the design's colour slots.
- In a look without a palette, `hex`, `colours` and `textColour` throw "the look has no palette".
