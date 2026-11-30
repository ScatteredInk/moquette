export function cycle(...values: any[]): import("./types.js").ValueNode;
export function cycleBy(by: "column" | "row" | "checker" | "copy" | "depth" | "orientation", ...values: any[]): import("./types.js").ValueNode;
export function pick(...values: any[]): import("./types.js").ValueNode;
export function range(min: number, max: number): import("./types.js").ValueNode;
export function step(from: number | import("./types.js").ValueNode, increment: number, by?: "column" | "row" | "checker" | "copy" | "depth" | "orientation"): import("./types.js").ValueNode;
export function chance(probability: number): import("./types.js").ValueNode;
export function once(value: any, key?: string): import("./types.js").ValueNode;
export function shared(value: any, key: string): import("./types.js").ValueNode;
export function param(name: string, otherwise?: any): import("./types.js").ValueNode;
