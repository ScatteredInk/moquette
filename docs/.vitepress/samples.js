// Code samples shared by the guide's pages, and a way to run them as written: imports are dropped, the library's exports
// are in scope, and files are read from the repository (`examples/…`) or from an in-memory folder the samples write to.
import { readFileSync as readRepo } from "node:fs";
import { run } from "./render.js";

/** the generator of Getting started, which the Drawing and Collections and changes pages build on */
export const CREATE = `import { createGenerator, split, fill, solid, over, cutout, border } from 'moquette';

const look = {
  palette: {
    colours: { indigo: '#22356b', sumi: '#1c1f26', kinari: '#f3ecdc', shu: '#d9452b', kin: '#c99a2e', sora: '#7fa7c9', matcha: '#7a9a4a', sakura: '#e9b2b5' },
    loud: ['shu', 'kin'],
    ink: '#14161b',
  },
  patterns: ['seigaiha', 'asanoha', 'dots', 'tiles'],
  motifs: ['semi', 'quarter', 'diamond'],   // fill the motif of open patterns such as \`tiles\`
  windows: ['circle', 'hexagon'],           // shapes a cutout may take
  layouts: {
    poster: split('y', [
      [.62, over(fill('primary'), cutout({ size: .6, stroke: 'ink', strokeWidth: 8 }, fill('secondary')))],
      ['*', solid('base', { anchor: 'text' })],
    ], { rule: 6 }),
    edge: border({ thickness: 18, slot: 'trim' }),
    divider: fill('trim'),
  },
  sizes: { poster: [420, 594], edge: [420, 594], divider: [420, 40] },   // [width, height] each layout is drawn at
};
const gen = createGenerator(look);`;

/** the records look and collection, as the Concepts and Drawing pages load them */
export const RECORDS_SETUP = `import { readFileSync } from 'node:fs';
import { createGenerator, loadFont, parseCollection } from 'moquette';

const look = JSON.parse(readFileSync('examples/records.json', 'utf8'));   // palette, fonts, patterns, layouts, sizes
look.fonts.anton = loadFont(readFileSync('examples/fonts/Anton-Regular.ttf'));
const gen = createGenerator(look);
const collection = parseCollection(readFileSync('examples/records.collection.json', 'utf8'));`;

const ROOT = new URL("../../", import.meta.url);

/** a folder for samples: files under examples/ are read from the repository, others from what the samples wrote */
export function folder() {
  const files = new Map();
  return {
    files,
    readFileSync(path, encoding) {
      if (files.has(path)) return files.get(path);
      if (!path.startsWith("examples/"))
        throw new Error(`a sample read ${path}, which no sample wrote`);
      return readRepo(new URL(path, ROOT), encoding);
    },
    writeFileSync(path, text) {
      files.set(path, String(text));
    },
  };
}

/**
 * run samples in order, as one program, and return the value of `result` (an expression over the samples' names);
 * `fs` is a folder from folder()
 */
export function runSamples(samples, result, fs = folder()) {
  const code = samples
    .join("\n")
    .replace(/^import [^;]*;$/gm, "")
    .replace(/^import [\s\S]*? from '[^']*';$/gm, "");
  return run(`${code}\nreturn (${result});`, {
    readFileSync: fs.readFileSync,
    writeFileSync: fs.writeFileSync,
  });
}

/** fail the docs build when a comment in a sample no longer matches what the sample does */
export function expect(page, what, actual, expected) {
  const a = JSON.stringify(actual),
    e = JSON.stringify(expected);
  if (a !== e)
    throw new Error(
      `${page}: the sample's comment on ${what} is out of date: it gives ${a}, the comment says ${e}`,
    );
}
