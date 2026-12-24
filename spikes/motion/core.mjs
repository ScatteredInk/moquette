// SPIKE, not library code. A design's moving version: the still drawing with a style sheet.
import { begin, end, css } from "../../src/motion-hook.js";

/** `{ svg, still, report }`: the moving drawing, the still one, and what moves */
export function animate(gen, item, layout, opts = {}) {
  const { speed, title, seconds = 6, ...drawOpts } = opts;
  const still = gen.draw(item, layout, drawOpts).svg;
  begin({ speed, title });
  let moving, M;
  try {
    moving = gen.draw(item, layout, drawOpts).svg;
  } finally {
    M = end();
  }
  const style = `<style>svg{--mq-d:${seconds}s}${css(M)}</style>`;
  return {
    still,
    svg: moving.replace(/^(<svg\b[^>]*>)/, `$1${style}`),
    report: M.report,
    moves: M.rules.size > 0,
  };
}
