// The default of every option whose absence means one constant value, written once (off counts: false, 0 or "none"): the
// drawing code reads its defaults from here, and the reference prints them. A default that depends on something else
// (border's join, text's font, a shape's centre, the look's windows) stays in the code that works it out.

/** the colour rules' defaults (the same object as moquette/unstable's DEFAULT_RULES) */
export const RULES = Object.freeze({
  rhythm: [0, 1, 0, 0, 1, 0, 1, 0], // 1 = a loud base; roughly 3 in 8 designs
  maxLoudAccents: 2, // on a quiet base; a loud base takes at most one loud accent
  minContrast: 1.5, // accents should stand off the base at least this much (WCAG ratio)
  neighboursShare: false, // may a design reuse its predecessor's colours as accents?
});

// freezes the table and the lists and objects in it, but not RULES' insides: RULES is frozen at its top level only, as
// DEFAULT_RULES was before the table, so its rhythm list stays writable and a write to it doesn't start to throw
const freeze = (o) => {
  for (const v of Object.values(o))
    if (v && typeof v === "object" && !Object.isFrozen(v)) freeze(v);
  return Object.freeze(o);
};

/**
 * The constant defaults: node kind → option → value for pattern and layout nodes; `node` and `layout` for the options every
 * pattern node or layout node takes; `part` for a built shape's parts;
 * `look` for the look's own keys, `palette` for the palette's and `rules` for the colour rules'. Frozen, except `rules.rhythm` (see RULES).
 */
export const DEFAULTS = freeze({
  // every pattern node, and every layout node but an anchor
  node: { opacity: 1 },
  layout: { opacity: 1 },
  // pattern nodes
  shape: { size: 1, rotate: 0, stretch: false },
  line: {
    size: 1,
    rotate: 0,
    width: 0.06,
    cap: "butt",
    dash: false,
    dashOffset: 0,
  },
  repeat: {
    lattice: "square",
    across: 2,
    aspect: 1,
    offset: 0,
    bleed: 0,
    size: 1,
    overlap: false,
    clip: false,
    symmetry: "none",
  },
  concentric: { count: 200 },
  rays: { at: [0.5, 0.5], from: 0 },
  subdivide: {
    ratio: 0.5,
    min: 1,
    rule: 0,
    ruleColour: "ink",
    stop: false,
    clip: true,
  },
  // layout nodes
  fill: { strip: true, overprint: false },
  split: { rule: 0, ruleColour: "ink" },
  edge: { side: "left", thickness: 0.1, colour: "contrast" },
  cutout: {
    windowSlot: "window",
    fit: "cover",
    at: [0.5, 0.5],
    size: 0.6,
    rotate: 0,
    mirror: false,
    colour: "base",
    strokeWidth: 0,
    overprint: false,
  },
  panels: {
    count: { 0: 3 },
    rule: 0,
    ruleColour: "ink",
    jitter: 0,
    overprint: false,
  },
  border: { thickness: 14, corner: "ink", overprint: false },
  box: { at: [0, 0], size: [1, 1] },
  text: {
    case: "none",
    rotate: 0,
    pad: 0,
    lines: 3,
    leading: 1.15,
    tracking: 0,
    fit: "shrink",
    gap: 0,
    repeat: true,
    slight: [],
    equal: false,
    size: 0.5,
    valign: "top",
    align: "left",
    colour: "ink",
    light: "base",
    optional: false,
    overprint: false,
  },
  // a built shape's parts
  part: {
    size: 1,
    at: [0.5, 0.5],
    rotate: 0,
    mirror: false,
    cut: false,
    own: false,
  },
  // the look
  look: { accents: 3, spread: true },
  palette: { ink: "#000000" },
  rules: RULES,
});
