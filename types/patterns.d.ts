/** the cells a lattice lays over a w×h region, as page-space boxes with their index (for tests and tools) */
export function cellsOf(opts: any, w: any, h: any): ({
    cell: {
        w: any;
        h: any;
        m: any[];
    };
    idx: {
        i: number;
        j?: undefined;
        p?: undefined;
    };
} | {
    cell: {
        w: any;
        h: any;
        m: any[];
    };
    idx: {
        i: number;
        j: number;
        p?: undefined;
    };
} | {
    cell: {
        w: number;
        h: number;
        m: any[];
        c: number[];
    };
    idx: {
        i: number;
        j: number;
        p: number;
    };
})[];
/** does a pattern repeat along its region by itself? If not, a long strip tiles it in square cells. */
export function flows(node: any): any;
/**
 * Draw a pattern into a cell, clipped to it (or to `clip`, SVG path data in page space).
 * opts: `{ colours: role → hex, seed, id, params, recipes, shapes, minCell, clip }`
 */
export function paint(pattern: any, cell: any, opts: any): string;
export function ground(colour: any): import("./types.js").PatternNode;
export function shape(kind: any, opts?: {}): import("./types.js").PatternNode;
export function line(points: any, opts?: {}): import("./types.js").PatternNode;
export function layers(...children: any[]): import("./types.js").PatternNode;
export function repeat(opts: any, child: any): import("./types.js").PatternNode;
export function row(opts: any, child: any): import("./types.js").PatternNode;
export function concentric(opts: any, child: any): import("./types.js").PatternNode;
export function rays(opts: any): import("./types.js").PatternNode;
export function turn(angle: any, child: any): import("./types.js").PatternNode;
export function skew(angle: any, child: any): import("./types.js").PatternNode;
export function subdivide(opts: any, child: any): import("./types.js").PatternNode;
export function ref(name: any, opts?: {}): import("./types.js").PatternNode;
export namespace WALLPAPER {
    let p4m: string[];
    let p4: string[];
    let p6m: string[];
    let p6: string[];
    let p3m1: string[];
    let p3: string[];
}
export const LATTICES: string[];
export const MAX_NODES: 250000;
export function region(x: any, y: any, w: any, h: any): {
    w: any;
    h: any;
    m: any[];
};
export function fit(pattern: any, w: any, h: any): any;
