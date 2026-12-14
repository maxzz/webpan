import { type RuntimeFrame } from "../0-model/0-types";
import { bitmapToPngBlob, canvasToPngBlob } from "./1-sprite-slice";

const objectUrlCache = new WeakMap<RuntimeFrame, Promise<string | null>>();

/** Paint a frame into a thumbnail <canvas>, preserving aspect ratio, centered. */
export function paintFrameThumbnail(canvas: HTMLCanvasElement, frame: RuntimeFrame): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const source = frame.canvas ?? frame.bitmap;
    if (!source) {
        return;
    }
    const scale = Math.min(canvas.width / frame.width, canvas.height / frame.height, 1);
    const w = Math.max(1, Math.round(frame.width * scale));
    const h = Math.max(1, Math.round(frame.height * scale));
    const x = Math.round((canvas.width - w) / 2);
    const y = Math.round((canvas.height - h) / 2);
    ctx.drawImage(source, x, y, w, h);
}

/** Object URL of the frame as PNG (cached per frame); null for <img>-fallback frames. */
export function frameToObjectUrl(frame: RuntimeFrame): Promise<string | null> {
    let cached = objectUrlCache.get(frame);
    if (!cached) {
        cached = (async () => {
            const blob = frame.canvas ? await canvasToPngBlob(frame.canvas) : frame.bitmap ? await bitmapToPngBlob(frame.bitmap) : null;
            return blob ? URL.createObjectURL(blob) : null;
        })();
        objectUrlCache.set(frame, cached);
    }
    return cached;
}

export async function frameToPngBlob(frame: RuntimeFrame): Promise<Blob | null> {
    if (frame.canvas) {
        return canvasToPngBlob(frame.canvas);
    }
    if (frame.bitmap) {
        return bitmapToPngBlob(frame.bitmap);
    }
    return null;
}
