<script setup>
import { data } from './colour.data.js'
</script>

# Colour

Each design takes its colours from the look's palette: a base, accents and a contrast colour. The palette can mark some colours as loud, strong colours that stand out; the others are quiet. Patterns and layouts refer to a design's colours through colour slots, so one layout draws in each design's colours. `compose` chooses the colours so that neighbouring items differ, and alternates loud and quiet bases in a set rhythm.

## Palette

```js
palette: {
  colours: { cobalt: '#1f3fa6', saffron: '#f2a71b', … },   // name → #rrggbb
  loud: ['cobalt', 'saffron'],                              // optional
  ink: '#111111',                                           // optional
  fixed: { paper: '#f4ecd8' },                              // optional: colours every design shares, used by name
}
```

`palette` is optional: a look without one gives geometry and no drawings ([A look without a palette](/guide/concepts#a-look-without-a-palette)). Adding a palette to such a look leaves every design's layout choices, and so every geometry, as they were.

The palette must contain at least `accents + 3` colours: the base, the accents, the contrast and one spare, so that consecutive designs can differ. `createGenerator` throws with the required number otherwise.

## Colour slots

| slot | value |
|---|---|
| `base` | `design.base` |
| `a`, `b`, `c` … | `design.accents[0]`, `[1]`, `[2]` …; the count is `look.accents` (default 3) |
| `contrast` | `design.contrast`, the design's stored contrast colour. `compose` and `options` store it on every design they make: the palette colour, other than the base and accents, with the greatest minimum RGB distance to them, or, with `options`' `keep: ['colours']`, the kept design's contrast. A design without one (saved before 0.2) is drawn with that derived colour, and `refit` stores it |
| `ink` | `palette.ink` (default `#000000`) |
| fixed colours | each colour named in `palette.fixed`, under its own name: the same on every design, and never chosen as a base or accent |
| `null` | in a pattern's paint (`ground`, `shape`, `line`, `rays`), draw nothing. For a rule's colour, in a pattern or a layout, `'ink'`. For a layout node's other colours, the option's default, as if it were left out: `'base'` for a cutout's `colour`, `'contrast'` for an `edge`'s, `'ink'` for a text's, and no line for a cutout's `stroke`. A value that gives `null` for a layout node's colour is refused when drawn, except for a text's `on`, where it is as if `on` were left out; so is `solid(null)` |

A pattern or layout that names a colour slot the generator doesn't define is refused by `createGenerator`. A slot that arrives through `param()` is checked when it is drawn.

## Assignment

`compose` assigns colours to each draft's design, in the series' order:

1. **Loud or quiet.** `rules.rhythm[n % rhythm.length]` decides whether design `n` has a loud base (1) or a quiet one (0). If the palette has no loud colours, every base is quiet.
2. **Base.** It is chosen at random from the three unused colours of that kind that are furthest from the previous design's base, so neighbouring bases differ strongly without always coming in the same order. The first design chooses from all of them. When every colour of that kind has been used, every colour becomes available again.
3. **Accents.** They are drawn from the palette in a seeded order, excluding the base and, unless `rules.neighboursShare` is true, the previous design's base and accents. Each accent must have a WCAG contrast ratio against the base above `rules.minContrast`. A loud base takes at most one loud accent; a quiet base takes at most `rules.maxLoudAccents`. When the rules leave too few candidates, the contrast threshold is relaxed to 1.3, and then dropped, before the previous design's colours are used. `neighboursShare: true` leaves more colours to choose from, so more accents keep the threshold.
4. **Stored designs.** An item with a stored design keeps its colours, and counts as the previous design for the next item. Its base counts as used; if it has already been used, every colour becomes available again first.

In a look with [variants](/guide/variants#composing), each design is assigned its variant's colours by its variant's rules. The rhythm and the used colours are counted within the variant, and accents avoid the colours of two designs: the previous one in the series and the previous one in the variant.

## Rules

| rule | default | meaning |
|---|---|---|
| `rhythm` | `[0, 1, 0, 0, 1, 0, 1, 0]` | loud (1) or quiet (0) base, by place in the series' order |
| `maxLoudAccents` | `2` | loud accents allowed on a quiet base |
| `minContrast` | `1.5` | minimum WCAG contrast ratio between an accent and the base |
| `neighboursShare` | `false` | allow a design's accents to include the previous design's colours |

## Example

Eight consecutive designs from `examples/geometric.json`: base, then accents. A loud base is marked with ●.

<table>
<thead><tr><th></th><th>base</th><th>accents</th></tr></thead>
<tbody>
<tr v-for="(L, i) in data.series" :key="i">
<td>{{ i }}</td>
<td><span :style="{ display: 'inline-block', width: '14px', height: '14px', background: L.hex[L.base], verticalAlign: 'middle', marginRight: '6px', outline: '1px solid var(--vp-c-divider)' }"></span><code>{{ L.base }}</code> {{ L.loud ? '●' : '' }}</td>
<td><template v-for="a in L.accents" :key="a"><span :style="{ display: 'inline-block', width: '14px', height: '14px', background: L.hex[a], verticalAlign: 'middle', margin: '0 6px 0 0', outline: '1px solid var(--vp-c-divider)' }"></span><code style="margin-right: 10px">{{ a }}</code></template></td>
</tr>
</tbody>
</table>

## Colours in CSS

A page can use a design's colours around its drawing. With the generator and collection of [Getting started](/guide/getting-started):

<div v-html="data.hex"></div>

<div v-html="data.css"></div>

`gen.colours(design)` returns the map from colour slot to hex value that `draw` paints the design with: `base`, the accent slots, `contrast`, `ink` and every fixed colour. A design without a contrast, or with `contrast: null`, is given the derived one, as `draw` gives it.

`gen.textColour(design, { on, colour, light })` returns the hex value a `text` node with the same `on`, `colour` and `light` draws in ([Text](/guide/layouts#text)): `colour` (default `'ink'`), or `light` (default `'base'`) if that contrasts more with `on`. `on` is required. Each value is a colour slot. A page's own text over a drawing, given the same options, takes the same colour as the drawing's text.

| option | default | value |
|---|---|---|
| `on` | none (required) | the colour slot the text sits on, such as `'base'` |
| `colour` | `'ink'` | the text's colour slot |
| `light` | `'base'` | the colour slot taken instead when it contrasts more with `on`, such as `'paper'` for `fixed: { paper: '#ffffff' }` |

`gen.hex(name)` returns the hex value of one colour in `palette.colours`. It throws for a name that isn't in `palette.colours`, including the names of fixed colours.

- `colours` and `textColour` check the design as `draw` does, and throw for a design that holds only layout choices.
- `textColour` accepts `color` for `colour`. It throws without `on`, for a key other than `on`, `colour` and `light`, for both `colour` and `color`, and for a value that isn't one of the design's colour slots.
- In a look without a palette, `hex`, `colours` and `textColour` throw "the look has no palette".
