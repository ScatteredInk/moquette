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
export function ground(colour: import("./types.js").Value<import("./types.js").Role>): import("./types.js").PatternNode;
export function shape(kind: import("./types.js").Value<string>, opts?: import("./types.js").ShapeOptions): import("./types.js").PatternNode;
export function line(points: Array<[number, number]>, opts?: import("./types.js").LineOptions): import("./types.js").PatternNode;
export function layers(...children: import("./types.js").PatternNode[]): import("./types.js").PatternNode;
export function repeat(opts: import("./types.js").RepeatOptions, child: import("./types.js").PatternNode): import("./types.js").PatternNode;
export function row(opts: import("./types.js").RowOptions, child: import("./types.js").PatternNode): import("./types.js").PatternNode;
export function concentric(opts: import("./types.js").ConcentricOptions, child: import("./types.js").PatternNode): import("./types.js").PatternNode;
export function rays(opts: import("./types.js").RaysOptions): import("./types.js").PatternNode;
export function turn(angle: import("./types.js").Value<number>, child: import("./types.js").PatternNode): import("./types.js").PatternNode;
export function skew(angle: import("./types.js").Value<number>, child: import("./types.js").PatternNode): import("./types.js").PatternNode;
export function subdivide(opts: import("./types.js").SubdivideOptions, child: import("./types.js").PatternNode): import("./types.js").PatternNode;
export function ref(name: string, opts: import("./types.js").RefOptions): import("./types.js").PatternNode;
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
