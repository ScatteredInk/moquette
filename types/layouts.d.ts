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
export function split(axis: any, parts: any, opts?: {}): import("./types.js").LayoutNode;
export function fill(role: any, opts?: {}): import("./types.js").LayoutNode;
export function solid(colour: any, opts?: {}): import("./types.js").LayoutNode;
export function over(...children: any[]): import("./types.js").LayoutNode;
export function edge(opts: any): import("./types.js").LayoutNode;
export function cutout(opts: any, child: any): import("./types.js").LayoutNode;
export function panels(opts: any): import("./types.js").LayoutNode;
export function border(opts: any): import("./types.js").LayoutNode;
export function anchor(name: any): import("./types.js").LayoutNode;
export function text(opts: any): import("./types.js").LayoutNode;
export function box(opts: any, child: any): import("./types.js").LayoutNode;
