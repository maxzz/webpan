import { describe, expect, it } from "vitest";
import { buildAxisTicks, pickMinorStep } from "./1-preview-layout";

describe('pickMinorStep', () => {
    it('picks the finest nice divisor that stays 8px apart', () => {
        expect(pickMinorStep(50, 1)).toBe(10);
        expect(pickMinorStep(100, 0.5)).toBe(20);
        expect(pickMinorStep(1, 1)).toBeNull();
    });
});

describe('buildAxisTicks', () => {
    it('adds a numbered far edge and smaller ticks on a 640px axis', () => {
        const ticks = buildAxisTicks(640, 50, 1);
        const majors = ticks.filter((tick) => tick.kind === 'major').map((tick) => tick.value);
        expect(majors).toEqual([0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 640]);
        expect(ticks).toContainEqual({ value: 10, kind: 'minor' });
        expect(ticks).toContainEqual({ value: 25, kind: 'mid' });
        expect(ticks).toContainEqual({ value: 620, kind: 'mid' });
        expect(ticks.some((tick) => tick.value === 640 && tick.kind === 'major')).toBe(true);
    });

    it('skips smaller ticks in a leftover gap that is tighter than 8px', () => {
        const ticks = buildAxisTicks(610, 50, 1);
        expect(ticks.filter((tick) => tick.value > 600 && tick.value < 610)).toEqual([]);
        expect(ticks).toContainEqual({ value: 610, kind: 'major' });
    });

    it('draws no smaller ticks when the numbered step is 1', () => {
        expect(buildAxisTicks(4, 1, 1)).toEqual([
            { value: 0, kind: 'major' },
            { value: 1, kind: 'major' },
            { value: 2, kind: 'major' },
            { value: 3, kind: 'major' },
            { value: 4, kind: 'major' },
        ]);
    });
});
