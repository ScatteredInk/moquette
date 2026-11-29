export const MOTIFS: string[];
export namespace FILL {
    function bands(R: any, x: any, y: any, w: any, h: any, { base, acc: [a, b, c] }: {
        base: any;
        acc: [any, any, any];
    }): string;
    function circle(R: any, x: any, y: any, w: any, h: any, { base, acc: [a, b, c] }: {
        base: any;
        acc: [any, any, any];
    }): string;
    function rings(R: any, x: any, y: any, w: any, h: any, { base, acc: [a, b, c] }: {
        base: any;
        acc: [any, any, any];
    }): string;
    function zigzag(R: any, x: any, y: any, w: any, h: any, { acc: [a, b, c] }: {
        acc: [any, any, any];
    }): string;
    function checker(R: any, x: any, y: any, w: any, h: any, { base, acc: [a, b] }: {
        base: any;
        acc: [any, any];
    }): string;
    function sunset(R: any, x: any, y: any, w: any, h: any, { base, acc: [a, b, c] }: {
        base: any;
        acc: [any, any, any];
    }): string;
    function diagonal(R: any, x: any, y: any, w: any, h: any, { acc: [a, b] }: {
        acc: [any, any];
    }): string;
    function quarters(R: any, x: any, y: any, w: any, h: any, { base, acc: [a, b] }: {
        base: any;
        acc: [any, any];
    }): string;
    function dots(R: any, x: any, y: any, w: any, h: any, { acc: [a, b] }: {
        acc: [any, any];
    }): string;
    function split(R: any, x: any, y: any, w: any, h: any, { acc: [a, b, c] }: {
        acc: [any, any, any];
    }): string;
}
export namespace STRIP {
    function bands(L: any, T: any, P: any, r: any): string;
    function circle(L: any, T: any, P: any): string;
    function rings(L: any, T: any, P: any): string;
    function zigzag(L: any, T: any, P: any): string;
    function checker(L: any, T: any, P: any): string;
    function sunset(L: any, T: any, P: any): string;
    function diagonal(L: any, T: any, P: any): string;
    function quarters(L: any, T: any, P: any): string;
    function dots(L: any, T: any, P: any): string;
    function split(L: any, T: any, P: any): string;
}
