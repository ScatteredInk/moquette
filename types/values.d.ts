/**
 * Resolve a value in a context: `{ seed, key, pkey, idx, params }`.
 * key identifies the cell (path plus index), pkey the node regardless of cell (for once()).
 */
export function resolve(v: any, ctx: any, name: any): any;
export function cycle(...values: any[]): import("./types.js").ValueNode;
export function cycleBy(by: "i" | "j" | "k" | "d" | "p" | "i+j", ...values: any[]): import("./types.js").ValueNode;
export function pick(...values: any[]): import("./types.js").ValueNode;
export function range(lo: number, hi: number): import("./types.js").ValueNode;
export function step(from: number | import("./types.js").ValueNode, by: number, axis?: "i" | "j" | "k" | "d"): import("./types.js").ValueNode;
export function chance(p: number): import("./types.js").ValueNode;
export function once(value: any, key?: string): import("./types.js").ValueNode;
export function shared(value: any, key: string): import("./types.js").ValueNode;
export function param(name: string, otherwise?: any): import("./types.js").ValueNode;
