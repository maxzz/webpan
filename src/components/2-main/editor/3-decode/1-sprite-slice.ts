import { type RawFrameSpec } from "../0-model/0-types";

export async function loadImageBitmap(blob: Blob): Promise<ImageBitmap> {
    return createImageBitmap(blob);
}

export async function imageSizeOfBlob(blob: Blob): Promise<{ w: number; h: number }> {
    const bitmap = await loadImageBitmap(blob);
    const size = { w: bitmap.width, h: bitmap.height };
    bitmap.close();
    return size;
}

/** Wrap a raw RGBA buffer in a canvas (GIF patches and composited frames). */
export function rgbaToCanvas(data: Uint8ClampedArray, width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('2d canvas context unavailable.');
    }
    ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
    return canvas;
}

export function blobToCanvas(bitmap: ImageBitmap): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('2d canvas context unavailable.');
    }
    ctx.drawImage(bitmap, 0, 0);
    return canvas;
}

/**
 * Slice one frame out of a sprite sheet into its own canvas, restoring the
 * untrimmed/rotated frame exactly as PixiJS would composite it:
 * - untrimmed/unrotated: the rect itself,
 * - trimmed: padded back to `sourceSize` at `spriteSourceSize` offset,
 * - rotated (TexturePacker): stored 90° CCW in the sheet, rotate back CW.
 */
export function sliceFrameToCanvas(sheet: ImageBitmap, spec: RawFrameSpec): HTMLCanvasElement {
    const rect = spec.rect;
    if (!rect) {
        return blobToCanvas(sheet);
    }
    const rotated = spec.rotated === true;
    const sourceW = spec.sourceSize?.w ?? (rotated ? rect.h : rect.w);
    const sourceH = spec.sourceSize?.h ?? (rotated ? rect.w : rect.h);
    const spriteX = spec.spriteSourceSize?.x ?? 0;
    const spriteY = spec.spriteSourceSize?.y ?? 0;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sourceW));
    canvas.height = Math.max(1, Math.round(sourceH));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('2d canvas context unavailable.');
    }

    if (!rotated) {
        ctx.drawImage(sheet, rect.x, rect.y, rect.w, rect.h, spriteX, spriteY, rect.w, rect.h);
    } else {
        ctx.translate(spriteX, spriteY);
        ctx.translate(rect.h, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(sheet, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    }
    return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob | null> {
    if (canvas instanceof HTMLCanvasElement) {
        return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
    }
    return canvas.convertToBlob({ type: 'image/png' });
}

export async function bitmapToPngBlob(bitmap: ImageBitmap): Promise<Blob | null> {
    return canvasToPngBlob(blobToCanvas(bitmap));
}
