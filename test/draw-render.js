// Shared by the draw snapshot test and its refresher: example configs, every layout, a few designs, drawn in full.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGenerator, loadFont } from '../src/index.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
export const CONFIGS = ['indigo', 'geometric', 'records', 'books', 'socials', 'concerts'];
// one set of text fields covers every example's text nodes
const TEXT = { title: 'Second Shift', artist: 'Clarice Odom', author: 'Edwin Saar', site: 'Problems', initial: 'P',
  hall: 'Wrenfield Hall', series: 'String quartets', performer: 'Aldous Quartet', date: 'Thursday 14 January, 7.30 pm', w1c: 'Joseph Haydn', w1t: 'String Quartet in D major' };

function load(name) {
  const config = JSON.parse(readFileSync(here(`../examples/${name}.json`), 'utf8'));
  for (const [k, f] of Object.entries(config.fonts || {})) {
    const path = typeof f === 'string' ? f : f.path;
    config.fonts[k] = loadFont(readFileSync(here(`../examples/${path}`)), typeof f === 'string' ? {} : { variation: f.variation });
  }
  return config;
}

/** name → hash of every layout of the config drawn for three designs, at the config's sizes (or 400 × 300) */
export function digests() {
  const out = {};
  for (const name of CONFIGS) {
    const config = load(name), gen = createGenerator(config);
    const designs = gen.compose(['first', 'second', 'third']);
    for (const layout of Object.keys(config.layouts)) {
      const [w, h] = config.sizes?.[layout] || [400, 300];
      const hash = createHash('sha256');
      designs.forEach((d, i) => hash.update(gen.draw(d, layout, w, h, { text: TEXT, params: { photo: false } }).svg));
      out[`${name}/${layout}`] = hash.digest('hex').slice(0, 16);
    }
  }
  return out;
}

// node test/draw-render.js --refresh rewrites the snapshot after a deliberate change to drawing
if (process.argv.includes('--refresh')) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(here('./draw.snapshot.json'), JSON.stringify(digests(), null, 2) + '\n');
  console.log('draw snapshot refreshed');
}
