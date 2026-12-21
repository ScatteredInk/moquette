// The default of every option that has a constant one, written once: the drawing code reads its defaults from here, and
// the reference prints them. A default that depends on something else (border's join, text's font, a shape's centre, the
// look's windows) stays in the code that works it out.

/** the colour rules' defaults (the same object as moquette/unstable's DEFAULT_RULES) */
export const RULES = Object.freeze({
  rhythm: [0, 1, 0, 0, 1, 0, 1, 0], // 1 = a loud base; roughly 3 in 8 designs
  maxLoudAccents: 2, // on a quiet base; a loud base takes at most one loud accent
  minContrast: 1.5, // accents should stand off the base at least this much (WCAG ratio)
  neighboursShare: false, // may a design reuse its predecessor's colours as accents?
});

const freeze = (o) => {
  for (const v of Object.values(o))
    if (v && typeof v === "object" && !Object.isFrozen(v)) freeze(v);
  return Object.freeze(o);
};

/**
 * The constant defaults: node kind → option → value for pattern and layout nodes; `part` for a built shape's parts;
 * `look` for the look's own keys, `palette` for the palette's and `rules` for the colour rules'. The table is frozen.
 */
export const DEFAULTS = freeze({
  // pattern nodes
  shape: { size: 1, rotate: 0 },
  line: { size: 1, rotate: 0, width: 0.06, cap: "butt" },
  repeat: {
    lattice: "square",
    across: 2,
    aspect: 1,
    offset: 0,
    bleed: 0,
    size: 1,
  },
  concentric: { count: 200 },
  rays: { at: [0.5, 0.5], from: 0 },
  subdivide: { ratio: 0.5, min: 1, ruleColour: "ink" },
  // layout nodes
  split: { rule: 0, ruleColour: "ink" },
  edge: { side: "left", thickness: 0.1, colour: "contrast" },
  cutout: {
    windowSlot: "window",
    at: [0.5, 0.5],
    size: 0.6,
    colour: "base",
    strokeWidth: 0,
  },
  panels: { count: { 0: 3 }, rule: 0, ruleColour: "ink", jitter: 0 },
  border: { thickness: 14, corner: "ink" },
  box: { at: [0, 0], size: [1, 1] },
  text: {
    case: "none",
    rotate: 0,
    pad: 0,
    lines: 3,
    leading: 1.15,
    tracking: 0,
    fit: "shrink",
    size: 0.5,
    valign: "top",
    align: "left",
    colour: "ink",
    light: "base",
  },
  // a built shape's parts
  part: { size: 1, at: [0.5, 0.5], rotate: 0, cut: false },
  // the look
  look: { accents: 3, spread: true },
  palette: { ink: "#000000" },
  rules: RULES,
});
