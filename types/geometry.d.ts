/** the outline of the star polygon {n/k}: tips on a circle of diameter 1, the first pointing up */
export function star(n: any, k: any): any[][];
/** a regular n-gon inscribed in the unit circle of diameter 1, a vertex at the top */
export function polygon(n: any): any[][];
/** check a user shape: a list of M/L/A/Z commands with finite numbers */
export function checkShape(name: any, cmds: any): any[];
/**
 * Hankin's construction: from the midpoint of one edge of a regular n-gon (apothem .5, that edge's outward normal along +x),
 * a line at `contact` degrees to the edge, running until it meets its mirror image from the neighbouring edge.
 * Repeated with dn symmetry, this one line draws the whole star.
 */
export function hankin(n: any, contact: any): number[][];
export const SHAPES: any;
