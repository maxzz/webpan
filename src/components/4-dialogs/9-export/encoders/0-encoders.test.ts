import { describe, expect, it } from "vitest";
import { decodeGifBytes } from "@/components/2-main/editor/3-decode/4-gif-decode";
import { spriteLayout } from "./1-sprite-layout";
import { createGifWriter, toGifDelays, type GifWriterOptions } from "./2-gif-encoder";
import { fixWebpAnimation } from "./3-webp-header";

const R = [255, 0, 0, 255];
const G = [0, 255, 0, 255];
const T = [0, 0, 0, 0];

function image(...pixels: number[][]): Uint8ClampedArray {
    return new Uint8ClampedArray(pixels.flat());
}

const gifOptions: GifWriterOptions = { width: 2, height: 2, repeat: 0, colors: 256, dither: 'none', transparent: true };

describe("spriteLayout", () => {
    const options = { gridMode: 'auto', count: 1, padding: 0, spacing: 0 } as const;

    it("picks a near-square grid in auto mode", () => {
        expect(spriteLayout(10, { w: 8, h: 4 }, options)).toMatchObject({ columns: 4, rows: 3, width: 32, height: 12 });
    });

    it("applies padding around the sheet and spacing between cells", () => {
        const layout = spriteLayout(3, { w: 10, h: 10 }, { gridMode: 'columns', count: 2, padding: 5, spacing: 3 });
        expect(layout).toMatchObject({ columns: 2, rows: 2, width: 33, height: 33 });
        expect(layout.cells).toEqual([{ x: 5, y: 5 }, { x: 18, y: 5 }, { x: 5, y: 18 }]);
    });

    it("derives columns from rows and never exceeds the frame count", () => {
        expect(spriteLayout(10, { w: 1, h: 1 }, { ...options, gridMode: 'rows', count: 2 })).toMatchObject({ columns: 5, rows: 2 });
        expect(spriteLayout(3, { w: 1, h: 1 }, { ...options, gridMode: 'columns', count: 50 })).toMatchObject({ columns: 3, rows: 1 });
    });
});

describe("toGifDelays", () => {
    it("keeps the total length when durations are not multiples of 10 ms", () => {
        const delays = toGifDelays(Array(30).fill(33.4));
        expect(delays.reduce((a, b) => a + b, 0)).toBe(100);
    });

    it("never goes below 2 cs", () => {
        expect(toGifDelays([0, 5, 10])).toEqual([2, 2, 2]);
    });
});

describe("createGifWriter", () => {
    it("round-trips colors, transparency, delays and the loop count", () => {
        const writer = createGifWriter({ ...gifOptions, repeat: 3 });
        writer.addFrame(image(R, T, G, R), 4);
        writer.addFrame(image(T, G, T, T), 25);
        const gif = decodeGifBytes(writer.finish())!;

        expect(gif.loopCount).toBe(3);
        expect(gif.frames.map((f) => f.delayMs)).toEqual([40, 250]);
        expect([...gif.frames[0]!.composited]).toEqual([...image(R, T, G, R)]);
        // The first frame must not shine through the second one.
        expect([...gif.frames[1]!.composited]).toEqual([...image(T, G, T, T)]);
    });

    it("handles a fully transparent frame and omits the loop block for 'once'", () => {
        const writer = createGifWriter({ ...gifOptions, repeat: -1 });
        writer.addFrame(image(T, T, T, T), 10);
        const gif = decodeGifBytes(writer.finish())!;
        expect(gif.loopCount).toBeNull();
        expect([...gif.frames[0]!.composited]).toEqual([...image(T, T, T, T)]);
    });

    it.each(['none', 'ordered', 'floyd-steinberg'] as const)("limits the palette with %s dithering", (dither) => {
        const size = 32;
        const gradient = new Uint8ClampedArray(size * size * 4);
        for (let i = 0; i < size * size; i++) {
            gradient.set([(i % size) * 8, Math.floor(i / size) * 8, 128, 255], i * 4);
        }
        const writer = createGifWriter({ width: size, height: size, repeat: 0, colors: 16, dither, transparent: false });
        writer.addFrame(gradient, 10);
        const pixels = new Uint32Array(new Uint8ClampedArray(decodeGifBytes(writer.finish())!.frames[0]!.composited).buffer);
        const used = new Set(pixels).size;
        expect(used).toBeGreaterThan(4);
        expect(used).toBeLessThanOrEqual(16);
    });
});

describe("fixWebpAnimation", () => {
    function chunk(id: string, payload: number[]): number[] {
        const padded = payload.length % 2 ? [...payload, 0] : payload;
        return [...id].map((c) => c.charCodeAt(0)).concat([payload.length, 0, 0, 0], padded);
    }
    const anmf = (ms: number) => chunk('ANMF', [...Array(12).fill(0), ms & 255, ms >> 8, 0, 0, 7]); // Odd size on purpose

    it("sets the loop count and the last duration, and leaves the others alone", () => {
        const bytes = new Uint8Array([...Array(12).fill(0), ...chunk('ANIM', [1, 2, 3, 4, 0, 0]), ...anmf(40), ...anmf(250), ...anmf(145)]);
        const expected = new Uint8Array([...Array(12).fill(0), ...chunk('ANIM', [1, 2, 3, 4, 5, 0]), ...anmf(40), ...anmf(250), ...anmf(90)]);
        fixWebpAnimation(bytes, 5, 380);
        expect(bytes).toEqual(expected);
    });

    it("leaves a still image untouched", () => {
        const bytes = new Uint8Array([...Array(12).fill(0), ...chunk('VP8L', [1, 2, 3])]);
        const before = bytes.slice();
        fixWebpAnimation(bytes, 5, 100);
        expect(bytes).toEqual(before);
    });
});
