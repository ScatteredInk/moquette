// Build-time helpers for the docs: every picture in the site is drawn here by the library itself.
import { readFileSync } from 'node:fs';
import * as stable from '../../src/index.js';
import * as unstable from '../../src/unstable.js';
import { RECIPE_SHAPES } from '../../src/recipes.js';

const lib = { ...stable, ...unstable };
export { lib };

/** colour roles used for the grammar examples */
export const ROLES = { base: '#22356b', a: '#e9a23b', b: '#f3ecdc', c: '#d9452b', contrast: '#7fa7c9', ink: '#14161b' };

let n = 0;
/** draw a pattern into a w×h region and wrap it as an <svg> */
export function svgOf(pattern, w = 160, h = 160, { colours = ROLES, seed = 'docs', recipes = lib.RECIPES, shapes = RECIPE_SHAPES } = {}) {
  const id = `d${(n++).toString(36)}`;
  const body = lib.paint(lib.fit(pattern, w, h), lib.region(0, 0, w, h), { colours, seed, id, recipes, shapes });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img">${body}</svg>`;
}

/** run example code with the library's exports in scope; the code is an expression or ends with `return` */
export function run(code) {
  const names = Object.keys(lib);
  const body = /\breturn\b/.test(code) ? code : `return (${code});`;
  return new Function(...names, body)(...names.map((k) => lib[k]));
}

/** strip the width/height attributes so an SVG scales to its container */
export const fluid = (svg) => svg.replace(/ width="[\d.]+" height="[\d.]+"/, '');

/** highlight code with VitePress's own code-block markup, so it takes the site's light and dark styles */
export async function highlight(code, lang = 'js') {
  const { codeToHtml } = await import('shiki');
  const html = await codeToHtml(code, { lang, themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false });
  return `<div class="language-${lang} vp-adaptive-theme"><span class="lang">${lang}</span>${html.replace(/<pre class="shiki([^"]*)"[^>]*>/, '<pre class="shiki$1 vp-code" tabindex="0">')}</div>`;
}

/** an example config from examples/, with its font paths loaded */
export function loadExample(name) {
  const config = JSON.parse(readFileSync(new URL(`../../examples/${name}.json`, import.meta.url), 'utf8'));
  for (const [k, f] of Object.entries(config.fonts || {})) config.fonts[k] = lib.loadFont(readFileSync(new URL(`../../examples/${typeof f === 'string' ? f : f.path}`, import.meta.url)), typeof f === 'string' ? {} : { variation: f.variation });
  return config;
}
/** the raw JSON text of an example config */
export const exampleSource = (name) => readFileSync(new URL(`../../examples/${name}.json`, import.meta.url), 'utf8');
