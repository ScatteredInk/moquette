// Converts the site's saved covers from the first generator's format to the composer's.
//   v1: { base, accents, motifs: { top, bottom, band, window }, shape, variant }
//   v2: { base, accents, patterns: { top, bottom, band, window }, windows: { window }, variant }
// Colours and the variant carry over. Names and proportions are kept; pattern details are drawn afresh.
//
//   node examples/tapes/migrate.js path/to/post/index.md …   rewrites each file's cover: block in place

const MOTIF_TO_PATTERN = {
  bands: 'bands', circle: 'disc', rings: 'target', zigzag: 'zigzag', checker: 'checker',
  sunset: 'sunrise', diagonal: 'stripes', quarters: 'quarters', dots: 'dots', split: 'split',
};
const ROLES = ['top', 'bottom', 'band', 'window'];

/** one cover, v1 → v2; partial covers (only some fields pinned) stay partial */
export function migrateCover(v1) {
  const known = new Set(['base', 'accents', 'motifs', 'shape', 'variant']);
  for (const k of Object.keys(v1)) if (!known.has(k)) throw new Error(`cover field "${k}" isn't one the first generator had`);
  const v2 = {};
  if (v1.base !== undefined) v2.base = v1.base;
  if (v1.accents !== undefined) v2.accents = v1.accents.slice();
  if (v1.motifs !== undefined) {
    v2.patterns = {};
    for (const [role, motif] of Object.entries(v1.motifs)) {
      if (!ROLES.includes(role)) throw new Error(`"${role}" isn't a motif slot`);
      if (!MOTIF_TO_PATTERN[motif]) throw new Error(`"${motif}" isn't a motif the first generator had`);
      v2.patterns[role] = MOTIF_TO_PATTERN[motif];
    }
  }
  if (v1.shape !== undefined) v2.windows = { window: v1.shape };
  if (v1.variant !== undefined) v2.variant = v1.variant;
  return v2;
}

/* ── the site's frontmatter: a cover: block written in a small, known YAML style ── */
const scalar = (s) => (/^-?\d+$/.test(s) ? Number(s) : s);
const flowList = (s) => s.replace(/^\[|\]$/g, '').split(',').map((x) => x.trim()).filter(Boolean).map(scalar);
const flowMap = (s) => Object.fromEntries(s.replace(/^\{|\}$/g, '').split(',').map((x) => x.trim()).filter(Boolean).map((kv) => kv.split(':').map((x) => x.trim())).map(([k, v]) => [k, scalar(v)]));

/** read a cover: block (two-space indented, flow-style lists and maps) */
export function parseCoverBlock(lines) {
  const cover = {};
  for (const line of lines) {
    const m = /^ {2}(\w+):\s*(.*)$/.exec(line);
    if (!m) throw new Error(`can't read cover line: ${JSON.stringify(line)}`);
    const [, key, value] = m;
    cover[key] = value.startsWith('[') ? flowList(value) : value.startsWith('{') ? flowMap(value) : scalar(value);
  }
  return cover;
}
/** write a cover: block in the same style */
export function formatCoverBlock(cover) {
  const val = (v) => (Array.isArray(v) ? `[ ${v.join(', ')} ]` : typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k}: ${x}`).join(', ')} }` : String(v));
  return ['cover:', ...Object.entries(cover).map(([k, v]) => `  ${k}: ${val(v)}`)];
}

/** rewrite the cover: block of one markdown file's text; returns the text unchanged if it has no cover */
export function migrateFrontmatter(text) {
  const lines = text.split('\n'), end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) throw new Error('no frontmatter');
  const start = lines.findIndex((l, i) => i < end && l === 'cover:');
  if (start < 0) return text;
  let stop = start + 1;
  while (stop < end && lines[stop].startsWith('  ')) stop++;
  const cover = migrateCover(parseCoverBlock(lines.slice(start + 1, stop)));
  return [...lines.slice(0, start), ...formatCoverBlock(cover), ...lines.slice(stop)].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  for (const file of process.argv.slice(2)) {
    const before = readFileSync(file, 'utf8'), after = migrateFrontmatter(before);
    if (after !== before) { writeFileSync(file, after); console.log(`migrated ${file}`); } else console.log(`no cover in ${file}`);
  }
}
