export function colourScheme(palette: any, accents?: number, rules?: {}): {
    names: string[];
    ink: any;
    hex: (n: any) => any;
    rules: {
        rhythm: number[];
        maxLoudAccents: number;
        minContrast: number;
        neighboursShare: boolean;
    };
    accents: number;
    /** choose base and accents for the n-th look, given what has been used and the look before */
    choose(R: any, n: any, used: any, prev: any, pinned?: {}): {
        base: any;
        accents: any;
    };
    /** the role → hex map a look draws with */
    roles(look: any): {
        base: any;
        ink: any;
    };
};
export namespace DEFAULT_RULES {
    let rhythm: number[];
    let maxLoudAccents: number;
    let minContrast: number;
    let neighboursShare: boolean;
}
export function accentRoles(n: any): string[];
