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
  among,
  param,
  lookup,
  byVariant,
  byChoice,
  byContrast,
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
  perturb,
} from "./patterns.js";
export {
  split,
  fill,
  solid,
  over,
  around,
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
export { toDarkness } from "./to-darkness.js";
export {
  push,
  swell,
  twist,
  flow,
  hole,
  wrap,
  thicken,
  slip,
  spin,
  reflect,
  use,
  each,
  beside,
  distance,
  darkness,
  bump,
  dome,
  teeth,
  wave,
  ramp,
  add,
  subtract,
  multiply,
  divide,
  largest,
  smallest,
  PERTURBATIONS,
} from "./perturbations.js";
export { PATTERNS } from "./catalogue.js";
export { DEFAULT_ROLES } from "./roles.js";
export { SHAPES, star, polygon, hankin } from "./geometry.js";

/** @typedef {import('./types.js').GeneratorConfig} GeneratorConfig */
/** @typedef {import('./types.js').CreateGeneratorOptions} CreateGeneratorOptions */
/** @typedef {import('./types.js').Generator} Generator */
/** @typedef {import('./types.js').Palette} Palette */
/** @typedef {import('./types.js').PaletteColours} PaletteColours */
/** @typedef {import('./types.js').ColourRole} ColourRole */
/** @typedef {import('./types.js').ChosenRole} ChosenRole */
/** @typedef {import('./types.js').Variant} Variant */
/** @typedef {import('./types.js').VariantPalette} VariantPalette */
/** @typedef {import('./types.js').VariantOption} VariantOption */
/** @typedef {import('./types.js').Design} Design */
/** @typedef {import('./types.js').Item} Item */
/** @typedef {import('./types.js').ImagePart} ImagePart */
/** @typedef {import('./types.js').ImageDarkness} ImageDarkness */
/** @typedef {import('./types.js').DarknessOptions} DarknessOptions */
/** @typedef {import('./types.js').DarknessReliefOptions} DarknessReliefOptions */
/** @typedef {import('./types.js').Collection} Collection */
/** @typedef {import('./types.js').ComposeOptions} ComposeOptions */
/** @typedef {import('./types.js').ComposeResult} ComposeResult */
/** @typedef {import('./types.js').OptionsOptions} OptionsOptions */
/** @typedef {import('./types.js').ChooseOptions} ChooseOptions */
/** @typedef {import('./types.js').DesignPart} DesignPart */
/** @typedef {import('./types.js').ChangesOptions} ChangesOptions */
/** @typedef {import('./types.js').ChangeError} ChangeError */
/** @typedef {import('./types.js').FixedChange} FixedChange */
/** @typedef {import('./types.js').LookChange} LookChange */
/** @typedef {import('./types.js').LookChanges} LookChanges */
/** @typedef {import('./types.js').ChangesSinceOptions} ChangesSinceOptions */
/** @typedef {import('./types.js').VersionChange} VersionChange */
/** @typedef {import('./types.js').VersionChanges} VersionChanges */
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
/** @typedef {import('./types.js').UserShapes} UserShapes */
/** @typedef {import('./types.js').Font} Font */
/** @typedef {import('./types.js').ColourSlot} ColourSlot */
/** @typedef {import('./types.js').Matrix} Matrix */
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
/** @typedef {import('./types.js').GroundNode} GroundNode */
/** @typedef {import('./types.js').ShapeNode} ShapeNode */
/** @typedef {import('./types.js').LineNode} LineNode */
/** @typedef {import('./types.js').LayersNode} LayersNode */
/** @typedef {import('./types.js').RepeatNode} RepeatNode */
/** @typedef {import('./types.js').ConcentricNode} ConcentricNode */
/** @typedef {import('./types.js').RaysNode} RaysNode */
/** @typedef {import('./types.js').TurnNode} TurnNode */
/** @typedef {import('./types.js').SkewNode} SkewNode */
/** @typedef {import('./types.js').SubdivideNode} SubdivideNode */
/** @typedef {import('./types.js').RefNode} RefNode */
/** @typedef {import('./types.js').PerturbNode} PerturbNode */
/** @typedef {import('./types.js').PerturbationSettings} PerturbationSettings */
/** @typedef {import('./types.js').LayoutPerturbNode} LayoutPerturbNode */
/** @typedef {import('./types.js').Perturbation} Perturbation */
/** @typedef {import('./types.js').MoveNode} MoveNode */
/** @typedef {import('./types.js').ReliefNode} ReliefNode */
/** @typedef {import('./types.js').Relief} Relief */
/** @typedef {import('./types.js').EachOptions} EachOptions */
/** @typedef {import('./types.js').Setting} Setting */
/** @typedef {import('./types.js').SplitNode} SplitNode */
/** @typedef {import('./types.js').FillNode} FillNode */
/** @typedef {import('./types.js').SolidNode} SolidNode */
/** @typedef {import('./types.js').OverNode} OverNode */
/** @typedef {import('./types.js').AroundNode} AroundNode */
/** @typedef {import('./types.js').EdgeNode} EdgeNode */
/** @typedef {import('./types.js').CutoutNode} CutoutNode */
/** @typedef {import('./types.js').PanelsNode} PanelsNode */
/** @typedef {import('./types.js').BorderNode} BorderNode */
/** @typedef {import('./types.js').AnchorNode} AnchorNode */
/** @typedef {import('./types.js').TextNode} TextNode */
/** @typedef {import('./types.js').BoxNode} BoxNode */
/** @typedef {import('./types.js').CycleNode} CycleNode */
/** @typedef {import('./types.js').PickNode} PickNode */
/** @typedef {import('./types.js').RangeNode} RangeNode */
/** @typedef {import('./types.js').ChanceNode} ChanceNode */
/** @typedef {import('./types.js').StepNode} StepNode */
/** @typedef {import('./types.js').OnceNode} OnceNode */
/** @typedef {import('./types.js').SharedNode} SharedNode */
/** @typedef {import('./types.js').ParamNode} ParamNode */
/** @typedef {import('./types.js').LookupNode} LookupNode */
/** @typedef {import('./types.js').ByVariantNode} ByVariantNode */
/** @typedef {import('./types.js').ByChoiceNode} ByChoiceNode */
/** @template T @typedef {import('./types.js').Value<T>} Value */
