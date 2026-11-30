// Validation of a config's patterns and layouts when a generator is made, so a misspelt option or a malformed node is
// refused with its path (e.g. `layouts.card.children[1]: shape has no option "colr"`) instead of drawing nothing; and the
// normalisation of American spellings in a config to British ones.

import { VALUE_KINDS, isValue, COUNTS } from './values.js';
import { LATTICES, WALLPAPER } from './patterns.js';

// Options each kind of node takes, besides `type`. `when` (draw the node only when true) is common to every node.
const PATTERN_OPTIONS = {
  ground: ['colour'],
  shape: ['kind', 'colour', 'at', 'size', 'stretch', 'rotate', 'mirror', 'stroke', 'strokeWidth'],
  line: ['points', 'colour', 'width', 'cap', 'dash', 'dashOffset', 'at', 'size', 'rotate', 'mirror'],
  layers: ['children'],
  repeat: ['lattice', 'across', 'cell', 'aspect', 'offset', 'bleed', 'symmetry', 'group', 'clip', 'size', 'of', 'overlap', 'child'],
  concentric: ['at', 'from', 'step', 'ratio', 'count', 'child'],
  rays: ['at', 'count', 'from', 'colour'],
  turn: ['angle', 'child'],
  skew: ['angle', 'child'],
  subdivide: ['ratio', 'depth', 'min', 'stop', 'rule', 'ruleColour', 'child'],
  ref: ['name', 'depth', 'else'],
  strip: ['child'],
};
const PATTERN_REQUIRED = { shape: ['kind'], line: ['points'], layers: ['children'], repeat: ['child'], concentric: ['child'], rays: ['count'],
  turn: ['angle', 'child'], skew: ['angle', 'child'], subdivide: ['depth', 'child'], ref: ['name', 'depth'], strip: ['child'] };

const LAYOUT_OPTIONS = {
  split: ['axis', 'parts', 'rule', 'ruleColour'],
  fill: ['slot', 'strip'],
  solid: ['colour'],
  over: ['children'],
  edge: ['side', 'thickness', 'colour'],
  cutout: ['shape', 'windowSlot', 'at', 'size', 'stroke', 'strokeWidth', 'colour', 'duotone', 'child'],
  panels: ['slots', 'count', 'jitter', 'rule', 'ruleColour'],
  border: ['thickness', 'slot', 'join', 'corner'],
  anchor: [],
  text: ['field', 'font', 'size', 'colour', 'on', 'light', 'align', 'valign', 'case', 'tracking', 'leading', 'lines', 'fit', 'pad', 'rotate'],
  box: ['at', 'size', 'child'],
};
const LAYOUT_REQUIRED = { split: ['axis', 'parts'], fill: ['slot'], over: ['children'], panels: ['slots'], border: ['slot'], text: ['field'], box: ['child'] };
// fixed choices, checked when the option is a plain value (a value node is checked when it resolves)
const CHOICES = {
  'split.axis': ['x', 'y'], 'edge.side': ['left', 'right', 'top', 'bottom'], 'border.join': ['mitre', 'butt', 'corner'],
  'text.align': ['left', 'centre', 'right'], 'text.valign': ['top', 'middle', 'bottom'], 'text.case': ['none', 'upper'],
  'text.fit': ['shrink', 'none'], 'text.rotate': [0, 90, 270], 'shape.mirror': ['x', 'y'], 'line.mirror': ['x', 'y'],
  'line.cap': ['butt', 'round', 'square'], 'repeat.lattice': LATTICES, 'repeat.group': Object.keys(WALLPAPER),
};

const VALUE_OPTIONS = {
  cycle: ['by', 'values'], pick: ['values'], range: ['min', 'max'], chance: ['probability'],
  step: ['from', 'increment', 'by'], once: ['of', 'key'], shared: ['of', 'key'], param: ['name', 'otherwise'],
};
const VALUE_REQUIRED = { cycle: ['by', 'values'], pick: ['values'], range: ['min', 'max'], chance: ['probability'], step: ['from', 'increment', 'by'], once: ['of'], shared: ['of', 'key'], param: ['name'] };

// Both spellings are accepted for every British/American pair; configs are normalised to the British spelling once,
// when the generator is made. Keys: color → colour, ruleColor → ruleColour, colors → colours. Values: center → centre,
// miter → mitre.
const KEY_ALIASES = { color: 'colour', colors: 'colours', ruleColor: 'ruleColour' };
const VALUE_ALIASES = { center: 'centre', miter: 'mitre' };
/** a value with its American spelling replaced by the British one, for values that reach a node at draw time (e.g. params) */
export const britishValue = (x) => (typeof x === 'string' && Object.hasOwn(VALUE_ALIASES, x) ? VALUE_ALIASES[x] : x);
/** a config, or part of one, with American spellings of keys and values replaced by British ones */
export function britishSpelling(x) {
  if (Array.isArray(x)) return x.map(britishSpelling);
  if (typeof x === 'string') return britishValue(x);
  if (!x || typeof x !== 'object') return x;
  const out = {};
  for (const [k, v] of Object.entries(x)) {
    const key = Object.hasOwn(KEY_ALIASES, k) ? KEY_ALIASES[k] : k;
    if (key !== k && Object.hasOwn(x, key)) throw new Error(`both "${k}" and "${key}" are given; use one`);
    out[key] = britishSpelling(v);
  }
  return out;
}
// A text node's options are checked whatever their source: plain values when the generator is made, and every resolved
// value (from a value node or a param) when the node is drawn. Colour slots and font names are checked where they're used.
const isNumber = (x) => typeof x === 'number' && Number.isFinite(x);
const TEXT_VALUES = {
  size: [(x) => isNumber(x) && x > 0, 'a number above 0'],
  tracking: [isNumber, 'a number'],
  leading: [(x) => isNumber(x) && x > 0, 'a number above 0'],
  lines: [(x) => Number.isInteger(x) && x >= 1, 'a whole number, 1 or more'],
  pad: [(x) => isNumber(x) && x >= 0 && x < .5, 'a number from 0 up to but not including 0.5'],
};
/** why a text node's option can't take a value, or null if it can */
export function textOptionProblem(k, x) {
  const choices = CHOICES[`text.${k}`];
  if (choices) return choices.includes(x) ? null : `${JSON.stringify(x)} is not a choice for text's ${k}; use one of ${choices.join(', ')}`;
  const rule = TEXT_VALUES[k];
  return rule && !rule[0](x) ? `text's ${k} must be ${rule[1]}, not ${JSON.stringify(x)}` : null;
}

const fail = (path, msg) => { throw new Error(`${path}: ${msg}`); };
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const keysOf = (kind, table, extra) => [...table[kind], 'type', 'when', ...extra];

function checkKeys(node, kind, allowed, required, path, what) {
  for (const k of Object.keys(node)) {
    if (!allowed.includes(k)) fail(path, `${what} "${kind}" has no option "${k}"; its options are ${allowed.filter((a) => a !== 'type').join(', ')}`);
  }
  for (const k of required[kind] || []) if (node[k] === undefined) fail(path, `${what} "${kind}" needs "${k}"`);
}

/** a value: a constant, an array of values, or a value node */
function checkValue(v, path) {
  if (Array.isArray(v)) { v.forEach((x, i) => checkValue(x, `${path}[${i}]`)); return; }
  if (!isObject(v)) return;
  if (typeof v.value === 'string' && !VALUE_KINDS.includes(v.value)) fail(path, `"${v.value}" is not a kind of value; use one of ${VALUE_KINDS.join(', ')}`);
  if (!isValue(v)) return;
  checkKeys(v, v.value, [...VALUE_OPTIONS[v.value], 'value'], VALUE_REQUIRED, path, 'value');
  if ((v.value === 'cycle' || v.value === 'pick') && !(Array.isArray(v.values) && v.values.length)) fail(path, `${v.value} needs at least one value`);
  if ((v.value === 'cycle' || v.value === 'step') && !Object.hasOwn(COUNTS, v.by)) fail(`${path}.by`, `"${v.by}" is not something to ${v.value} by; use one of ${Object.keys(COUNTS).join(', ')}`);
  for (const [k, x] of Object.entries(v)) if (k !== 'value') checkValue(x, `${path}.${k}`);
}

function checkChoice(kind, k, x, path) {
  const choices = CHOICES[`${kind}.${k}`];
  if (choices && !isObject(x) && !choices.includes(x)) fail(`${path}.${k}`, `"${x}" is not a choice for ${kind}'s ${k}; use one of ${choices.join(', ')}`);
}

/** a pattern node, and everything inside it */
export function checkPattern(node, path) {
  if (!isObject(node)) fail(path, 'a pattern node must be an object with a "type"');
  if (!Object.hasOwn(PATTERN_OPTIONS, node.type)) fail(path, `"${node.type}" is not a kind of pattern node; use one of ${Object.keys(PATTERN_OPTIONS).join(', ')}`);
  checkKeys(node, node.type, keysOf(node.type, PATTERN_OPTIONS, ['key']), PATTERN_REQUIRED, path, 'pattern node');
  for (const [k, x] of Object.entries(node)) {
    if (k === 'type') continue;
    if (k === 'child' || k === 'else') checkPattern(x, `${path}.${k}`);
    else if (k === 'children') {
      if (!Array.isArray(x)) fail(`${path}.children`, 'must be an array of pattern nodes');
      x.forEach((c, i) => checkPattern(c, `${path}.children[${i}]`));
    } else if (k === 'points') {
      if (!Array.isArray(x) || x.length < 2 || x.some((p) => !Array.isArray(p) || p.length !== 2)) fail(`${path}.points`, 'must be a list of at least two [x, y] points');
    } else { checkChoice(node.type, k, x, path); checkValue(x, `${path}.${k}`); }
  }
}

/** a layout node, and everything inside it */
export function checkLayout(node, path) {
  if (!isObject(node)) fail(path, 'a layout node must be an object with a "type"');
  if (!Object.hasOwn(LAYOUT_OPTIONS, node.type)) fail(path, `"${node.type}" is not a kind of layout node; use one of ${Object.keys(LAYOUT_OPTIONS).join(', ')}`);
  checkKeys(node, node.type, keysOf(node.type, LAYOUT_OPTIONS, ['anchor']), LAYOUT_REQUIRED, path, 'layout node');
  for (const [k, x] of Object.entries(node)) {
    if (k === 'type' || k === 'anchor') continue;
    if (k === 'child') {
      checkLayout(x, `${path}.child`);
      if (node.type === 'cutout' && x.type !== 'fill') fail(`${path}.child`, 'a cutout is filled by a fill node; for a plain colour, use the cutout\'s colour');
    } else if (k === 'children') {
      if (!Array.isArray(x)) fail(`${path}.children`, 'must be an array of layout nodes');
      x.forEach((c, i) => checkLayout(c, `${path}.children[${i}]`));
    } else if (k === 'parts') {
      if (!Array.isArray(x) || !x.length) fail(`${path}.parts`, 'must be a list of [size, layout node] pairs');
      x.forEach((p, i) => {
        if (!Array.isArray(p) || p.length !== 2) fail(`${path}.parts[${i}]`, 'must be a [size, layout node] pair');
        if (p[0] !== '*') checkValue(p[0], `${path}.parts[${i}][0]`);
        checkLayout(p[1], `${path}.parts[${i}][1]`);
      });
    } else if (k === 'slots') {
      if (!Array.isArray(x) || !x.length || x.some((r) => typeof r !== 'string')) fail(`${path}.slots`, 'must be a list of pattern slot names');
    } else if (k === 'slot' || k === 'field') {
      if (typeof x !== 'string' || !x) fail(`${path}.${k}`, 'must be a name');
    } else if (k === 'corner' && isObject(x) && typeof x.type === 'string') checkPattern(x, `${path}.corner`);
    else if (node.type === 'text') {
      checkValue(x, `${path}.${k}`);
      const problem = isValue(x) ? null : textOptionProblem(k, x);
      if (problem) fail(`${path}.${k}`, problem);
    } else { checkChoice(node.type, k, x, path); checkValue(x, `${path}.${k}`); }
  }
}

/** a generator's layouts (single layouts, or sets of named alternatives) and its own patterns */
export function checkConfig(layouts, patterns) {
  for (const [name, l] of Object.entries(layouts || {})) {
    if (isObject(l) && typeof l.type === 'string') checkLayout(l, `layouts.${name}`);
    else if (isObject(l) && Object.keys(l).length) for (const [alt, a] of Object.entries(l)) checkLayout(a, `layouts.${name}.${alt}`);
    else fail(`layouts.${name}`, 'must be a layout node, or named alternatives { name: layout node }');
  }
  for (const [name, r] of Object.entries(patterns || {})) checkPattern(r, `patterns.${name}`);
}
