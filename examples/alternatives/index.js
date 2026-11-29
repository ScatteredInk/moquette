// Two generators that have nothing to do with book covers, to show the library isn't shaped around them.
// Each is a plain JSON config (examples/indigo.json, examples/geometric.json): its own palette, its own subset of
// shapes and patterns, and nine layouts. The same files drive the CLI examples.

import { readFileSync } from 'node:fs';

const load = (name) => JSON.parse(readFileSync(new URL(`../${name}.json`, import.meta.url), 'utf8'));

export const INDIGO = load('indigo');
export const GEOMETRIC = load('geometric');
/** the layouts both share, and the size each is drawn at */
export const LAYOUTS = INDIGO.layouts;
export const SIZES = INDIGO.sizes;
