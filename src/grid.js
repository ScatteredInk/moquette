// Finds which of many boxes a point can be in, one after another, and which another box meets, without trying each.

/** boxes this many times shorter than the longest of a grid are laid in another, whose squares are smaller */
const MUCH = 4;
/** a square's key, from its column and line: two squares may share one, and a point is then given the boxes of both */
const LINES = 134217729;
const NONE = [];

/** a grid of boxes of much the same size, `[place, box]`, longest first: from a point, the places in its square, in order */
function squaresOf(boxes) {
  const [, [x0, y0, x1, y1]] = boxes[0],
    side = Math.max(x1 - x0, y1 - y0) || 1,
    squares = new Map(),
    at = (n) => Math.floor(n / side);
  for (const [place, box] of boxes.sort(([a], [b]) => a - b)) {
    // no box is longer than a square, so it reaches into two each way at the most
    const [left, top, right, bottom] = box.map(at);
    for (const k of new Set([left, right]))
      for (const j of new Set([top, bottom])) {
        const key = k * LINES + j,
          places = squares.get(key);
        if (!places) squares.set(key, [place]);
        else if (places[places.length - 1] !== place) places.push(place);
      }
  }
  return (x, y) => squares.get(at(x) * LINES + at(y)) ?? NONE;
}

/**
 * Lays grids over boxes, those of much the same size in one, and finds the boxes a point can be in, in order: every one it
 * is in, and some near it that it isn't.
 *
 * `start(x, y, after)` begins at a point, with the boxes after the one at `after` in the list, or with the first, and `next()` gives the place in `boxes` of the next, or -1 after the last. `move(x, y)`
 * goes on from another point, with the boxes after the one last given. `looked()` is how many squares and boxes were looked at
 * since it began.
 * @param {Array<[number, number, number, number]>} boxes  each `[x0, y0, x1, y1]`, finite
 */
export function gridOf(boxes) {
  const long = ([, [x0, y0, x1, y1]]) => Math.max(x1 - x0, y1 - y0),
    sorted = boxes.map((box, i) => [i, box]).sort((a, b) => long(b) - long(a)),
    grids = [];
  for (let from = 0; from < sorted.length; ) {
    let end = from + 1;
    while (
      end < sorted.length &&
      long(sorted[end]) * MUCH >= long(sorted[from])
    )
      end++;
    grids.push(squaresOf(sorted.slice(from, end)));
    from = end;
  }
  const lists = grids.map(() => NONE),
    nexts = grids.map(() => 0);
  let last = -1,
    looked = 0;
  /** the first of a list's places that comes after the one last given */
  const after = (list) => {
    let from = 0,
      end = list.length;
    while (from < end) {
      const middle = (from + end) >> 1;
      if (list[middle] <= last) from = middle + 1;
      else end = middle;
    }
    return from;
  };
  const move = (x, y) => {
    looked += grids.length;
    for (let g = 0; g < grids.length; g++) {
      const list = grids[g](x, y);
      if (list === lists[g]) continue;
      lists[g] = list;
      nexts[g] = after(list);
    }
  };
  return {
    start(x, y, from = -1) {
      last = from;
      looked = 0;
      if (from < 0) nexts.fill(0);
      else lists.fill(null);
      move(x, y);
    },
    move,
    next() {
      looked += grids.length;
      let first = -1;
      for (let g = 0; g < grids.length; g++) {
        const place = lists[g][nexts[g]];
        if (
          place !== undefined &&
          (first < 0 || place < lists[first][nexts[first]])
        )
          first = g;
      }
      if (first < 0) return -1;
      last = lists[first][nexts[first]++];
      return last;
    },
    looked: () => looked,
  };
}

/**
 * Finds the boxes of a list that another box meets, by touching it or lying over it: a function of a box that gives their
 * places in order
 * @param {Array<[number, number, number, number]>} boxes  each `[x0, y0, x1, y1]`, finite
 */
export function meetingOf(boxes) {
  const side =
      boxes.reduce(
        (most, [x0, y0, x1, y1]) => Math.max(most, x1 - x0, y1 - y0),
        0,
      ) || 1,
    squares = new Map(),
    at = (n) => Math.floor(n / side);
  let all = [Infinity, Infinity, -Infinity, -Infinity];
  boxes.forEach(([x0, y0, x1, y1], place) => {
    all = [
      Math.min(all[0], x0),
      Math.min(all[1], y0),
      Math.max(all[2], x1),
      Math.max(all[3], y1),
    ];
    for (let k = at(x0); k <= at(x1); k++)
      for (let j = at(y0); j <= at(y1); j++) {
        const key = k * LINES + j;
        if (!squares.has(key)) squares.set(key, []);
        squares.get(key).push(place);
      }
  });
  return ([x0, y0, x1, y1]) => {
    const found = new Set();
    // no farther than the boxes lie
    const [left, top] = [Math.max(x0, all[0]), Math.max(y0, all[1])],
      [right, bottom] = [Math.min(x1, all[2]), Math.min(y1, all[3])];
    for (let k = at(left); k <= at(right); k++)
      for (let j = at(top); j <= at(bottom); j++)
        for (const place of squares.get(k * LINES + j) ?? []) {
          const [u0, v0, u1, v1] = boxes[place];
          if (u0 <= x1 && u1 >= x0 && v0 <= y1 && v1 >= y0) found.add(place);
        }
    return [...found].sort((a, b) => a - b);
  };
}
