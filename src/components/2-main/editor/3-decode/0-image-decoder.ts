// Chrome `ImageDecoder` animated decoding (WebP/APNG; GIF uses 4-gif-decode.ts).
// Returns null when unavailable/unsupported/failing so the caller can fall
// back to plain <img> playback. Local structural types avoid depending on
// TS DOM lib coverage for ImageDecoder across TS versions.

export interface DecodedAnimationFrame {
    bitmap: ImageBitmap;
    durationMs: number;
    width: number;
    height: number;
}

interface ImageDecodeResultLike {
    image: unknown;
    complete: boolean;
}

interface ImageDecoderLike {
    completed?: Promise<unknown>;
    metadata?: { frameCount?: number } | null;
    decode: (options?: { frameIndex?: number }) => Promise<ImageDecodeResultLike>;
    close?: () => void;
}

type ImageDecoderCtor = new (options: Record<string, unknown>) => ImageDecoderLike;

function getImageDecoderCtor(): ImageDecoderCtor | null {
    if (typeof window === 'undefined') {
        return null;
    }
    const ctor = (window as unknown as { ImageDecoder?: ImageDecoderCtor }).ImageDecoder;
    return typeof ctor === 'function' ? ctor : null;
}

export function hasImageDecoder(): boolean {
    return getImageDecoderCtor() !== null;
}

export interface AnimatedProbe {
    frameCount: number;
    width: number;
    height: number;
}

/** Metadata-only probe (no per-frame decode); null when unavailable/unsupported. */
export async function probeAnimatedImage(blob: Blob): Promise<AnimatedProbe | null> {
    const Ctor = getImageDecoderCtor();
    if (!Ctor) {
        return null;
    }
    let decoder: ImageDecoderLike | null = null;
    try {
        decoder = new Ctor({ data: await blob.arrayBuffer(), type: blob.type || 'image/gif', preferAnimation: true });
        if (decoder.completed) {
            await decoder.completed.catch(() => undefined);
        }
        const frameCount = decoder.metadata?.frameCount;
        if (!frameCount || frameCount < 1) {
            return null;
        }
        const first = await decoder.decode({ frameIndex: 0 });
        const image = first.image as ImageBitmap | null;
        const size = image ? { width: image.width, height: image.height } : { width: 0, height: 0 };
        if (image && !(image instanceof ImageBitmap) && typeof (image as VideoFrame).close === 'function') {
            (image as VideoFrame).close();
        }
        return { frameCount, width: size.width, height: size.height };
    } catch {
        return null;
    } finally {
        try { decoder?.close?.(); } catch { /* noop */ }
    }
}

function frameTimestampUs(image: unknown): number | null {
    const ts = (image as { timestamp?: unknown } | null)?.timestamp;
    return typeof ts === 'number' && Number.isFinite(ts) ? ts : null;
}

function isVideoFrameLike(image: unknown): boolean {
    return !!image && typeof image === 'object' && 'close' in (image as Record<string, unknown>) && !('width' in (image as Record<string, unknown>) && 'height' in (image as Record<string, unknown>) && typeof (image as ImageBitmap).close === 'function' && (image as ImageBitmap).constructor?.name === 'ImageBitmap');
}

/**
 * Decode every frame of an animated image Blob. Per-frame durations come
 * from VideoFrame timestamps when the browser exposes them
 * (`generateTimestamps`), otherwise `defaultDurationMs` is used.
 */
export async function decodeAnimatedImage(blob: Blob, defaultDurationMs: number): Promise<DecodedAnimationFrame[] | null> {
    const Ctor = getImageDecoderCtor();
    if (!Ctor) {
        return null;
    }
    let decoder: ImageDecoderLike | null = null;
    try {
        const data = await blob.arrayBuffer();
        const mime = blob.type || 'image/gif';
        try {
            decoder = new Ctor({ data, type: mime, preferAnimation: true, generateTimestamps: true });
        } catch {
            decoder = new Ctor({ data, type: mime, preferAnimation: true });
        }
        if (decoder.completed) {
            await decoder.completed.catch(() => undefined);
        }
        const frameCount = decoder.metadata?.frameCount;
        if (!frameCount || frameCount < 1) {
            return null;
        }

        const raw: { bitmap: ImageBitmap; timestampUs: number | null; width: number; height: number }[] = [];
        for (let i = 0; i < frameCount; i++) {
            const result = await decoder.decode({ frameIndex: i });
            const image = result.image;
            const timestampUs = frameTimestampUs(image);
            let bitmap: ImageBitmap;
            if (image instanceof ImageBitmap) {
                bitmap = image;
            } else {
                // VideoFrame -> first-class ImageBitmap copy, then close the frame.
                bitmap = await createImageBitmap(image as ImageBitmapSource);
                if (isVideoFrameLike(image)) {
                    (image as VideoFrame).close();
                }
            }
            raw.push({ bitmap, timestampUs, width: bitmap.width, height: bitmap.height });
        }

        return raw.map((frame, i) => {
            const next = raw[i + 1];
            let durationMs = defaultDurationMs;
            if (frame.timestampUs !== null && next?.timestampUs !== null && next !== undefined) {
                const diff = (next.timestampUs - frame.timestampUs) / 1000;
                if (diff > 0) {
                    durationMs = diff;
                }
            } else if (i > 0 && raw[i - 1]?.timestampUs !== null && frame.timestampUs !== null) {
                const diff = (frame.timestampUs - (raw[i - 1]?.timestampUs ?? 0)) / 1000;
                if (diff > 0) {
                    durationMs = diff;
                }
            }
            return { bitmap: frame.bitmap, durationMs: Math.round(durationMs), width: frame.width, height: frame.height };
        });
    } catch {
        return null;
    } finally {
        try { decoder?.close?.(); } catch { /* noop */ }
    }
}
