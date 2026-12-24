/**
 * The outline of the star polygon {n/k}: tips on a circle of diameter 1, the first pointing up.
 * @param {number} n  points, a whole number from 5 to 360
 * @param {number} k  how many points each edge skips, a whole number from 2 to below n/2
 * @returns {import('./types.js').ShapeCommands}
 * @throws {Error} if {n/k} is not a star polygon, or n is above 360
 */
export function star(n: number, k: number): import("./types.js").ShapeCommands;
/**
 * A regular n-gon inscribed in the circle of diameter 1, a vertex at the top.
 * @param {number} n  sides, a whole number from 3 to 360
 * @returns {import('./types.js').ShapeCommands}
 * @throws {Error} if n is not a whole number from 3 to 360
 */
export function polygon(n: number): import("./types.js").ShapeCommands;
/** check a user shape: a list of M/L/A/C/Q/Z commands with finite numbers */
export function checkShape(name: any, cmds: any): any[];
/**
 * Hankin's construction: from the midpoint of one edge of a regular n-gon (apothem .5, that edge's outward normal along +x),
 * a line at `contact` degrees to the edge, running until it meets its mirror image from the neighbouring edge.
 * Repeated with dn symmetry, this one line draws the whole star.
 * @param {number} n  sides of the polygon
 * @param {number} contact  the angle in degrees between the line and the edge
 * @returns {Array<[number, number]>}  the line's two points, for line()
 * @throws {Error} if the line never meets its mirror image
 */
export function hankin(n: number, contact: number): Array<[number, number]>;
/**
 * The built-in shapes, by name, as path commands in the unit box. Read-only.
 * @type {Readonly<Record<string, import('./types.js').ShapeCommands>>}
 */
export const SHAPES: Readonly<Record<string, import("./types.js").ShapeCommands>>;
