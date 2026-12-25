// Where a move lays a drawing over itself. Fills that reach such a place keep paths of their own: the part folded over runs
// the other way round, and would cut a hole in what it overlaps.
//
// Only + − × ÷ and Math.floor are used, whose results every engine rounds alike.

/** how many squares a region is measured in, each way */
const SQUARES = 128;
/** how far from a square's middle its area is measured, as a share of the square */
const BESIDE = 1 / 1000;
/** how many points measuring one square takes */
const POINTS = 3;

/**
 * The squares of a box, [left, top, right, bottom], that a move turns over, by which way round a small square about the middle
 * of each runs once moved: a function that says whether a point lies in one, or null when there are none. Points outside the
 * box aren't measured. A fold thinner than a square can be missed. Of a move that reaches no farther than a circle,
 * `within`, only the squares about it are measured: it leaves the rest as they are. `count` is told the work of it all
 * @param {(point: [number, number]) => [number, number]} move
 * @param {number[]} box
 * @param {(work: number) => void} [count]
 * @returns {((point: [number, number]) => boolean) | null}
 */
export function foldedSquares(
  move,
  [left, top, right, bottom],
  count = () => {},
) {
  const across = (right - left) / SQUARES,
    down = (bottom - top) / SQUARES,
    folded = new Uint8Array(SQUARES * SQUARES);
  let any = false;
  const { x: ax, y: ay, r } = move.within ?? { x: left, y: top, r: Infinity },
    // the squares from `from` to before `to`, one more each way than hold the circle
    from = (middle, start, size) =>
      Math.max(0, Math.floor((middle - r - start) / size) - 1),
    to = (middle, start, size) =>
      Math.min(SQUARES, Math.floor((middle + r - start) / size) + 2),
    [i0, i1] = [from(ax, left, across), to(ax, left, across)],
    [j0, j1] = [from(ay, top, down), to(ay, top, down)];
  if (!(i0 < i1 && j0 < j1)) return null;
  count(POINTS * (i1 - i0) * (j1 - j0) * (move.work ?? 1));
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++) {
      const x = left + (i + 0.5) * across,
        y = top + (j + 0.5) * down,
        o = move([x, y]),
        a = move([x + BESIDE * across, y]),
        b = move([x, y + BESIDE * down]);
      if ((a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) <= 0) {
        folded[j * SQUARES + i] = 1;
        any = true;
      }
    }
  if (!any) return null;
  return ([x, y]) => {
    const i = Math.floor((x - left) / across),
      j = Math.floor((y - top) / down);
    return (
      i >= 0 &&
      j >= 0 &&
      i < SQUARES &&
      j < SQUARES &&
      folded[j * SQUARES + i] === 1
    );
  };
}
