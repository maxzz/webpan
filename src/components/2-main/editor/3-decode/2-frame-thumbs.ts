import { type RuntimeFrame } from "../0-model/0-types";
import { bitmapToPngBlob, canvasToPngBlob } from "./1-sprite-slice";

export interface FrameView {
    source: HTMLCanvasElement | OffscreenCanvas | ImageBitmap | null;
    width: number;
    height: number;
}

/**
 * The drawable representation of a frame for the current view mode:
 * composited (full logical-screen frame) or, when available and requested,
 * the raw stored GIF patch at its own size/offset.
 */
export function frameView(frame: RuntimeFrame, composited: boolean): FrameView {
    if (!composited && frame.patchCanvas) {
        return { source: frame.patchCanvas, width: frame.patchCanvas.width, height: frame.patchCanvas.height };
    }
    return { source: frame.canvas ?? frame.bitmap, width: frame.width, height: frame.height };
}

/** Paint a frame into a thumbnail <canvas>, preserving aspect ratio, centered. */
export function paintFrameThumbnail(canvas: HTMLCanvasElement, frame: RuntimeFrame, composited = true): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const view = frameView(frame, composited);
    const source = view.source;
    if (!source || view.width <= 0 || view.height <= 0) {
        return;
    }
    const scale = Math.min(canvas.width / view.width, canvas.height / view.height, 1);
    const w = Math.max(1, Math.round(view.width * scale));
    const h = Math.max(1, Math.round(view.height * scale));
    const x = Math.round((canvas.width - w) / 2);
    const y = Math.round((canvas.height - h) / 2);
    ctx.drawImage(source, x, y, w, h);
}

const objectUrlCache = new WeakMap<RuntimeFrame, { composited: boolean; url: Promise<string | null> }>();

async function viewToPngBlob(view: FrameView): Promise<Blob | null> {
    if (!view.source) {
        return null;
    }
    return view.source instanceof ImageBitmap ? bitmapToPngBlob(view.source) : canvasToPngBlob(view.source);
}

/** Object URL of the frame as PNG (cached per frame+mode); null for <img>-fallback frames. */
export function frameToObjectUrl(frame: RuntimeFrame, composited = true): Promise<string | null> {
    let cached = objectUrlCache.get(frame);
    if (!cached || cached.composited !== composited) {
        cached = {
            composited,
            url: (async () => {
                const blob = await viewToPngBlob(frameView(frame, composited));
                return blob ? URL.createObjectURL(blob) : null;
            })(),
        };
        objectUrlCache.set(frame, cached);
    }
    return cached.url;
}

export async function frameToPngBlob(frame: RuntimeFrame, composited = true): Promise<Blob | null> {
    return viewToPngBlob(frameView(frame, composited));
}
