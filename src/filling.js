// How a text with `fit: 'fill'` is set: where its lines break, how often it is said and how far its letters are stretched,
// so that every line is as wide as the text's room and the stack reaches the bottom. Nothing is random.

// the most characters the copies of a text hold together, spaces left out, unless the look asks for more copies
const MOST_CHARACTERS = 5000;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
/** a word as `slight` compares it: without case or punctuation, unless it is nothing but punctuation */
const bare = (word) => {
  const upper = word.toUpperCase();
  return upper.replace(/[\p{P}\p{S}]/gu, "") || upper;
};

/**
 * For each number of lines from 1 to `most`, the break of a text's words whose lines are the most alike in length (the
 * least sum of their squares), as the index each line's words end at. `lengths` are the words' own, `space` what a space
 * adds; a line whose words are all `slight` counts `weight` more
 */
function evenBreaks(lengths, space, slight, most, weight) {
  const count = lengths.length,
    ends = [0],
    // where the run of slight words that ends at each word begins
    slightFrom = [0];
  for (let j = 1; j <= count; j++) {
    ends.push(ends[j - 1] + lengths[j - 1] + space);
    slightFrom.push(slight[j - 1] ? slightFrom[j - 1] : j);
  }
  const from = [],
    breaks = [];
  let costs = [0, ...new Array(count).fill(Infinity)];
  for (let n = 1; n <= Math.min(most, count); n++) {
    const next = new Array(count + 1).fill(Infinity),
      starts = [];
    for (let j = n; j <= count; j++)
      for (let i = j - 1; i >= n - 1; i--) {
        const own = (ends[j] - ends[i] - space) ** 2;
        // a line that starts earlier still is longer
        if (own > next[j]) break;
        const cost = costs[i] + own + (i >= slightFrom[j] ? weight : 0);
        if (cost <= next[j]) {
          next[j] = cost;
          starts[j] = i;
        }
      }
    costs = next;
    from.push(starts);
    const ended = [];
    for (let k = n - 1, j = count; k >= 0; j = from[k--][j]) ended.unshift(j);
    breaks.push(ended);
  }
  return breaks;
}

/** whether one list of scores is lower than another, by the first that differs by more than rounding */
function lower(a, b) {
  const i = a.findIndex((x, n) => Math.abs(x - b[n]) > 1e-9);
  return i >= 0 && a[i] < b[i];
}

/**
 * The lines of a filling text `t` (a text node's options and text, as the layouts resolve them) in a room maxW by maxH,
 * inset by its pad in a region H high: each line's text `row` and glyphs `run`, `copy` (0 for the first), `width`,
 * `height`, `base` (its baseline's distance down the region), `stretch`, `fs`, its font size along the
 * line, and `band`, where the bar behind it runs down the region, [from, to]
 */
export function fillLines(t, { pad, maxW, maxH }, H) {
  const { font, tracking, gap, equal } = t;
  const words = t.str.split(/\s+/).filter(Boolean);
  if (!words.length || !(maxW > 0 && maxH > 0)) return [];
  const [least, most = least] = [t.stretch].flat();
  const runOf = (row) => font.glyphRun(row, { tracking });
  const slightWords = new Set(t.slight.map(bare)),
    slight = words.map((word) => slightWords.has(bare(word)));
  const lengths = words.map((word) => runOf(word).advance),
    space = runOf(" ").advance + 2 * tracking * font.unitsPerEm,
    // what joining each word to the next adds: a space, kerned to both
    joins = words
      .slice(1)
      .map(
        (word, i) =>
          runOf(`${words[i]} ${word}`).advance - lengths[i] - lengths[i + 1],
      );
  // the breaks with the fewest slight lines are tried beside the most even: more than any break costs, for each slight line
  const weight = (sum(lengths) + words.length * Math.abs(space)) ** 2;
  const breaks = (slight.includes(true) ? [0, weight] : [0]).flatMap((w) =>
    evenBreaks(lengths, space, slight, t.most, w),
  );
  const fewest = t.repeat === true || t.repeat === false ? 1 : t.repeat,
    copiesMost =
      t.repeat === false
        ? 1
        : Math.max(
            fewest,
            Math.floor(MOST_CHARACTERS / [...words.join("")].length),
          );

  let best = null;
  for (const ends of breaks) {
    const starts = [0, ...ends],
      advances = ends.map(
        (end, i) =>
          sum(lengths.slice(starts[i], end)) +
          sum(joins.slice(starts[i], end - 1)),
      );
    // letters tracked closer than their widths can leave a line no length to make as wide as the room
    if (advances.some((advance) => advance <= 0)) continue;
    // each line's height at the room's width, unstretched, and the gap after it, the last line's to the next copy
    const heights = advances.map(
        (advance) => (maxW * font.capHeight) / advance,
      ),
      gaps = heights.map(
        (h, i) => gap * Math.min(h, heights[(i + 1) % heights.length]),
      ),
      slightLines = ends.filter((end, i) =>
        slight.slice(starts[i], end).every(Boolean),
      ).length;
    for (let copies = fewest; copies <= copiesMost; copies++) {
      const share = H / (copies * ends.length),
        stack = copies * (sum(heights) + sum(gaps)) - gaps.at(-1);
      const stretches = heights.map((h) =>
        equal ? share / (1 + gap) / h : maxH / stack,
      );
      const tallest = Math.max(...stretches);
      const score = [
        Math.max(tallest / most, equal ? 1 : least / tallest, 1),
        copies,
        slightLines,
        sum(stretches.map((s) => Math.abs(Math.log(s)))) / ends.length,
      ];
      if (!best || lower(score, best.score))
        best = { score, copies, ends, heights, gaps, stretches, share };
      // more copies would only be lower
      if (tallest <= most) break;
    }
  }
  if (!best) return [];

  const { copies, ends, heights, gaps, stretches, share } = best;
  const rows = ends.map((end, i) =>
    words.slice(ends[i - 1] ?? 0, end).join(" "),
  );
  // held at `most`, a line is as wide as the room and lower; held at `least`, as high as asked and narrower
  const one = rows.map((row, i) => {
    const drawn = Math.min(stretches[i], most),
      stretch = Math.max(drawn, least);
    const width = maxW * (drawn / stretch),
      run = runOf(row);
    return {
      row,
      run,
      width,
      fs: (width * font.unitsPerEm) / run.advance,
      height: heights[i] * drawn,
      after: gaps[i] * drawn,
      stretch,
    };
  });
  const block =
    copies * sum(one.map((l) => l.height + l.after)) - one.at(-1).after;
  const count = copies * rows.length;
  let from = 0,
    top = pad + { top: 0, middle: 0.5, bottom: 1 }[t.valign] * (maxH - block);
  return Array.from({ length: copies }, (_, copy) => copy).flatMap((copy) =>
    one.map(({ after, ...line }, i) => {
      const n = copy * rows.length + i + 1;
      if (equal) top = from + (share - line.height) / 2;
      const base = top + line.height,
        to = n === count ? H : equal ? n * share : base + after / 2,
        band = [from, to];
      top = base + after;
      from = to;
      return { ...line, copy, base, band };
    }),
  );
}
