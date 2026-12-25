// Where a move lays a drawing over itself. Fills that reach such a place keep paths of their own: the part folded over runs
// the other way round, and would cut a hole in what it overlaps.
//
// Only + − × ÷ and Math.floor, min and max are used, whose results every engine rounds alike.

/** how many squares a region is measured in, each way */
export const SQUARES = 128;
/** how far from a square's middle its area is measured, as a share of the square */
const BESIDE = 1 / 1000;
/** how far a line round what is turned over may lie from where it was found, as a share of a square */
const NEAR = 1 / 8;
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

/**
 * The places of a box, [left, top, right, bottom], where a move runs backwards, turning over what lies there: the lines round
 * them, each a closed list of points. The sign of a small square's area is taken at the corners of the squares `foldedSquares`
 * measures the middles of, and a line crosses a square's side where it changes. What lies outside the box is taken to be as
 * its edge is. A fold thinner than a square can be missed.
 *
 * With the `lines` come the squares: `at` gives the corner between two squares each way, counted from the box's own, `to` where
 * it is moved, and `isTurned` whether any corner of the square after it is turned over
 * @param {(point: [number, number]) => [number, number]} move
 * @param {number[]} box
 * @returns {{ lines: Array<Array<[number, number]>>, at: (i: number, j: number) => [number, number], to: (i: number, j: number) => [number, number], isTurned: (i: number, j: number) => boolean }}
 */
export function backwardPlaces(move, [left, top, right, bottom]) {
  const across = (right - left) / SQUARES,
    down = (bottom - top) / SQUARES,
    // a corner more on every side, half the box away. The area there is 0, so a line crosses there and nowhere nearer
    wide = SQUARES + 3,
    place = (k, from, step) =>
      from +
      step * (k === 0 ? -SQUARES / 2 : k === wide - 1 ? SQUARES * 1.5 : k - 1),
    cornerAt = (corner) => [
      place(corner % wide, left, across),
      place(Math.floor(corner / wide), top, down),
    ],
    areas = new Float64Array(wide * wide),
    moved = [];
  for (let j = 1; j < wide - 1; j++)
    for (let i = 1; i < wide - 1; i++) {
      const corner = j * wide + i,
        [x, y] = cornerAt(corner),
        o = move([x, y]),
        a = move([x + BESIDE * across, y]),
        b = move([x, y + BESIDE * down]),
        area = (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      moved[corner] = o;
      if (Number.isFinite(area)) areas[corner] = area;
    }
  const isTurned = (corner) => areas[corner] < 0;
  /** where a line crosses the side between two corners, the first turned over */
  const crossing = (from, to) => {
    const part = areas[from] / (areas[from] - areas[to]),
      [x, y] = cornerAt(from),
      [u, v] = cornerAt(to);
    return [x + (u - x) * part, y + (v - y) * part];
  };
  // the pieces of the lines, by the side each comes into a square by: one for each run of the square's corners turned over
  const pieces = new Map();
  for (let j = 0; j < wide - 1; j++)
    for (let i = 0; i < wide - 1; i++) {
      const first = j * wide + i,
        corners = [first, first + 1, first + 1 + wide, first + wide];
      for (let k = 0; k < 4; k++) {
        const before = corners[(k + 3) % 4];
        if (!isTurned(corners[k]) || isTurned(before)) continue;
        let last = k;
        while (isTurned(corners[(last + 1) % 4])) last = (last + 1) % 4;
        const after = corners[(last + 1) % 4];
        pieces.set(`${corners[last]} ${after}`, {
          point: crossing(corners[last], after),
          next: `${corners[k]} ${before}`,
        });
      }
    }
  const lines = [];
  while (pieces.size) {
    const line = [];
    let [side] = pieces.keys();
    while (pieces.has(side)) {
      const { point, next } = pieces.get(side);
      pieces.delete(side);
      line.push(point);
      side = next;
    }
    lines.push(line);
  }
  const near = NEAR * NEAR * across * down;
  const cornerOf = (i, j) => (j + 1) * wide + i + 1;
  return {
    lines: lines.map((line) => fewer(line, near)),
    at: (i, j) => cornerAt(cornerOf(i, j)),
    to: (i, j) => moved[cornerOf(i, j)],
    isTurned: (i, j) =>
      [cornerOf(i, j), cornerOf(i, j + 1)].some(
        (corner) => isTurned(corner) || isTurned(corner + 1),
      ),
  };
}

/** the square of how far a point is from the line between two others, or from its nearer end where it is past one */
function apart([px, py], [ax, ay], [bx, by]) {
  const [x, y, u, v] = [bx - ax, by - ay, px - ax, py - ay],
    square = x * x + y * y,
    along = square > 0 ? (u * x + v * y) / square : 0,
    t = Math.min(1, Math.max(0, along)),
    [dx, dy] = [u - x * t, v - y * t];
  return dx * dx + dy * dy;
}
/**
 * A closed list of points without those that lie near a line between others: none left out is farther from it than the square
 * root of `near`. A fold hides how far off its line is, as what lies on the two sides of it lands in one place
 */
function fewer(line, near) {
  const closed = [...line, line[0]],
    kept = new Set([0]),
    // the first line has no length, so what is farthest from its place is kept
    left = [[0, line.length]];
  while (left.length) {
    const [from, to] = left.pop();
    let far = near,
      at = -1;
    for (let i = from + 1; i < to; i++) {
      const by = apart(closed[i], closed[from], closed[to]);
      if (by > far) [far, at] = [by, i];
    }
    if (at < 0) continue;
    kept.add(at);
    left.push([from, at], [at, to]);
  }
  return line.filter((_, i) => kept.has(i));
}
