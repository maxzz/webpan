import { describe, expect, it } from "vitest";
import { gridSizeKey, layoutFitsSize, parseGridLayoutMap, preferRememberedLayout } from "./7-grid-layout-memory";

describe('grid layout memory', () => {
    it('keys layouts by sheet size', () => {
        expect(gridSizeKey(1024, 1024)).toBe('1024x1024');
    });

    it('accepts layouts that tile the sheet and rejects 1x1 or non-divisors', () => {
        expect(layoutFitsSize(1024, 1024, 4, 4)).toBe(true);
        expect(layoutFitsSize(1024, 1024, 1, 4)).toBe(true);
        expect(layoutFitsSize(1024, 1024, 1, 1)).toBe(false);
        expect(layoutFitsSize(1024, 1024, 3, 4)).toBe(false);
        expect(layoutFitsSize(1024, 512, 3, 4)).toBe(false);
    });

    it('drops malformed stored entries', () => {
        expect(parseGridLayoutMap({
            '1024x1024': { cols: 4, rows: 4 },
            '64x64': { cols: 3, rows: 2 },
            'bad': { cols: 2, rows: 2 },
            '32x32': { cols: 1, rows: 1 },
        })).toEqual({ '1024x1024': { cols: 4, rows: 4 } });
    });

    it('moves a remembered layout to the front of the candidate list', () => {
        const candidates = [
            { cols: 2, rows: 2, score: 0.99 },
            { cols: 4, rows: 4, score: 0.98 },
        ];
        const ordered = preferRememberedLayout(candidates, { cols: 4, rows: 4 }, (layout) => ({ ...layout, score: 1 }));
        expect(ordered.map((g) => `${g.cols}x${g.rows}`)).toEqual(['4x4', '2x2']);
        expect(ordered[0]?.score).toBe(0.98);
    });

    it('inserts a remembered layout that detection did not list', () => {
        const ordered = preferRememberedLayout(
            [{ cols: 2, rows: 2, score: 0.99 }],
            { cols: 4, rows: 4 },
            (layout) => ({ ...layout, score: 1 }),
        );
        expect(ordered.map((g) => `${g.cols}x${g.rows}`)).toEqual(['4x4', '2x2']);
    });
});
