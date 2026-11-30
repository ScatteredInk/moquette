// A generator: the user's look. Their palette plus their chosen motifs, window shapes, patterns and layouts.
// compose() turns a sequence of items into designs; draw() renders a design into any of the generator's layouts.

import { hash, rng } from './random.js';
import { own } from './util.js';
import { colourScheme } from './colour.js';
import { RECIPES, RECIPE_SHAPES, recipe, isOpen } from './recipes.js';
import { checkConfig } from './validate.js';
import { SHAPES, checkShape, shapeCommands } from './geometry.js';
import { renderLayout, rolesOf } from './layouts.js';

// an item never repeats its predecessor's choice when there is another; with `counts` (config.spread, the default) it also
// picks among the options used least so far, so choices are spread evenly over a sequence; one random draw breaks the tie
const pickFrom = (R, list, avoid, counts) => {
  let pool = list.length > 1 && avoid !== undefined ? list.filter((x) => x !== avoid) : list;
  if (counts) { const least = Math.min(...pool.map((x) => counts.get(x) || 0)); pool = pool.filter((x) => (counts.get(x) || 0) === least); }
  return pool[Math.floor(R() * pool.length)];
};
const tally = (counts, key, value) => { const m = counts.get(key) || counts.set(key, new Map()).get(key); m.set(value, (m.get(value) || 0) + 1); return m; };
// SVG ids: an id given to draw must be a valid name; the default is built from the layout, the design and the size,
// so one design drawn at two sizes on one page gets distinct ids
const ID = /^[A-Za-z_][\w.-]*$/;
const idPrefix = (given, name, design, w, h) => {
  if (given !== undefined) {
    if (!ID.test(String(given))) throw new Error(`"${given}" can't be an SVG id: use letters, digits, _ . and -, starting with a letter or _`);
    return String(given);
  }
  return `${String(name).replace(/[^\w.-]/g, '_').replace(/^(?![A-Za-z_])/, 'm')}${design.variant.toString(36)}-${Math.round(w)}x${Math.round(h)}`;
};
// an item: { seed, pinned }, or a bare string or number as its seed
const PINNABLE = ['base', 'accents', 'patterns', 'windows', 'layouts', 'variant', 'contrast'];
const asItem = (item, i) => {
  if (typeof item === 'string' || typeof item === 'number') item = { seed: item };
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`item ${i} must be an object with a seed, or a seed`);
  if (typeof item.seed !== 'string' && typeof item.seed !== 'number') throw new Error(`item ${i} needs a seed: a string or a number`);
  for (const k of Object.keys(item)) if (k !== 'seed' && k !== 'pinned') throw new Error(`item ${i} has "${k}"; an item has only seed and pinned`);
  if (item.pinned !== undefined) {
    if (!item.pinned || typeof item.pinned !== 'object') throw new Error(`item ${i}: pinned must be an object`);
    for (const k of Object.keys(item.pinned)) if (!PINNABLE.includes(k)) throw new Error(`item ${i}: "${k}" can't be pinned; a design has ${PINNABLE.join(', ')}`);
  }
  return item;
};
// Both spellings are accepted for every British/American pair; configs are normalised to the British spelling once,
// when the generator is made. Keys: color → colour, ruleColor → ruleColour, colors → colours. Values: center → centre,
// miter → mitre.
const KEY_ALIASES = { color: 'colour', colors: 'colours', ruleColor: 'ruleColour' };
const VALUE_ALIASES = { center: 'centre', miter: 'mitre' };
export function britishSpelling(x) {
  if (Array.isArray(x)) return x.map(britishSpelling);
  if (typeof x === 'string') return VALUE_ALIASES[x] ?? x;
  if (!x || typeof x !== 'object') return x;
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    const key = KEY_ALIASES[k] ?? k;
    if (key !== k && Object.hasOwn(x, key)) throw new Error(`both "${k}" and "${key}" are given; use one`);
    out[key] = britishSpelling(v);
  }
  return out;
}
const isLayout = (x) => x && typeof x === 'object' && typeof x.type === 'string';

/**
 * Creates a generator from a palette and a selection of motifs, window shapes, patterns and layouts.
 * @param {import('./types.js').GeneratorConfig} config
 * @returns {import('./types.js').Generator}
 * @throws {Error} if the palette has fewer than accents + 3 colours, or the config names an unknown pattern, shape or layout
 */
export function createGenerator(config) {
  if (!config || typeof config !== 'object') throw new Error('createGenerator needs a config: { palette, layouts, … }');
  config = { ...config, palette: britishSpelling(config.palette), layouts: britishSpelling(config.layouts), recipes: britishSpelling(config.recipes) };
  for (const name of Object.keys(config.userShapes || {})) {
    if (Object.hasOwn(SHAPES, name) || Object.hasOwn(RECIPE_SHAPES, name) || /^(star|polygon)\(/.test(name)) throw new Error(`userShapes: "${name}" is a built-in shape; give yours another name`);
  }
  for (const name of Object.keys(config.recipes || {})) {
    if (Object.hasOwn(RECIPES, name)) throw new Error(`recipes: "${name}" is a built-in recipe; give yours another name`);
  }
  checkConfig(config.layouts, config.recipes);
  const { palette, layouts, accents = 3, rules, spread = true } = config;
  const scheme = colourScheme(palette, accents, rules);

  const userShapes = Object.fromEntries(Object.entries(config.userShapes || {}).map(([k, v]) => [k, checkShape(k, v)]));
  const allShapes = { ...RECIPE_SHAPES, ...userShapes };
  const recipes = { ...RECIPES, ...(config.recipes || {}) };
  // motifs fill the open recipes' shape slot; windows are the shapes a cutout may take from the design
  const motifs = config.motifs || [];
  for (const s of motifs) shapeCommands(s, allShapes);
  const windows = config.windows || motifs.filter((s) => !['bar', 'arc', 'band', 'lens'].includes(s));
  for (const s of windows) shapeCommands(s, allShapes);
  // by default every recipe, leaving out open ones when there are no motifs to fill them
  const patterns = config.patterns || Object.keys(recipes).filter((p) => motifs.length || !isOpen(p, recipes));
  for (const p of patterns) {
    if (!Object.hasOwn(recipes, p)) throw new Error(`"${p}" is not a pattern`);
    if (isOpen(p, recipes) && !motifs.length) throw new Error(`"${p}" needs motifs to fill it: give the generator some motifs`);
  }
  // every pattern a design can choose: fixed ones by name, open ones once per shape
  const expand = (list) => list.flatMap((p) => (isOpen(p, recipes) ? motifs.map((s) => `${p}(${s})`) : [p]));
  const choices = expand(patterns);
  // a slot can be limited to some of the patterns, e.g. a border's slot to ones that read in a thin strip
  const roleChoices = {};
  for (const [role, list] of Object.entries(config.slots || {})) {
    for (const p of list) if (!patterns.includes(p)) throw new Error(`slots: "${role}" lists "${p}", which isn't one of this generator's patterns`);
    roleChoices[role] = expand(list);
  }

  if (!layouts || !Object.keys(layouts).length) throw new Error('a generator needs at least one layout');
  const alternatives = {};
  for (const [name, l] of Object.entries(layouts)) {
    alternatives[name] = isLayout(l) ? null : Object.keys(l);
    if (!isLayout(l) && (!alternatives[name].length || !Object.values(l).every(isLayout))) throw new Error(`layout "${name}" must be a layout or { name: layout, … }`);
  }
  const fonts = config.fonts || {};
  for (const [name, f] of Object.entries(fonts)) {
    if (typeof f === 'string') throw new Error(`font "${name}" is a file path: load it with loadFont (the CLI loads paths in a config for you)`);
    if (!f || f.kind !== 'moquette-font') throw new Error(`font "${name}" must be a font loaded with loadFont`);
  }
  const roles = { patterns: new Set(), windows: new Set() };
  for (const l of Object.values(layouts)) for (const one of isLayout(l) ? [l] : Object.values(l)) rolesOf(one, roles);
  if (roles.windows.size && !windows.length) throw new Error('a layout has a cutout shaped by the design: give the generator windows (or motifs)');

  const checkPattern = (name) => recipe(name, recipes, motifs) && choices.includes(name)
    ? name : (() => { throw new Error(`"${name}" is not one of this generator's patterns`); })();

  /**
   * Designs, composed oldest first: each depends only on the items before it, so a new item never changes an earlier design.
   * Anything pinned wins, and a pinned design still counts as a neighbour.
   * @param {import('./types.js').Item[]} items
   * @returns {import('./types.js').Design[]}
   */
  function compose(items) {
    if (!Array.isArray(items)) throw new Error('compose takes an array of items, e.g. [{ seed: "first-post" }]');
    items = items.map(asItem);
    // a pinned slot must be one of this generator's (a design drawn later may carry extra slots; a pin can't add them)
    items.forEach(({ pinned = {} }, i) => {
      for (const role of Object.keys(pinned.patterns || {})) if (!roles.patterns.has(role)) throw new Error(`item ${i}: "${role}" is not one of this generator's pattern slots: ${[...roles.patterns].sort().join(', ')}`);
      for (const role of Object.keys(pinned.windows || {})) if (!roles.windows.has(role)) throw new Error(`item ${i}: "${role}" is not one of this generator's window slots${roles.windows.size ? `: ${[...roles.windows].sort().join(', ')}` : ' (it has none)'}`);
    });
    const used = new Set(), out = [], counts = new Map(), seen = (key) => (spread ? counts.get(key) || counts.set(key, new Map()).get(key) : undefined);
    items.forEach(({ seed, pinned = {} }, n) => {
      // every choice draws from its own stream, keyed by the seed and what is being chosen, so adding a role, a shape role or
      // a layout with alternatives to the config leaves every other choice of every design as it was
      const R = (key) => rng(hash(`${seed}\u0000${key}`)), prev = out[n - 1];
      const { base, accents: acc } = scheme.choose(R('base'), R('accents'), n, used, prev, pinned);
      used.add(base);
      const pats = {};
      for (const role of [...roles.patterns].sort()) pats[role] = pickFrom(R(`pattern:${role}`), roleChoices[role] || choices, prev?.patterns[role], seen(`p:${role}`));
      Object.assign(pats, pinned.patterns);
      const shp = {};
      for (const role of [...roles.windows].sort()) shp[role] = pickFrom(R(`shape:${role}`), windows, prev?.windows[role], seen(`s:${role}`));
      Object.assign(shp, pinned.windows);
      const lay = {};
      for (const [name, alts] of Object.entries(alternatives)) if (alts) lay[name] = pickFrom(R(`layout:${name}`), alts, undefined, seen(`l:${name}`));
      Object.assign(lay, pinned.layouts);
      const variant = pinned.variant ?? Math.floor(R('variant')() * 1e6);
      const design = { base, accents: acc, patterns: pats, windows: shp, variant };
      if (Object.keys(lay).length) design.layouts = lay;
      if (pinned.contrast) design.contrast = pinned.contrast;
      check(design);
      for (const [role, p] of Object.entries(pats)) tally(counts, `p:${role}`, p);
      for (const [role, p] of Object.entries(shp)) tally(counts, `s:${role}`, p);
      for (const [name, a] of Object.entries(lay)) tally(counts, `l:${name}`, a);
      out.push(design);
    });
    return out;
  }

  /**
   * Refuse a design that names anything outside this generator.
   * @param {import('./types.js').Design} design
   * @returns {import('./types.js').Design}
   */
  function check(design) {
    if (!design || typeof design !== 'object') throw new Error('a design must be an object, as compose returns');
    scheme.hex(design.base);
    if (!Array.isArray(design.accents) || design.accents.length !== accents) throw new Error(`a design needs exactly ${accents} accents`);
    design.accents.forEach(scheme.hex);
    if (design.accents.includes(design.base)) throw new Error(`the design's base "${design.base}" is also one of its accents; a design's base and accents must be different colours`);
    if (design.contrast) scheme.hex(design.contrast);
    for (const role of roles.patterns) if (!design.patterns?.[role]) throw new Error(`the design has no pattern for "${role}"`);
    for (const [role, name] of Object.entries(design.patterns)) {
      checkPattern(name);
      if (roleChoices[role] && !roleChoices[role].includes(name)) throw new Error(`"${name}" isn't one of the patterns allowed for "${role}"`);
    }
    for (const role of roles.windows) if (!design.windows?.[role]) throw new Error(`the design has no window shape for "${role}"`);
    for (const s of Object.values(design.windows || {})) if (!windows.includes(s)) throw new Error(`"${s}" is not one of this generator's windows`);
    for (const [name, alt] of Object.entries(design.layouts || {})) {
      if (!alternatives[name] || !alternatives[name].includes(alt)) throw new Error(`"${alt}" is not an alternative of layout "${name}"`);
    }
    if (!Number.isInteger(design.variant)) throw new Error('a design needs a whole-number variant');
    return design;
  }

  /**
   * Draw a design into one of the generator's layouts.
   * @param {import('./types.js').Design} design
   * @param {string} name
   * @param {number} w
   * @param {number} h
   * @param {import('./types.js').DrawOptions} [opts]
   * @returns {import('./types.js').DrawResult}
   */
  function draw(design, name, w, h, opts = {}) {
    check(design);
    if (!(Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0)) throw new Error(`draw needs a width and height above 0; got ${w} × ${h}`);
    const l = own(layouts, name);
    if (!l) throw new Error(`"${name}" is not one of this generator's layouts`);
    const layout = isLayout(l) ? l : l[design.layouts?.[name] ?? Object.keys(l)[0]];
    const { body, anchors } = renderLayout(layout, w, h, {
      design, colours: scheme.roles(design), params: opts.params || {}, content: opts.content || {}, text: opts.text || {}, fonts,
      idPrefix: idPrefix(opts.id, name, design, w, h),
      pattern: (role) => recipe(design.patterns[role], recipes, motifs),
      paintOpts: { recipes, shapes: allShapes, minCell: opts.minCell ?? 1, params: opts.params || {}, budget: { n: 0 } },
    });
    if (opts.preserveAspectRatio && !/^(none|x(Min|Mid|Max)Y(Min|Mid|Max)( (meet|slice))?)$/.test(opts.preserveAspectRatio)) {
      throw new Error(`"${opts.preserveAspectRatio}" is not a preserveAspectRatio value`);
    }
    const par = opts.preserveAspectRatio ? ` preserveAspectRatio="${opts.preserveAspectRatio}"` : '';
    const svg = opts.inner ? body : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${par}>${body}</svg>`;
    return { svg, anchors };
  }

  return {
    compose, draw, check,
    hex: scheme.hex,
    vocabulary: {
      colours: scheme.names.slice(), patterns: choices.slice(), motifs: motifs.slice(), windows: windows.slice(),
      layouts: Object.keys(layouts), fonts: Object.keys(fonts), slots: { patterns: [...roles.patterns].sort(), windows: [...roles.windows].sort() },
    },
  };
}

