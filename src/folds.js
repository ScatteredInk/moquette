// Where a move lays a drawing over itself. Fills that reach such a place keep paths of their own: the part folded over runs
// the other way round, and would cut a hole in what it overlaps.
//
// Only + − × ÷ and Math.floor are used, whose results every engine rounds alike.

/** how many squares a region is measured in, each way */
const SQUARES = 128;
/** how far from a square's middle its area is measured, as a share of the square */
const BESIDE = 1 / 1000;
/** how many points measuring one move takes */
export const MEASURED = 3 * SQUARES * SQUARES;

/**
 * The squares of a box, [left, top, right, bottom], that a move turns over, by which way round a small square about the middle
 * of each runs once moved: a function that says whether a point lies in one, or null when there are none. Points outside the
 * box aren't measured. A fold thinner than a square can be missed
 * @param {(point: [number, number]) => [number, number]} move
 * @param {number[]} box
 * @returns {((point: [number, number]) => boolean) | null}
 */
export function foldedSquares(move, [left, top, right, bottom]) {
  const across = (right - left) / SQUARES,
    down = (bottom - top) / SQUARES,
    folded = new Uint8Array(SQUARES * SQUARES);
  let any = false;
  for (let j = 0; j < SQUARES; j++)
    for (let i = 0; i < SQUARES; i++) {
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
