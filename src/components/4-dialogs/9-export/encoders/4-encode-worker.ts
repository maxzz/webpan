// Encoding worker. Handles one request at a time and answers every request once.
import { encode, encodeAnimation, type WebPAnimationFrame } from "wasm-webp";
import { type WebpQuality } from "../9-types-export";
import { createGifWriter, type GifWriterOptions } from "./2-gif-encoder";
import { fixWebpAnimation } from "./3-webp-header";

export type EncodeRequest =
    | { type: 'gif-start'; options: GifWriterOptions; }
    | { type: 'gif-frame'; rgba: Uint8ClampedArray<ArrayBuffer>; delayCs: number; }
    | { type: 'gif-finish'; }
    | { type: 'webp-frame'; rgba: Uint8ClampedArray<ArrayBuffer>; durationMs: number; }
    | { type: 'webp-finish'; width: number; height: number; quality: WebpQuality; loopCount: number; }
    | { type: 'webp-still'; rgba: Uint8ClampedArray<ArrayBuffer>; width: number; height: number; quality: WebpQuality; };

export type EncodeResponse = { bytes?: Uint8Array<ArrayBuffer>; error?: string; };

let gif: ReturnType<typeof createGifWriter> | null = null;
let webpFrames: { data: Uint8Array; duration: number; }[] = [];

self.onmessage = async (event: MessageEvent<EncodeRequest>) => {
    try {
        const bytes = await handle(event.data);
        const response: EncodeResponse = { bytes };
        self.postMessage(response, { transfer: bytes ? [bytes.buffer] : [] });
    } catch (e) {
        const response: EncodeResponse = { error: e instanceof Error ? e.message : String(e) };
        self.postMessage(response);
    }
};

async function handle(request: EncodeRequest): Promise<Uint8Array<ArrayBuffer> | undefined> {
    switch (request.type) {
        case 'gif-start':
            gif = createGifWriter(request.options);
            return;
        case 'gif-frame':
            gif!.addFrame(request.rgba, request.delayCs);
            return;
        case 'gif-finish':
            return gif!.finish();
        case 'webp-frame':
            webpFrames.push({ data: new Uint8Array(request.rgba.buffer), duration: Math.max(1, Math.round(request.durationMs)) });
            return;
        case 'webp-finish': {
            const config = webpConfig(request.quality);
            const frames: WebPAnimationFrame[] = webpFrames.map((frame) => ({ ...frame, config }));
            const bytes = ownCopy(await encodeAnimation(request.width, request.height, true, frames));
            fixWebpAnimation(bytes, request.loopCount, frames.reduce((sum, frame) => sum + frame.duration, 0));
            return bytes;
        }
        case 'webp-still':
            return ownCopy(await encode(new Uint8Array(request.rgba.buffer), request.width, request.height, true, webpConfig(request.quality)));
    }
}

function webpConfig(quality: WebpQuality) {
    return quality === 'lossless' ? { lossless: 1, quality: 100 } : { lossless: 0, quality };
}

/** Copy out of the wasm heap, which can't be transferred. */
function ownCopy(bytes: Uint8Array | null): Uint8Array<ArrayBuffer> {
    if (!bytes || bytes.length === 0) {
        throw new Error('The WebP encoder returned no data.');
    }
    return new Uint8Array(bytes);
}
