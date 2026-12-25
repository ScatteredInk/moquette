/**
 * Creates a generator from a look: a palette, fonts, the motifs, window shapes, patterns and layouts to use, and the size of each layout.
 * Without a palette, only what geometry needs is checked (layouts, fonts, shapes and sizes); colour slots, `patterns` and
 * `slots` are kept but neither checked nor read, designs hold only layout choices, and the calls that need colours throw.
 *
 * A look whose `moquette` names the version its designs were approved under is refused when this version may draw them
 * differently: before 1.0, when it names another minor version; from 1.0, another major version; older or newer.
 * `options.upgrading` makes the generator anyway. A look without `moquette` is never refused for its version.
 * @param {import('./types.js').GeneratorConfig} look
 * @param {import('./types.js').CreateGeneratorOptions} [opts]
 * @returns {import('./types.js').Generator}
 * @throws {Error} if no design can meet what the look's roles need, or the look names an unknown pattern, shape, colour slot or layout;
 *   if it says its colours in the form of 0.4, with the roles to write in their place;
 *   if a perturbation in `perturbations` has a mistake in it, a library one's name or a use that comes back to it, naming
 *   the place;
 *   if a built shape in `userShapes` has a part it refuses, names a shape that doesn't exist or reaches itself;
 *   if the look's `moquette` isn't major.minor, or names another version, naming both, unless `options.upgrading` is true;
 *   if a fixed design names a layout, colour, pattern, window or alternative the look doesn't have, or lacks a choice its
 *   layout draws, naming the layout and the field; if a layout with a fixed design reads the item (text, param, lookup, a
 *   cutout's content or an 'auto' part, in the layout, a pattern its fixed design reaches or a built shape), naming the node;
 *   if a variant has a setting a variant can't hold, or the look it makes is refused for any of these reasons, naming the
 *   variant; if a byVariant names a variant the look doesn't have, or lacks an entry for one; if a fixed
 *   design in a look with variants names none it has;
 *   if a choice in `choices` has no values, one twice, or one that isn't a name; if a byChoice names a choice the look
 *   doesn't have or a value the choice doesn't, or lacks an entry for one;
 *   if options has a key createGenerator doesn't have
 */
export function createGenerator(look: import("./types.js").GeneratorConfig, opts?: import("./types.js").CreateGeneratorOptions): import("./types.js").Generator;
