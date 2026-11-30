---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Records

A series of rare groove bootlegs: [`examples/label.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/label.json).

Each release is drawn from one design in these layouts:
- **`sleeve`:** the pattern beside a label panel: stripes above, the title and artist below, ruled in ink. The panel sits on the left or the right (the alternatives `left` and `right`).
- **`disc`:** vinyl with grooves, a centre label filled with the sleeve's pattern, and the title and artist.

One font (Anton) is used for all text.

<div class="example-set records-set">
  <template v-for="r in data.records" :key="r.title"><figure v-html="r.sleeve"></figure><figure v-html="r.disc"></figure></template>
</div>

**How the config gets this result:**
- **Fixed colours.** `palette.fixed` defines `vinyl`, `groove` and `paper`. Every release uses them, and no design is given them as a base or accent.
- **Patterns of its own.** Every pattern is defined in `patterns`; none comes from the shared catalogue. Seeded values (`once`, `pick`, `range`) vary each one per release: which corner `fan` and `rainbow` start from, how many arches across, how the `field` is divided.
- **One pattern per slot.** `slots` limits `primary` to the label's wall patterns, `secondary` (the block above the type) to `grille`, and `grooves` to `grooves`. Stripes only ever appear in the panel.
- **Even spread.** `compose` gives each release the least-used pattern and panel side so far, so a set of releases uses them all before repeating one.
- **Pinned designs.** The releases shown are pinned: each item passes its full design as `pinned`, so it draws the same whatever comes before it in the series.
- **Text.** The title and artist come from `draw(…, { text })`, set in the `anton` font, in capitals. Long artist names wrap to a second line.

## Config

<div v-html="data.label.config"></div>

## Drawing

<div v-html="data.label.code"></div>

The CLI does the same from the JSON file. Font paths are read relative to the config:

```sh
npx moquette draw examples/label.json --seed "Heat Wave" --layout sleeve --text "title=Heat Wave" --text "artist=The Sundown Players" -o heat-wave.svg
```

`--seed` composes one design on its own. To get the colours chosen for a sequence, where neighbours differ, use `compose` or `render` with all the items.
