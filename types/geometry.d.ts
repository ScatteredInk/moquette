/** the outline of the star polygon {n/k}: tips on a circle of diameter 1, the first pointing up */
export function star(n: any, k: any): any[][];
/** a regular n-gon inscribed in the unit circle of diameter 1, a vertex at the top */
export function polygon(n: any): any[][];
/** check a user shape: a list of M/L/A/Z commands with finite numbers */
export function checkShape(name: any, cmds: any): any[];
/** design a shape up by name: built-in, parametric (star(n,k), polygon(n)) or one of the user's */
export function shapeCommands(kind: any, user?: {}): any;
/** SVG path data for commands under a matrix; arcs need a similarity (uniform scale), which callers guarantee */
export function pathData(cmds: any, m: any): string;
/**
 * Hankin's construction: from the midpoint of one edge of a regular n-gon (apothem .5, that edge's outward normal along +x),
 * a line at `contact` degrees to the edge, running until it meets its mirror image from the neighbouring edge.
 * Repeated with dn symmetry, this one line draws the whole star.
 */
export function hankin(n: any, contact: any): number[][];
export function round(n: any): number;
export const IDENTITY: number[];
export function mul(m: any, n: any): any[];
export function translate(x: any, y: any): any[];
export function scale(x: any, y?: any): any[];
export function shear(t: any): any[];
export function rotate(deg: any): any[];
export function apply(m: any, x: any, y: any): any[];
export function det(m: any): number;
export function scaleOf(m: any): number;
export function polygonPath(...pts: any[]): any[][];
export namespace SHAPES {
    let square: any[][];
    let circle: (string | number)[][];
    let triangle: any[][];
    let half: any[][];
    let quarter: (string | number)[][];
    let semi: (string | number)[][];
    let diamond: any[][];
    let chevron: any[][];
    let bar: any[][];
    let band: any[][];
    let arc: (string | number)[][];
    let hexagon: any[][];
    let arch: (string | number)[][];
}
export function isCurved(cmds: any): any;
export function isRigid(kind: any, cmds: any): any;
export function lineData(points: any, m: any): any;
