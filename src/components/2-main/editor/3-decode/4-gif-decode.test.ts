import { describe, expect, it } from "vitest";
import { clampGifDelayMs, compositeGifFrames, decodeGifBytes, probeGifBytes, type GifPatchFrame } from "./4-gif-decode";

// Hand-built 4x2 GIF (loop count 0 = infinite), GCT black/red/green/blue:
// - F0: full frame all red, delay 30cs, disposal 1
// - F1: 2x2 subrect at (1,0) [transparent, blue; green, transparent], 5cs, disposal 2
// - F2: full frame blue+green, delay 0cs, disposal 3
// - F3: 1x1 blue at (3,1), 20cs, disposal 0
const FIXTURE_B64 =
    "R0lGODlhBAACAPEAAAAAAP8AAAD/AAAA/yH/C05FVFNDQVBFMi4wAwEAAAAh+QQEHgAAACwAAAAABAACAAACBwzDMAzDMAUAIfkECQUAAAAsAQAAAAIAAgAAAgQERxEFACH5BA0AAAAALAAAAAAEAAIAAAIHHEVRFEVRBQAh+QQAFAAAACwDAAEAAQABAAACAlwBADs=";

function fixtureBytes(): Uint8Array {
    return Uint8Array.from(atob(FIXTURE_B64), (c) => c.charCodeAt(0));
}

const R = [255, 0, 0, 255];
const G = [0, 255, 0, 255];
const B = [0, 0, 255, 255];
const T = [0, 0, 0, 0];

function pixels(buf: Uint8ClampedArray): number[][] {
    const out: number[][] = [];
    for (let i = 0; i < buf.length; i += 4) {
        out.push([buf[i]!, buf[i + 1]!, buf[i + 2]!, buf[i + 3]!]);
    }
    return out;
}

function solid(w: number, h: number, rgba: number[]): GifPatchFrame {
    const patch = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
        patch.set(rgba, i * 4);
    }
    return { x: 0, y: 0, w, h, patch, delayMs: 100, disposal: 1 };
}

describe("clampGifDelayMs", () => {
    it("clamps 0-10ms delays to 100ms (browser-style) and keeps larger delays", () => {
        expect(clampGifDelayMs(0)).toBe(100);
        expect(clampGifDelayMs(10)).toBe(100);
        expect(clampGifDelayMs(20)).toBe(20);
        expect(clampGifDelayMs(50)).toBe(50);
        expect(clampGifDelayMs(300)).toBe(300);
        expect(clampGifDelayMs(Number.NaN)).toBe(100);
    });
});

describe("probeGifBytes", () => {
    it("reads size, frame count, delays, disposals and NETSCAPE loop count without decompressing", () => {
        const probe = probeGifBytes(fixtureBytes());
        expect(probe).toMatchObject({ frameCount: 4, width: 4, height: 2, loopCount: 0, overCapReason: null });
        expect(probe?.delaysMs).toEqual([300, 50, 100, 200]);
        expect(probe?.disposals).toEqual([1, 2, 3, 0]);
    });

    it("returns null loopCount when the NETSCAPE extension is removed", () => {
        const bytes = fixtureBytes();
        const idAt = bytes.findIndex((b, i) => b === 0x4e && String.fromCharCode(...bytes.subarray(i, i + 11)) === "NETSCAPE2.0");
        expect(idAt).toBeGreaterThan(0);
        const start = idAt - 3; // 21 FF 0B
        const end = idAt + 11 + 5; // id + sub-block (03 01 lo hi) + terminator
        const stripped = new Uint8Array([...bytes.subarray(0, start), ...bytes.subarray(end)]);
        expect(probeGifBytes(stripped)?.loopCount).toBeNull();
        expect(probeGifBytes(stripped)?.frameCount).toBe(4);
    });

    it("returns null for non-GIF bytes", () => {
        expect(probeGifBytes(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toBeNull();
    });
});

describe("decodeGifBytes + compositing", () => {
    it("extracts raw patches with geometry, delays and disposal", () => {
        const gif = decodeGifBytes(fixtureBytes());
        expect(gif).not.toBeNull();
        expect(gif?.loopCount).toBe(0);
        expect(gif?.frames).toHaveLength(4);
        expect(gif?.frames.map((f) => f.delayMs)).toEqual([300, 50, 100, 200]);
        expect(gif?.frames.map((f) => f.disposal)).toEqual([1, 2, 3, 0]);
        const patch = gif!.frames[1]!;
        expect([patch.x, patch.y, patch.w, patch.h]).toEqual([1, 0, 2, 2]);
        expect(pixels(patch.patch)).toEqual([T, B, G, T]);
    });

    it("composites disposal 1/2/3 and transparency onto full-screen frames", () => {
        const gif = decodeGifBytes(fixtureBytes());
        const frames = gif!.frames.map((f) => pixels(f.composited));
        // F0: all red.
        expect(frames[0]).toEqual([R, R, R, R, R, R, R, R]);
        // F1: patch over red; transparent patch pixels leave red showing.
        expect(frames[1]).toEqual([R, R, B, R, R, G, R, R]);
        // F2: full opaque frame after F1's disposal-2 clear of the (1,0,2,2) rect.
        expect(frames[2]).toEqual([B, G, G, G, G, G, G, G]);
        // F3: F2's disposal-3 restored the pre-F2 canvas (red with cleared
        // rect), then the 1x1 blue patch lands at (3,1).
        expect(frames[3]).toEqual([R, T, T, R, R, T, T, B]);
    });
});

describe("compositeGifFrames", () => {
    it("clips patches extending beyond the canvas instead of throwing", () => {
        const frame: GifPatchFrame = {
            x: 1, y: 1, w: 4, h: 4,
            patch: new Uint8ClampedArray(4 * 4 * 4).fill(255),
            delayMs: 100, disposal: 1,
        };
        const out = compositeGifFrames([frame], 2, 2);
        expect(out).toHaveLength(1);
        expect(pixels(out[0]!)).toEqual([T, T, T, [255, 255, 255, 255]]);
    });

    it("disposal 2 clears only the frame rect, disposal 3 restores the previous canvas", () => {
        const red = solid(2, 1, R);
        const blueSub: GifPatchFrame = { x: 0, y: 0, w: 1, h: 1, patch: new Uint8ClampedArray(B), delayMs: 100, disposal: 2 };
        const greenSub: GifPatchFrame = { x: 1, y: 0, w: 1, h: 1, patch: new Uint8ClampedArray(G), delayMs: 100, disposal: 3 };
        const dot: GifPatchFrame = { x: 1, y: 0, w: 1, h: 1, patch: new Uint8ClampedArray(B), delayMs: 100, disposal: 0 };
        const out = compositeGifFrames([red, blueSub, greenSub, dot], 2, 1).map(pixels);
        expect(out[1]).toEqual([B, R]);
        // After disposal 2: left pixel cleared. Green lands on right.
        expect(out[2]).toEqual([T, G]);
        // Disposal 3 undid green; blue dot lands on the right pixel.
        expect(out[3]).toEqual([T, B]);
    });
});
