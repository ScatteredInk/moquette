# Spike: every design moves

SPIKE, not library code. 2026-12-24, on `main` at 0.5.0 (0d4b0e9). The brief is `briefs/10.md` of the "moquette big bets" page.

## What it does

`animate(gen, item, layout)` (`core.mjs`) draws the item twice: as it is, and with `MOTION.on` set (`src/motion-hook.js`). With it set, the drawer wraps what it draws in groups that carry CSS animations, and the result is the still drawing plus a style sheet. Every animation is a transform or an opacity that is nothing at 0% and lands on a picture equal to the start at 100%, so the still is frame 0 and the loop has no seam by construction. One model gives both outputs: the SVG is the web version, and video is the same SVG with every animation paused at a time, captured in headless Chromium and piped to ffmpeg (`tools/video.mjs`).

## What moves, and how it is chosen

Nothing is written in the look. The drawer measures the drawing:

- **A lattice** (the outermost `repeat`): each cell is drawn at the origin, as reuse does, and the drawings are compared. If a step of some cells carries every cell onto one like it, the lattice rolls by whole repeats, and the cells that come in are `<use>` copies of the ones there. Cells that draw nothing count.
- **Cells that don't repeat:** what is inside them moves if it can (up to 200 moving things); else square and hexagonal cells turn in waves by quarter, half or third turns, which any cell survives; else they stay.
- **Rings** (`concentric`): if the copies repeat, each grows into the place of the one a repeat outside it and new ones are born at the centre. Uneven spacing is fine. Else a pulse runs outward.
- **A fan** (`rays`): turns by whole repeats of its rays, or sways.
- **Text:** leaves late in the loop and arrives again before the end, a line at a time (`title: "stay"` keeps it).
- Direction and the kind of turn come from the design's seed, so a design always moves the same way.

## Measured

1,000 designs composed fresh in the four example looks (`tools/check.mjs`, results in `tools/check-final.json`):

| | |
|---|---|
| End frame equals the first; the step into it no larger than those beside it | 1,000 |
| Flashing within three a second, in every 36th of the picture | 1,000 |
| Title read by tesseract from the still, line by line from `geometry` | 917 of 917 with a title |
| and from three moving frames | 916; the failure is the reader's, the title is whole |
| Moving drawing with animations off equals the still, pixel for pixel | 955; the other 45 differ by at most 18 in 255 at the edges of fine lines |
| Only the text moves | 179 |
| Size | median 32 kB, largest 224 kB |

moquette's 990 tests pass with the hooks in place, the snapshots among them.

## Found

- The resting comparison caught two real faults: rings born at the centre showed when animation was off, and a lattice with empty cells was taken to repeat.
- Capture must wait for the paint: a frame taken at once can be half drawn.
- Several hundred things moving at once is too heavy; hence the limit of 200 inside cells.
- A pulse that shrinks cells shows what is under them, or nothing. It was dropped.

## Not done

- Bands of uneven width, `subdivide`, single shapes and images don't move.
- `step` values (a ring turned 15° more than the last) are read as not repeating; a spiral would need values that flow with time, which transforms can't give.
- Not tried on a phone, in Safari or Firefox, or on looks other than the four examples and the built-in patterns.
- The blind rating and the venue test.

## Where it would live

The choosing and the style sheet can be a package on top. It needs three things from moquette that it can't get from finished SVG: each lattice cell's drawing and place, each ring's and ray's drawing by copy, and each line of text as a group. The spike takes them through a global and edits to `src/patterns.js` and `src/layouts.js`.

## Run

    node spikes/motion/try.mjs records books        # out/*.svg
    node spikes/motion/catalogue.mjs                 # every built-in pattern
    cd spikes/motion/tools && npm i && node check.mjs 250 check.json && node videos.mjs
