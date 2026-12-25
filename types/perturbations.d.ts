export function push({ along, by }?: {
    along: import("./types.js").Setting<number>;
    by: import("./types.js").Relief;
}): import("./types.js").MoveNode;
export function swell({ at, by }?: {
    at: import("./types.js").Setting<[number, number]>;
    by: import("./types.js").Relief;
}): import("./types.js").MoveNode;
export function twist({ at, by }?: {
    at: import("./types.js").Setting<[number, number]>;
    by: import("./types.js").Relief;
}): import("./types.js").MoveNode;
export function flow({ by, steps }?: {
    by: import("./types.js").Relief;
    steps?: import("./types.js").Setting<number>;
}): import("./types.js").MoveNode;
export function hole({ at, shape, size, rotate, by, reach, holds }?: {
    at: import("./types.js").Setting<[number, number]>;
    shape: string;
    size: import("./types.js").Setting<number>;
    rotate?: import("./types.js").Setting<number>;
    by: import("./types.js").Setting<number>;
    reach?: import("./types.js").Setting<number>;
    holds?: string | false;
}): import("./types.js").MoveNode;
export function wrap({ at, round, inner, from }?: {
    at?: import("./types.js").Setting<[number, number]>;
    round?: import("./types.js").Setting<number>;
    inner?: import("./types.js").Setting<number>;
    from?: import("./types.js").Setting<number>;
}): import("./types.js").MoveNode;
export function thicken({ by, to, lightest, darkest }?: {
    by: import("./types.js").Relief;
    to: import("./types.js").Relief;
    lightest: import("./types.js").Setting<number>;
    darkest: import("./types.js").Setting<number>;
}): import("./types.js").MoveNode;
export function slip({ along, at, spacing, by }?: {
    along: import("./types.js").Setting<number>;
    at: import("./types.js").Setting<[number, number]>;
    spacing: import("./types.js").Setting<number>;
    by: import("./types.js").Relief;
}): import("./types.js").MoveNode;
export function spin({ at, spacing, by }?: {
    at: import("./types.js").Setting<[number, number]>;
    spacing: import("./types.js").Setting<number>;
    by: import("./types.js").Relief;
}): import("./types.js").MoveNode;
export function reflect({ at, along, mirrors, turn }?: {
    at: import("./types.js").Setting<[number, number]>;
    along: import("./types.js").Setting<number>;
    mirrors: import("./types.js").Setting<number>;
    turn?: import("./types.js").Setting<number>;
}): import("./types.js").MoveNode;
export function use(name: string, settings?: Record<string, import("./types.js").Setting<any>>): import("./types.js").MoveNode;
export function each(lattice: import("./types.js").EachOptions, ...moves: import("./types.js").MoveNode[]): import("./types.js").MoveNode;
export function beside(along: import("./types.js").Setting<number>, at: import("./types.js").Setting<[number, number]>, { whole }?: {
    whole?: import("./types.js").Setting<boolean>;
}): import("./types.js").ReliefNode;
export function distance(at: import("./types.js").Setting<[number, number]>, radius?: import("./types.js").Setting<number>): import("./types.js").ReliefNode;
export function darkness(image: string, options?: import("./types.js").DarknessReliefOptions): import("./types.js").ReliefNode;
export function bump(of: import("./types.js").Relief, reach: import("./types.js").Setting<number>): import("./types.js").ReliefNode;
export function dome(of: import("./types.js").Relief, reach: import("./types.js").Setting<number>): import("./types.js").ReliefNode;
export function teeth(of: import("./types.js").Relief, { spacing, reach, alternate }?: {
    spacing: import("./types.js").Setting<number>;
    reach: import("./types.js").Setting<number>;
    alternate?: import("./types.js").Setting<boolean>;
}): import("./types.js").ReliefNode;
export function wave(of: import("./types.js").Relief, length: import("./types.js").Setting<number>): import("./types.js").ReliefNode;
export function ramp(of: import("./types.js").Relief, from: import("./types.js").Setting<number>, to: import("./types.js").Setting<number>): import("./types.js").ReliefNode;
export function add(...of: import("./types.js").Relief[]): import("./types.js").ReliefNode;
export function subtract(...of: import("./types.js").Relief[]): import("./types.js").ReliefNode;
export function multiply(...of: import("./types.js").Relief[]): import("./types.js").ReliefNode;
export function divide(...of: import("./types.js").Relief[]): import("./types.js").ReliefNode;
export function largest(...of: import("./types.js").Relief[]): import("./types.js").ReliefNode;
export function smallest(...of: import("./types.js").Relief[]): import("./types.js").ReliefNode;
/**
 * The library's perturbations by name, each `{ settings, moves }`, as a look writes its own. Read-only.
 * @type {Record<string, import('./types.js').Perturbation>}
 */
export const PERTURBATIONS: Record<string, import("./types.js").Perturbation>;
declare namespace NUMBER { }
declare namespace VARIES { }
declare namespace PLACE { }
declare namespace SHARE {
    let kind_13: string;
    export { kind_13 as kind };
    let least_9: number;
    export { least_9 as least };
    let most_6: number;
    export { most_6 as most };
}
declare namespace LENGTH { }
export {};
