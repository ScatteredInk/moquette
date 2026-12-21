// moquette: one look across many layouts, from a palette you supply.
export { createGenerator } from "./generator.js";
export { version } from "./version.js";
export {
  checkCollection,
  parseCollection,
  formatCollection,
} from "./collection.js";
export {
  cycle,
  cycleBy,
  pick,
  range,
  step,
  chance,
  once,
  shared,
  param,
  lookup,
} from "./values.js";
export {
  ground,
  shape,
  line,
  layers,
  repeat,
  row,
  concentric,
  rays,
  turn,
  skew,
  subdivide,
  ref,
} from "./patterns.js";
export {
  split,
  fill,
  solid,
  over,
  edge,
  cutout,
  panels,
  border,
  anchor,
  text,
  box,
} from "./layouts.js";
export { loadFont } from "./fonts.js";
export { toPng } from "./png.js";
export { PATTERNS } from "./catalogue.js";
export { SHAPES, star, polygon, hankin } from "./geometry.js";

/** @typedef {import('./types.js').GeneratorConfig} GeneratorConfig */
/** @typedef {import('./types.js').CreateGeneratorOptions} CreateGeneratorOptions */
/** @typedef {import('./types.js').Generator} Generator */
/** @typedef {import('./types.js').Palette} Palette */
/** @typedef {import('./types.js').PaletteOptions} PaletteOptions */
/** @typedef {import('./types.js').ColourRules} ColourRules */
/** @typedef {import('./types.js').Design} Design */
/** @typedef {import('./types.js').Item} Item */
/** @typedef {import('./types.js').ImagePart} ImagePart */
/** @typedef {import('./types.js').Collection} Collection */
/** @typedef {import('./types.js').ComposeOptions} ComposeOptions */
/** @typedef {import('./types.js').ComposeResult} ComposeResult */
/** @typedef {import('./types.js').OptionsOptions} OptionsOptions */
/** @typedef {import('./types.js').ChooseOptions} ChooseOptions */
/** @typedef {import('./types.js').DesignPart} DesignPart */
/** @typedef {import('./types.js').ChangesOptions} ChangesOptions */
/** @typedef {import('./types.js').LookChange} LookChange */
/** @typedef {import('./types.js').FixedChange} FixedChange */
/** @typedef {import('./types.js').ChangesSinceOptions} ChangesSinceOptions */
/** @typedef {import('./types.js').VersionChange} VersionChange */
/** @typedef {import('./types.js').RefitResult} RefitResult */
/** @typedef {import('./types.js').DrawOptions} DrawOptions */
/** @typedef {import('./types.js').DrawResult} DrawResult */
/** @typedef {import('./types.js').GeometryOptions} GeometryOptions */
/** @typedef {import('./types.js').Geometry} Geometry */
/** @typedef {import('./types.js').TextColourOptions} TextColourOptions */
/** @typedef {import('./types.js').Region} Region */
/** @typedef {import('./types.js').TextLine} TextLine */
/** @typedef {import('./types.js').Problem} Problem */
/** @typedef {import('./types.js').FieldRead} FieldRead */
/** @typedef {import('./types.js').AlternativeReads} AlternativeReads */
/** @typedef {import('./types.js').LayoutReads} LayoutReads */
/** @typedef {import('./types.js').PngOptions} PngOptions */
/** @typedef {import('./types.js').Box} Box */
/** @typedef {import('./types.js').Vocabulary} Vocabulary */
/** @typedef {import('./types.js').PatternNode} PatternNode */
/** @typedef {import('./types.js').LayoutNode} LayoutNode */
/** @typedef {import('./types.js').ValueNode} ValueNode */
/** @typedef {import('./types.js').ShapeCommands} ShapeCommands */
/** @typedef {import('./types.js').Font} Font */
/** @typedef {import('./types.js').ColourSlot} ColourSlot */
/** @typedef {import('./types.js').Point} Point */
/** @typedef {import('./types.js').NodeOptions} NodeOptions */
/** @typedef {import('./types.js').ColourOption} ColourOption */
/** @typedef {import('./types.js').RuleColourOption} RuleColourOption */
/** @typedef {import('./types.js').ShapeOptions} ShapeOptions */
/** @typedef {import('./types.js').LineOptions} LineOptions */
/** @typedef {import('./types.js').RepeatOptions} RepeatOptions */
/** @typedef {import('./types.js').RowOptions} RowOptions */
/** @typedef {import('./types.js').ConcentricOptions} ConcentricOptions */
/** @typedef {import('./types.js').RaysOptions} RaysOptions */
/** @typedef {import('./types.js').SubdivideOptions} SubdivideOptions */
/** @typedef {import('./types.js').RefOptions} RefOptions */
/** @typedef {import('./types.js').LayoutOptions} LayoutOptions */
/** @typedef {import('./types.js').SplitOptions} SplitOptions */
/** @typedef {import('./types.js').FillOptions} FillOptions */
/** @typedef {import('./types.js').EdgeOptions} EdgeOptions */
/** @typedef {import('./types.js').CutoutOptions} CutoutOptions */
/** @typedef {import('./types.js').PanelsOptions} PanelsOptions */
/** @typedef {import('./types.js').BorderOptions} BorderOptions */
/** @typedef {import('./types.js').TextOptions} TextOptions */
/** @typedef {import('./types.js').BoxOptions} BoxOptions */
/** @template T @typedef {import('./types.js').Value<T>} Value */
