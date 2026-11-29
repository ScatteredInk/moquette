/**
 * @param {{ colours: Record<string,string>, loud?: string[], ink?: string }} palette
 *   colours: name → hex. loud: names that carry a lot of weight and are used sparingly. ink: rules and outlines.
 */
export function createGenerator(palette: {
    colours: Record<string, string>;
    loud?: string[];
    ink?: string;
}): {
    compose: (posts: any) => any[];
    look: ({ base, accents, motifs, variant, shape, edge }: {
        base: any;
        accents: any;
        motifs: any;
        variant: any;
        shape: any;
        edge: any;
    }) => {
        base: any;
        accents: any;
        motifs: any;
        variant: any;
        shape: any;
        edge: any;
        layout: {
            t: number;
            b: number;
            side: boolean;
            sideRight: boolean;
            rules: boolean;
        };
        tc: string;
    };
    spine: (L: any, w: any, h: any, opts?: {}) => string;
    face: (L: any, w: any, h: any, image: any, opts?: {}) => {
        svg: string;
        titleTop: number;
    };
    header: (L: any, w: any, h: any, opts?: {}) => string;
    frame: (L: any, w: any, h: any, t?: number, opts?: {}) => string;
    rule: (L: any, w: any, t?: number, opts?: {}) => string;
    hex: (n: any) => string;
    vocabulary: {
        colours: string[];
        motifs: string[];
        shapes: string[];
    };
};
