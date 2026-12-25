// The holes in a bent drawing. Each is cut out of the drawing so far, which is what the node bends and what the holes before
// it hold, and what it holds is drawn in it. The moves after a hole move its outline as they move the rest,
// but for one that `stays`, which is cut out where it is.
//
// The cuts are written as clip paths: the region's box and the outlines cut out of it, running the other way round. Outlines
// that may lie over each other are never in one path, where what one takes out the other would put back: they are in several,
// each clipped to the one before.
//
// Its sums are + − × ÷ and Math.min, max and round, which every engine rounds alike.

import { bendDrawing, clipPaths, fitOf, heldIn, pathCommands } from "./bend.js";
import { meetingOf } from "./grid.js";
import { movePath, writePath } from "./moved-path.js";
import { inset, twiceArea } from "./outlines.js";

/** how far inside its outline a hole is cut, in page units, so that no seam shows round what it holds */
const INSIDE = 0.5;
/**
 * the same for one that holds something and is reached by later moves, which can squeeze the two together, and the most of a
 * small hole that is, as a share of how near its middle its outline comes
 */
const INSIDE_BENT = 1,
  OF_SMALL = 1 / 4;
const insideOf = ({ reached, held, outline }) =>
  reached && held?.svg
    ? Math.max(INSIDE, Math.min(INSIDE_BENT, OF_SMALL * outline.least))
    : INSIDE;
/** the decimal places a moved outline is written to; one that isn't moved has another */
const PLACES = 1;

const hundredth = (n) => Math.round(n * 100) / 100;
const meets = (a, b) =>
  a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const holds = (a, b) =>
  a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];
const boxRound = (points) =>
  points.reduce(
    ([x0, y0, x1, y1], [x, y]) => [
      Math.min(x0, x),
      Math.min(y0, y),
      Math.max(x1, x),
      Math.max(y1, y),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );

/** path commands moved along the page */
const shifted = (commands, [x, y]) =>
  commands.map(([letter, ...n]) =>
    letter === "Z"
      ? [letter]
      : [letter, ...n.slice(0, -2), n.at(-2) + x, n.at(-1) + y],
  );
/** a loop of lines and arcs, M first and Z last, drawn the other way round */
function backwards(commands) {
  const out = [["M", ...commands.at(-2).slice(-2)]];
  for (let i = commands.length - 2; i > 0; i--) {
    const to = commands[i - 1].slice(-2),
      [letter, r, large, sweep] = commands[i];
    out.push(letter === "A" ? ["A", r, large, 1 - sweep, ...to] : ["L", ...to]);
  }
  return [...out, ["Z"]];
}
const writtenAs = (commands) =>
  commands
    .map(([letter, ...n], i) => {
      const [x, y] = n.slice(-2).map(hundredth);
      if (letter === "Z") return letter;
      // the line back to where a loop began needn't be written
      if (letter === "L" && commands[i + 1][0] === "Z") return "";
      if (letter !== "A") return `${letter}${x} ${y}`;
      const r = hundredth(n[0]);
      return `A${r} ${r} 0 ${n[1]} ${n[2]} ${x} ${y}`;
    })
    .join("");

/** what a hole holds in a group clipped to its outline. Its own ids are all numbered */
const clippedTo = ({ svg, d }) =>
  `<clipPath id="edge"><path d="${d}"/></clipPath><g clip-path="url(#edge)">${svg}</g>`;

/** the loops of path commands, each from its M to its Z */
function loopsIn(commands) {
  const loops = [];
  for (const command of commands) {
    if (command[0] === "M") loops.push([]);
    loops.at(-1).push(command);
  }
  return loops;
}

/**
 * An outline as it is written: its `box`, its `area` where it is moved, above 0 when it runs clockwise, and `text(turned)`,
 * its path data, `turned` the other way round. `move` takes a point to where it is moved; without it the outline has the
 * box given
 */
function outlineAs(commands, box, move, fit) {
  if (!move)
    return {
      box,
      text: (turned) =>
        loopsIn(commands)
          .map((loop) => writtenAs(turned ? backwards(loop) : loop))
          .join(""),
    };
  const lines = movePath(commands, move, fit);
  return {
    box: boxRound(lines.flatMap(({ points }) => points)),
    area: lines.reduce((sum, { points }) => sum + twiceArea(points), 0),
    text: (turned) =>
      lines
        .map(({ segments, closed }) =>
          writePath(
            {
              segments: turned
                ? segments.map((s) => s.slice().reverse()).reverse()
                : segments,
              closed,
            },
            { places: PLACES },
          ),
        )
        .join(""),
  };
}

/**
 * What cuts holes out of a region, as path data to clip to, all of it: `cuts` are in the order they are made, and `meeting`
 * gives the places in `every` of those a box meets
 */
function clipsOf(region, cuts, every, meeting) {
  const paths = [],
    path = new Map(),
    alone = [];
  for (const cut of cuts) {
    const { windings, area } = cut;
    // one that goes more than once round some of what it holds: a path for each number of times
    if (windings.length > 1 || Math.abs(windings[0]) > 1) {
      for (const n of windings)
        alone.push(
          region.d.repeat(Math.abs(n)) + cut.text(n > 0 === region.clockwise),
        );
      continue;
    }
    const taken = new Set(meeting(cut.box).map((n) => path.get(every[n])));
    let n = 0;
    while (taken.has(n)) n++;
    path.set(cut, n);
    // a later move may have turned it over
    const clockwise = area === undefined ? windings[0] > 0 : area > 0;
    paths[n] =
      (paths[n] ?? region.d) + cut.text(clockwise === region.clockwise);
  }
  return [...paths, ...alone];
}

/**
 * Draws a bent drawing with holes: what the node bends, cut by every hole, and then what each hole holds, cut by those after
 * it.
 * @param {string} svg  what the node bends, before it is bent
 * @param {object[]} holes  movesOf's, in order, each with `held`: null for a hole that holds nothing, or what it holds as
 *   drawn, `svg`, with ids of its own, and `d`, path data of the outline it is clipped to; and `thicken`, bendDrawing's, where
 *   what it holds is thickened, or null
 * @param {{
 *   region: { d: string, clockwise: boolean, upright: boolean, box: number[] },
 *   clip: string | null,
 *   box: number[],
 *   reached: (hole: object) => boolean,
 *   bending: (after: number) => object,
 *   whole?: object,
 *   move: (point: [number, number], after: number) => [number, number],
 *   finest: number,
 *   newId: () => string,
 *   written: (characters: number) => void,
 *   kept?: Map<string, object>,
 *   base?: (options: object) => string,
 * }} opts  `region`, its box, as path data as well, which way round that runs, and whether it stands upright on the page; `clip`, what the drawing is to be clipped to, or
 *   null; `box`, what shows; `reached`, whether a move after a hole reaches it; `bending`, bendDrawing's options for
 *   the moves after a place in their list, and `whole`, for what the node bends, all of them if left out; `move`, where those take a point; the rest are bendDrawing's, and
 *   `base` draws the drawing in its place, given its options
 */
export function drawHoles(
  svg,
  holes,
  {
    region,
    clip,
    box,
    reached,
    bending,
    whole = bending(-1),
    move,
    finest,
    newId,
    written,
    kept = new Map(),
    base = (options) => bendDrawing(svg, options),
  },
) {
  const fit = fitOf(finest),
    once = (key, make) => {
      if (!kept.has(key)) kept.set(key, make());
      return kept.get(key);
    },
    /** an outline of a hole, moved by the moves after it, if they reach it */
    outlined = (hole, commands, at) => {
      const made = outlineAs(
          commands,
          at,
          hole.reached && heldIn(box, (p) => move(p, hole.move)),
          fit,
        ),
        said = new Map();
      return {
        ...made,
        text: (turned) => {
          if (!said.has(turned)) {
            said.set(turned, made.text(turned));
            written(said.get(turned).length);
          }
          return said.get(turned);
        },
      };
    };
  const cuts = [];
  for (const hole of holes) {
    hole.reached = !hole.stays && reached(hole);
    const { outline, at } = hole;
    if (!outline.windings.length) continue;
    const cut = once(`cut ${hole.move}`, () => ({
      move: hole.move,
      windings: outline.windings,
      ...outlined(hole, shifted(inset(outline, insideOf(hole)), at), [
        outline.box[0] + at[0],
        outline.box[1] + at[1],
        outline.box[2] + at[0],
        outline.box[3] + at[1],
      ]),
    }));
    if (meets(cut.box, box)) cuts.push(cut);
  }
  const meeting = meetingOf(cuts.map((cut) => cut.box)),
    cutOut = clipsOf(region, cuts, cuts, meeting);
  let out = base({
    ...whole,
    clip: cutOut.length ? cutOut : clip,
  });
  for (const hole of holes) {
    const { held, outline, at, move: place } = hole;
    if (!held?.svg) continue;
    const edge = once(`edge ${place}`, () => {
      // the outline, and a little for how it is written
      const [x0, y0, x1, y1] = outline.box,
        round = [
          x0 + at[0] - 1,
          y0 + at[1] - 1,
          x1 + at[0] + 1,
          y1 + at[1] + 1,
        ];
      return hole.reached
        ? outlined(hole, pathCommands(held.d), round)
        : { box: round, text: () => held.d };
    });
    if (!meets(edge.box, box)) continue;
    const later = meeting(edge.box)
        .map((n) => cuts[n])
        .filter((cut) => cut.move > place),
      cutOut = clipsOf(region, later, cuts, meeting),
      inside = clip === null || (region.upright && holds(region.box, edge.box));
    const cut = cutOut.length || inside ? cutOut : [clip],
      bent = bending(hole.reached || hole.thicken ? place : Infinity),
      multiplies = held.svg.includes("mix-blend-mode"),
      // where the drawing folds, the outline is bent with what it clips, which paints it whole
      whole = bent.mending && !multiplies,
      clips = whole ? cut : [...cut, edge.text(false)];
    // an ink that multiplies with what is under it can't be in a group of its own
    if (hole.reached || hole.thicken || multiplies)
      out += bendDrawing(whole ? clippedTo(held) : held.svg, {
        ...bent,
        ...(hole.thicken ? { thicken: hole.thicken } : {}),
        clip: clips.length ? clips : null,
        // what lies in a fold can come out past the outline
        box: whole
          ? box
          : [
              Math.max(box[0], edge.box[0]),
              Math.max(box[1], edge.box[1]),
              Math.min(box[2], edge.box[2]),
              Math.min(box[3], edge.box[3]),
            ],
        shows: () => true,
      });
    else {
      const ids = clips.map(newId),
        own = new Map();
      const renamed = held.svg.replace(
        /( id="|url\(#|href="#)([^")]+)/g,
        (_, before, id) => {
          if (!own.has(id)) own.set(id, newId());
          return before + own.get(id);
        },
      );
      out += `${clipPaths(
        clips,
        ids.map((id) => () => id),
      )}<g clip-path="url(#${ids.at(-1)})">${renamed}</g>`;
    }
  }
  return out;
}
