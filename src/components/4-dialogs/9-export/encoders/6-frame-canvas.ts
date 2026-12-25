import { type RuntimeFrame, type Size } from "@/components/2-main/editor/0-model/0-types";
import { type FrameView, frameView } from "@/components/2-main/editor/3-decode/2-frame-thumbs";
import { type SpriteLayout } from "./1-sprite-layout";

function createContext(width: number, height: number): CanvasRenderingContext2D {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
        throw new Error('2d canvas context unavailable.');
    }
    return ctx;
}

/**
 * Returns a function that renders full frames to RGBA at one common size.
 * Smaller frames are centered in `cell`. Upscaling keeps hard pixel edges.
 */
export function createFrameRenderer(cell: Size, output: Size, matteColor: string | null): (frame: RuntimeFrame) => Uint8ClampedArray<ArrayBuffer> {
    const ctx = createContext(output.w, output.h);
    const scaleX = output.w / cell.w;
    const scaleY = output.h / cell.h;
    ctx.imageSmoothingEnabled = scaleX < 1;
    ctx.imageSmoothingQuality = 'high';

    return (frame) => {
        ctx.clearRect(0, 0, output.w, output.h);
        if (matteColor) {
            ctx.fillStyle = matteColor;
            ctx.fillRect(0, 0, output.w, output.h);
        }
        const { source, width, height } = frameView(frame, true);
        if (source) {
            const x = Math.floor((cell.w - width) / 2);
            const y = Math.floor((cell.h - height) / 2);
            ctx.drawImage(source, x * scaleX, y * scaleY, width * scaleX, height * scaleY);
        }
        return readRgba(ctx);
    };
}

export function composeSprite(frames: readonly RuntimeFrame[], cell: Size, layout: SpriteLayout): CanvasRenderingContext2D {
    const ctx = createContext(layout.width, layout.height);
    frames.forEach((frame, i) => {
        const { source, width, height } = frameView(frame, true);
        const at = layout.cells[i]!;
        if (source) {
            ctx.drawImage(source, at.x + Math.floor((cell.w - width) / 2), at.y + Math.floor((cell.h - height) / 2));
        }
    });
    return ctx;
}

export function renderView(view: FrameView): CanvasRenderingContext2D {
    const ctx = createContext(view.width, view.height);
    if (view.source) {
        ctx.drawImage(view.source, 0, 0);
    }
    return ctx;
}

export function readRgba(ctx: CanvasRenderingContext2D): Uint8ClampedArray<ArrayBuffer> {
    return new Uint8ClampedArray(ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data);
}
