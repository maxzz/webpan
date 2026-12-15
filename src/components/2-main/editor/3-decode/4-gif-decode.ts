// Cross-browser GIF decoding via gifuct-js (LZW, interlace, local palettes).
// GIF documents use this parser in every browser; the Chrome-only
// ImageDecoder path (0-image-decoder.ts) remains for animated WebP/APNG.
//
// Two layers:
// - probe: parseGIF only (no LZW decompression) -> frame count, logical
//   size, per-frame delays/disposals, NETSCAPE loop count, safety caps.
// - decode: decompressFrames -> raw RGBA patches, then compositeGifFrames
//   applies transparency + disposal onto full logical-screen frames.
// Pure buffer math (no DOM) so it is unit-testable in Node; the caller
// turns RGBA buffers into canvases.
import { decompressFrames, parseGIF, type ParsedGif } from 'gifuct-js';

/** Safety caps: beyond these, GIFs open in <img> fallback instead of being frame-extracted. */
export const GIF_MAX_FRAMES = 2000;
export const GIF_MAX_TOTAL_PIXELS = 120_000_000;
export const GIF_MAX_BYTES = 64 * 1024 * 1024;

/** Browser-style delay floor: GIF delays of 0-10 ms are displayed as 100 ms. */
export function clampGifDelayMs(rawMs: number): number {
    if (!Number.isFinite(rawMs) || rawMs <= 10) {
        return 100;
    }
    return Math.round(rawMs);
}

function gifCapExceeded(frameCount: number, width: number, height: number, byteLength: number): string | null {
    if (byteLength > GIF_MAX_BYTES) {
        return `file is ${Math.round(byteLength / (1024 * 1024))} MB (limit ${GIF_MAX_BYTES / (1024 * 1024)} MB)`;
    }
    if (frameCount > GIF_MAX_FRAMES) {
        return `${frameCount} frames (limit ${GIF_MAX_FRAMES})`;
    }
    const totalPixels = frameCount * width * height;
    if (Number.isFinite(totalPixels) && totalPixels > GIF_MAX_TOTAL_PIXELS) {
        return `${frameCount} frames at ${width}x${height} (limit ${GIF_MAX_TOTAL_PIXELS / 1_000_000} megapixels total)`;
    }
    return null;
}

// gifuct-js block shapes at runtime are looser than index.d.ts (a frame may
// have no GCE; the application extension's `blocks` is a numeric-keyed
// object), so probe/decode read them through these narrow structural views.
interface GifBlockLike {
    image?: {
        descriptor: { top: number; left: number; width: number; height: number };
    };
    gce?: {
        delay: number;
        extras: { disposal: number };
    };
    application?: {
        id: string;
        blocks: unknown;
    };
}

function frameBlocks(parsed: ParsedGif): GifBlockLike[] {
    return (parsed.frames as GifBlockLike[]).filter((f) => !!f?.image);
}

/** NETSCAPE loop count: null when absent (play once), 0 = infinite, N = N passes. */
function loopCountFromParsed(parsed: ParsedGif): number | null {
    for (const block of parsed.frames as GifBlockLike[]) {
        const app = block?.application;
        if (!app || !app.id?.startsWith('NETSCAPE')) {
            continue;
        }
        const raw = app.blocks as Record<string, number> | number[] | undefined;
        const seq: number[] = Array.isArray(raw)
            ? raw
            : Object.entries(raw ?? {})
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([, v]) => v);
        // Sub-block layout: [1, loopLo, loopHi] (id byte + uint16 LE count).
        const lo = seq[1];
        const hi = seq[2];
        if (typeof lo === 'number') {
            return lo | ((typeof hi === 'number' ? hi : 0) << 8);
        }
    }
    return null;
}

export interface GifProbe {
    frameCount: number;
    width: number;
    height: number;
    /** null = no NETSCAPE extension (play once); 0 = infinite; N = N passes. */
    loopCount: number | null;
    delaysMs: number[];
    disposals: number[];
    /** Non-null when a safety cap rejects extraction (reason is user-facing). */
    overCapReason: string | null;
}

function probeParsedGif(parsed: ParsedGif, byteLength: number): GifProbe | null {
    const width = parsed.lsd?.width ?? 0;
    const height = parsed.lsd?.height ?? 0;
    if (!width || !height || !(parsed.header?.signature || parsed.header?.version)) {
        return null;
    }
    const blocks = frameBlocks(parsed);
    const delaysMs = blocks.map((f) => clampGifDelayMs((f.gce?.delay ?? 10) * 10));
    const disposals = blocks.map((f) => f.gce?.extras?.disposal ?? 0);
    return {
        frameCount: blocks.length,
        width,
        height,
        loopCount: loopCountFromParsed(parsed),
        delaysMs,
        disposals,
        overCapReason: gifCapExceeded(blocks.length, width, height, byteLength),
    };
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** Metadata-only GIF probe (parseGIF, no pixel decompression); null when not a readable GIF. */
export function probeGifBytes(bytes: Uint8Array): GifProbe | null {
    try {
        return probeParsedGif(parseGIF(toArrayBuffer(bytes)), bytes.byteLength);
    } catch {
        return null;
    }
}

export async function probeGifBlob(blob: Blob): Promise<GifProbe | null> {
    if (blob.size > GIF_MAX_BYTES) {
        return {
            frameCount: 0, width: 0, height: 0, loopCount: null, delaysMs: [], disposals: [],
            overCapReason: gifCapExceeded(0, 0, 0, blob.size),
        };
    }
    try {
        return probeGifBytes(new Uint8Array(await blob.arrayBuffer()));
    } catch {
        return null;
    }
}

/** True when a stored blob reference describes a GIF (by extension or MIME type). */
export function isGifRef(name: string, type: string): boolean {
    return /\.gif$/i.test(name) || type.toLowerCase() === 'image/gif';
}

export interface GifPatchFrame {
    x: number;
    y: number;
    w: number;
    h: number;
    /** RGBA patch pixels, row-major, length w*h*4 (alpha 0 = transparent). */
    patch: Uint8ClampedArray;
    delayMs: number;
    disposal: number;
}

export interface DecodedGifFrame extends GifPatchFrame {
    /** Full logical-screen RGBA frame after compositing this patch. */
    composited: Uint8ClampedArray;
}

export interface DecodedGif {
    width: number;
    height: number;
    loopCount: number | null;
    frames: DecodedGifFrame[];
}

function drawPatch(dst: Uint8ClampedArray, width: number, height: number, frame: GifPatchFrame): void {
    const { x, y, w, h, patch } = frame;
    for (let py = 0; py < h; py++) {
        const dy = y + py;
        if (dy < 0 || dy >= height) continue;
        for (let px = 0; px < w; px++) {
            const dx = x + px;
            if (dx < 0 || dx >= width) continue;
            const si = (py * w + px) * 4;
            const sa = patch[si + 3] ?? 0;
            if (sa === 0) continue;
            const di = (dy * width + dx) * 4;
            if (sa === 255) {
                dst[di] = patch[si]!;
                dst[di + 1] = patch[si + 1]!;
                dst[di + 2] = patch[si + 2]!;
                dst[di + 3] = 255;
                continue;
            }
            // Source-over blend for partial alpha (GIF patches are 0/255 in
            // practice, but stay correct if that ever changes).
            const a1 = sa / 255;
            const a2 = (dst[di + 3] ?? 0) / 255;
            const oa = a1 + a2 * (1 - a1);
            if (oa <= 0) continue;
            dst[di] = ((patch[si] ?? 0) * a1 + (dst[di] ?? 0) * a2 * (1 - a1)) / oa;
            dst[di + 1] = ((patch[si + 1] ?? 0) * a1 + (dst[di + 1] ?? 0) * a2 * (1 - a1)) / oa;
            dst[di + 2] = ((patch[si + 2] ?? 0) * a1 + (dst[di + 2] ?? 0) * a2 * (1 - a1)) / oa;
            dst[di + 3] = oa * 255;
        }
    }
}

function clearRect(dst: Uint8ClampedArray, width: number, height: number, x: number, y: number, w: number, h: number): void {
    for (let py = Math.max(0, y); py < Math.min(height, y + h); py++) {
        for (let px = Math.max(0, x); px < Math.min(width, x + w); px++) {
            const di = (py * width + px) * 4;
            dst[di] = 0;
            dst[di + 1] = 0;
            dst[di + 2] = 0;
            dst[di + 3] = 0;
        }
    }
}

/**
 * Composite raw GIF patches onto full logical-screen frames.
 * Disposal applies AFTER the frame is displayed, before the next patch:
 * 0/1/unknown = leave canvas, 2 = clear the frame rect (to transparent),
 * 3 = restore the canvas as it was before this frame was drawn.
 */
export function compositeGifFrames(frames: readonly GifPatchFrame[], width: number, height: number): Uint8ClampedArray[] {
    const working = new Uint8ClampedArray(width * height * 4);
    const out: Uint8ClampedArray[] = [];
    for (const frame of frames) {
        const snapshot = frame.disposal === 3 ? working.slice() : null;
        drawPatch(working, width, height, frame);
        out.push(working.slice());
        if (frame.disposal === 2) {
            clearRect(working, width, height, frame.x, frame.y, frame.w, frame.h);
        } else if (frame.disposal === 3 && snapshot) {
            working.set(snapshot);
        }
    }
    return out;
}

function normalizePatch(patch: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
    const expected = w * h * 4;
    if (patch.length === expected) {
        return patch;
    }
    const out = new Uint8ClampedArray(expected);
    out.set(patch.subarray(0, Math.min(expected, patch.length)));
    return out;
}

/** Full GIF decode: patches + composited frames. Null when unreadable or over a safety cap. */
export function decodeGifBytes(bytes: Uint8Array): DecodedGif | null {
    let parsed: ParsedGif;
    try {
        parsed = parseGIF(toArrayBuffer(bytes));
    } catch {
        return null;
    }
    const probe = probeParsedGif(parsed, bytes.byteLength);
    if (!probe || probe.frameCount === 0 || probe.overCapReason) {
        return null;
    }
    let rawFrames;
    try {
        rawFrames = decompressFrames(parsed, true);
    } catch {
        return null;
    }
    if (rawFrames.length === 0) {
        return null;
    }
    const patches: GifPatchFrame[] = rawFrames.map((frame, i) => ({
        x: frame.dims.left,
        y: frame.dims.top,
        w: frame.dims.width,
        h: frame.dims.height,
        patch: normalizePatch(frame.patch, frame.dims.width, frame.dims.height),
        delayMs: clampGifDelayMs(frame.delay ?? probe.delaysMs[i] ?? 100),
        disposal: frame.disposalType ?? probe.disposals[i] ?? 0,
    }));
    const composited = compositeGifFrames(patches, probe.width, probe.height);
    return {
        width: probe.width,
        height: probe.height,
        loopCount: probe.loopCount,
        frames: patches.map((frame, i) => ({ ...frame, composited: composited[i]! })),
    };
}

export async function decodeGifBlob(blob: Blob): Promise<DecodedGif | null> {
    if (blob.size > GIF_MAX_BYTES) {
        return null;
    }
    try {
        return decodeGifBytes(new Uint8Array(await blob.arrayBuffer()));
    } catch {
        return null;
    }
}
