// GIF encoding on top of gifenc: per-frame palettes, 1-bit transparency and
// dithering. Pure buffer math (no DOM), so it runs in a worker and in Node tests.
import { GIFEncoder, quantize } from "gifenc";
import { type GifDither } from "../9-types-export";

type Rgb = [number, number, number];

export interface GifWriterOptions {
    width: number;
    height: number;
    repeat: number; // -1 = play once, 0 = forever, N = value stored in the NETSCAPE block
    colors: number;
    dither: GifDither;
    transparent: boolean;
}

const ALPHA_THRESHOLD = 128;

/**
 * Convert durations to GIF centiseconds. Rounding error is carried to the next
 * frame so the total length is kept. Browsers slow down delays below 2 cs.
 */
export function toGifDelays(durationsMs: readonly number[]): number[] {
    let carry = 0;
    return durationsMs.map((ms) => {
        const exact = ms / 10 + carry;
        const cs = Math.min(65535, Math.max(2, Math.round(exact)));
        carry = Math.max(-1, Math.min(1, exact - cs));
        return cs;
    });
}

export function createGifWriter({ width, height, repeat, colors, dither, transparent }: GifWriterOptions) {
    const gif = GIFEncoder();

    return {
        addFrame(rgba: Uint8ClampedArray, delayCs: number): void {
            const palette = buildPalette(rgba, transparent ? colors - 1 : colors, transparent);
            const transparentIndex = transparent ? palette.length : -1;
            const indexed = mapToPalette(rgba, width, height, palette, transparentIndex, dither);
            gif.writeFrame(indexed, width, height, {
                palette: transparent ? [...palette, [0, 0, 0]] : palette,
                transparent,
                transparentIndex,
                delay: delayCs * 10,
                repeat,
            });
        },
        finish(): Uint8Array<ArrayBuffer> {
            gif.finish();
            return gif.bytes();
        },
    };
}

/** Palette of the visible pixels only, so hidden colors don't use up entries. */
function buildPalette(rgba: Uint8ClampedArray, maxColors: number, skipTransparent: boolean): Rgb[] {
    const visible = new Uint8Array(rgba.length);
    let length = 0;
    for (let i = 0; i < rgba.length; i += 4) {
        if (skipTransparent && rgba[i + 3]! < ALPHA_THRESHOLD) {
            continue;
        }
        visible[length] = rgba[i]!;
        visible[length + 1] = rgba[i + 1]!;
        visible[length + 2] = rgba[i + 2]!;
        visible[length + 3] = 255;
        length += 4;
    }
    // quantize() reads the whole underlying buffer, hence slice() and not subarray().
    return length === 0 ? [[0, 0, 0]] : quantize(visible.slice(0, length), maxColors, { format: 'rgb565' }) as Rgb[];
}

const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const ORDERED_AMPLITUDE = 32;

function mapToPalette(rgba: Uint8ClampedArray, width: number, height: number, palette: Rgb[], transparentIndex: number, dither: GifDither): Uint8Array {
    const out = new Uint8Array(width * height);
    const nearest = createNearestLookup(palette);

    // Floyd-Steinberg error of the current and the next row, with one spare pixel at both ends.
    let errors = new Float32Array((width + 2) * 3);
    let nextErrors = new Float32Array((width + 2) * 3);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const at = y * width + x;
            const src = at * 4;
            if (transparentIndex >= 0 && rgba[src + 3]! < ALPHA_THRESHOLD) {
                out[at] = transparentIndex;
                continue;
            }

            let r = rgba[src]!;
            let g = rgba[src + 1]!;
            let b = rgba[src + 2]!;
            const e = (x + 1) * 3;

            if (dither === 'ordered') {
                const offset = ((BAYER_4X4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 - 0.5) * ORDERED_AMPLITUDE;
                r = clampByte(r + offset);
                g = clampByte(g + offset);
                b = clampByte(b + offset);
            } else if (dither === 'floyd-steinberg') {
                r = clampByte(r + errors[e]!);
                g = clampByte(g + errors[e + 1]!);
                b = clampByte(b + errors[e + 2]!);
            }

            const index = nearest(r, g, b);
            out[at] = index;

            if (dither === 'floyd-steinberg') {
                const color = palette[index]!;
                for (let c = 0; c < 3; c++) {
                    const error = (c === 0 ? r : c === 1 ? g : b) - color[c]!;
                    errors[e + 3 + c]! += error * 7 / 16;
                    nextErrors[e - 3 + c]! += error * 3 / 16;
                    nextErrors[e + c]! += error * 5 / 16;
                    nextErrors[e + 3 + c]! += error / 16;
                }
            }
        }
        [errors, nextErrors] = [nextErrors, errors];
        nextErrors.fill(0);
    }
    return out;
}

function clampByte(value: number): number {
    return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

/** Nearest palette entry, cached per RGB565 bucket. */
function createNearestLookup(palette: Rgb[]): (r: number, g: number, b: number) => number {
    const cache = new Int16Array(65536).fill(-1);
    return (r, g, b) => {
        const key = (r >> 3) << 11 | (g >> 2) << 5 | b >> 3;
        const cached = cache[key]!;
        if (cached >= 0) {
            return cached;
        }
        let best = 0;
        let bestDistance = Infinity;
        for (let i = 0; i < palette.length; i++) {
            const color = palette[i]!;
            const distance = (color[0] - r) ** 2 + (color[1] - g) ** 2 + (color[2] - b) ** 2;
            if (distance < bestDistance) {
                bestDistance = distance;
                best = i;
            }
        }
        cache[key] = best;
        return best;
    };
}
