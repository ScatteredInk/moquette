---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Records

A series of rare groove bootlegs: [`examples/label.json`](https://github.com/ScatteredInk/cover-composer/blob/main/examples/label.json).

Each release has two layouts drawn from the same look:
- **`sleeve`:** full-bleed pattern with a paper title plate at the top right.
- **`disc`:** vinyl with grooves, a centre label filled with the sleeve's pattern, and the title and artist.

One font (Shrikhand) is used for all text.

<div class="example-set records-set">
  <template v-for="r in data.records" :key="r.title"><figure v-html="r.sleeve"></figure><figure v-html="r.disc"></figure></template>
</div>

**How the config gets this result:**
- **Fixed colours.** `palette.fixed` defines `vinyl`, `groove` and `paper`. Every release uses them, and no look is given them as a base or accent.
- **A recipe of its own.** `recipes.grooves` draws thin concentric rings on vinyl. `roles` limits the `grooves` role to that recipe, and the sleeve's `primary` role to the other six.
- **Text.** The title and artist come from `draw(…, { text })`, set in the `groove` font at the plate's size, shrunk to fit.

## Config

<div v-html="data.label.config"></div>

## Drawing

<div v-html="data.label.code"></div>

The CLI does the same from the JSON file. Font paths are read relative to the config:

```sh
npx moquette draw examples/label.json --seed "Heat Wave" --layout sleeve --text "title=Heat Wave" --text "artist=The Sundown Players" -o heat-wave.svg
```

`--seed` composes one look on its own. To get the colours chosen for a sequence, where neighbours differ, use `compose` or `render` with all the items.
