export function cycle(...values: any[]): import("./types.js").ValueNode;
export function cycleBy(index: "i" | "j" | "k" | "d" | "p" | "i+j", ...values: any[]): import("./types.js").ValueNode;
export function pick(...values: any[]): import("./types.js").ValueNode;
export function range(min: number, max: number): import("./types.js").ValueNode;
export function step(from: number | import("./types.js").ValueNode, increment: number, index?: "i" | "j" | "k" | "d" | "p" | "i+j"): import("./types.js").ValueNode;
export function chance(probability: number): import("./types.js").ValueNode;
export function once(value: any, key?: string): import("./types.js").ValueNode;
export function shared(value: any, key: string): import("./types.js").ValueNode;
export function param(name: string, otherwise?: any): import("./types.js").ValueNode;
