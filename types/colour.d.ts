/**
 * The colour scheme for a palette: chooses each design's base and accents, and maps a design to its colour slots.
 * @internal
 */
export function colourScheme(palette: any, accents?: number, rules?: {}): {
    names: string[];
    ink: any;
    hex: (n: any) => any;
    rules: {
        rhythm: number[];
        maxLoudAccents: 2;
        minContrast: 1.5;
        neighboursShare: false;
    };
    accents: number;
    /** choose base and accents for the n-th design, given what has been used and the design before */
    choose(Rb: any, Ra: any, n: any, used: any, prev: any, pinned?: {}): {
        base: any;
        accents: any;
    };
    /** the role → hex map a design draws with */
    roles(design: any): any;
};
export function rgb(h: any): number[];
export function contrast(a: any, b: any): number;
export function dist(a: any, b: any): number;
/** the default ColourRules */
export const DEFAULT_RULES: Readonly<{
    rhythm: number[];
    maxLoudAccents: 2;
    minContrast: 1.5;
    neighboursShare: false;
}>;
export function accentRoles(n: any): string[];
