---
aside: false
---

<script setup>
import { data } from './cases.data.js'
</script>

# Socials

A bouldering magazine needs an image for each post it shares, in every format its social sites ask for.

<div class="profile"><div class="avatar" v-html="data.mark"></div><div class="who"><b>Problems</b><span>@problemsmag</span></div></div>
<div class="posts">
  <figure v-for="p in data.posts" :key="p.title" class="post" tabindex="0" :aria-label="p.title">
    <div class="fmt story" v-html="p.story"></div><div class="fmt square" v-html="p.square"></div><div class="fmt banner" v-html="p.banner"></div><div class="fmt card" v-html="p.card"></div>
  </figure>
</div>

## Layouts

A layout is a tree of nodes. It divides a surface into regions and fills them with patterns, colours and text. Each node has a `type`; these layouts use:
- **`over`** stacks its children, last on top: the wall, the photo and the route tag.
- **`fill`** fills its region with the design's pattern for a slot: the wall (`primary`), and the photo's slot when there is no photo.
- **`cutout`** draws a shape, here the rounded `tile`, and shows a pattern or an image through it: the photo.
- **`box`** places a child region inside its parent, by position and size: the route tag, placed for each format.
- **`solid`** fills its region with one colour: the tag's white card and its accent stripe.
- **`split`** divides its region along an axis into parts: the tag, from stripe to site name.
- **`text`** sets one field of the item's `text` in its region: the title, the site's name and the mark's initial.
- **`anchor`** marks an empty region and reports its position from `draw`: the gap between the title and the site's name, for placing anything else there.

### Post formats

Each post is drawn in the formats the social sites ask for: `card` for link previews, `square`, `story` and `banner`. All of them stack the same parts with `over`: the post's `primary` pattern full bleed, the photo when the post has one, and the route tag in a `box`. Only the positions and proportions differ, to suit each shape.

<details class="excerpt"><summary>the card layout in socials.json</summary><div v-html="data.socialsParts.card"></div></details>

### The route tag

Climbing gyms label their routes with a tag, and each post has one: a white card with a stripe across the top in the post's first accent, then the title and the site's name below, in Barlow Black. The tag is the same node in every format.

<details class="excerpt"><summary>the route tag in socials.json</summary><div v-html="data.socialsParts.tag"></div></details>

### The mark

The magazine's avatar is the `mark` layout: the initial in white over a grid of bolt holes, drawn from one fixed design. It reads only `initial`, which the posts don't have, so it is drawn for an item of its own: `{ id: 'mark', text: { initial: 'P' }, design }`.

<details class="excerpt"><summary>the mark layout in socials.json</summary><div v-html="data.socialsParts.mark"></div></details>

## How the look works

### Holds as shapes

Holds are the grips bolted to a climbing wall. The look defines shapes that look like a crimp, a sloper and a pinch, in `userShapes`, from lines and arcs in a unit box.

<details class="excerpt"><summary>the holds in socials.json</summary><div v-html="data.socialsParts.holds"></div></details>

<div class="art-grid"><figure v-for="h in data.socialsPics.holds" :key="h.name"><div v-html="h.svg"></div><figcaption>{{ h.name }}</figcaption></figure></div>

### Wall patterns

Each pattern draws a climbing wall. `route` covers it with a grid of bolt holes, then places holds on a brick lattice over them. A value can be a shape's name, so each hold's `kind` is a `pick` among the holds, and its size and turn are picked too; `chance` leaves some places empty. Every hold takes the accent `a`, as a route's holds share one colour.

<details class="excerpt"><summary>the route pattern in socials.json</summary><div v-html="data.socialsParts.route"></div></details>

<div class="art-grid"><figure v-for="(r, i) in data.socialsPics.route" :key="i" v-html="r"></figure></div>

### Photos

A post with a photo shows it in a `cutout` shaped like `tile`, a rounded square defined in `userShapes` like the holds. The cutout names the image with `content: 'photo'`, and the post's item gives it, `content: { photo: url }`; the cutout is drawn only when `param('photo')` is true. `duotone` turns the photo into two colours: its darks become `ink` and its lights the first of the accents that stands out against ink.

<details class="excerpt"><summary>the photo cutout in socials.json</summary><div v-html="data.socialsParts.photo"></div></details>

### Colours and slots

The palette is bright, with white `paper` fixed for the tags. `rules.minContrast` raises the contrast the accents need against the base, so the holds stand out from the wall. `slots` keeps the wall patterns for `primary`, a plain ground for the photo's slot, and the grid of holes for the mark.

<details class="excerpt"><summary>the palette, rules and slots in socials.json</summary><div v-html="data.socialsParts.palette"></div></details>

Photos from Unsplash (Unsplash License): [Corentin Bruneau](https://unsplash.com/photos/xpkVVBbVk9U), [Ryunosuke Kikuno](https://unsplash.com/photos/XSEazbZB0WY), [Derick Anies](https://unsplash.com/photos/ZHsG61qr5ak).

## The look

[`examples/socials.json`](https://github.com/ScatteredInk/moquette/blob/main/examples/socials.json):

<details class="excerpt"><summary>socials.json in full</summary><div v-html="data.config.socials"></div></details>

## Drawing

The posts at the top were picked from a longer run. Each is an item of `examples/socials.collection.json` with its stored design, so it draws the same whatever comes before it.

The JavaScript that draws the posts: it loads the look and its font, reads the collection, composes a design for each post without one, and draws each item, with its title and photo, in every format.

<div v-html="data.code.socials"></div>

To use a card as a link preview, convert it to PNG; most social sites don't accept SVG. Any SVG rasteriser will do, for example `resvg` or a headless browser.
