/** every role a layout fills with a pattern, and every shape role its cutouts take from the design */
export function rolesOf(layout: any, out?: {
    patterns: Set<any>;
    shapes: Set<any>;
}): {
    patterns: Set<any>;
    shapes: Set<any>;
};
/**
 * Draw a layout. env: `{ design, colours, pattern(role) → pattern node, paintOpts, params, content, idPrefix }`
 * Returns `{ body, anchors }`.
 */
export function renderLayout(layout: any, w: any, h: any, env: any): {
    body: any;
    anchors: {};
};
export function split(axis: "x" | "y", parts: Array<[import("./types.js").Value<number> | "*", import("./types.js").LayoutNode]>, opts?: import("./types.js").SplitOptions): import("./types.js").LayoutNode;
export function fill(role: string, opts?: import("./types.js").FillOptions): import("./types.js").LayoutNode;
export function solid(colour: import("./types.js").Value<import("./types.js").Role>, opts?: import("./types.js").LayoutOptions): import("./types.js").LayoutNode;
export function over(...children: import("./types.js").LayoutNode[]): import("./types.js").LayoutNode;
export function edge(opts: import("./types.js").EdgeOptions): import("./types.js").LayoutNode;
export function cutout(opts: import("./types.js").CutoutOptions, child?: import("./types.js").LayoutNode): import("./types.js").LayoutNode;
export function panels(opts: import("./types.js").PanelsOptions): import("./types.js").LayoutNode;
export function border(opts: import("./types.js").BorderOptions): import("./types.js").LayoutNode;
export function anchor(name: string): import("./types.js").LayoutNode;
export function text(opts: import("./types.js").TextOptions): import("./types.js").LayoutNode;
export function box(opts: import("./types.js").BoxOptions, child: import("./types.js").LayoutNode): import("./types.js").LayoutNode;
