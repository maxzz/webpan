import { proxy } from "valtio";

/**
 * Preview-area geometry for the rulers. The preview cell is measured by the
 * Preview component (useResizeObserver writes into previewBoxSize); the ruler
 * math below derives the displayed image box from it. Not persisted.
 */

export const RULER_SIZE = 16;     // px, thickness of the rulers
export const PREVIEW_PADDING = 16; // px, padding around the image inside the preview cell (p-4)

const MIN_TICK_SPACING = 40;      // px, minimum on-screen distance between ticks

export const previewBoxSize = proxy({ width: 0, height: 0 });

export interface RulerLayout {
    scale: number;     // displayed px per image px (never upscaled)
    originX: number;   // px, left edge of the image inside the preview cell
    originY: number;   // px, top edge of the image inside the preview cell
    displayWidth: number;  // px, displayed image width
    displayHeight: number; // px, displayed image height
    step: number;      // image px between ticks
    ticksX: number[];  // image px positions
    ticksY: number[];
}

/** Image size is the drawn canvas size; the element is object-contain centered inside the padded cell. */
export function computePreviewRulers(box: { width: number; height: number; }, image: { width: number; height: number; }): RulerLayout | null {
    const availW = box.width - 2 * PREVIEW_PADDING;
    const availH = box.height - 2 * PREVIEW_PADDING;
    if (availW <= 0 || availH <= 0 || image.width <= 0 || image.height <= 0) {
        return null;
    }

    const scale = Math.min(1, availW / image.width, availH / image.height);
    const displayW = image.width * scale;
    const displayH = image.height * scale;
    const originX = PREVIEW_PADDING + (availW - displayW) / 2;
    const originY = PREVIEW_PADDING + (availH - displayH) / 2;
    const step = pickTickStep(scale);

    const ticksX: number[] = [];
    for (let v = 0; v <= image.width; v += step) ticksX.push(v);

    const ticksY: number[] = [];
    for (let v = 0; v <= image.height; v += step) ticksY.push(v);

    return { scale, originX, originY, displayWidth: displayW, displayHeight: displayH, step, ticksX, ticksY };
}

/** Smallest "nice" step (1, 2, 5 × 10^n) whose on-screen spacing reaches MIN_TICK_SPACING. */
function pickTickStep(scale: number): number {
    const minImagePx = MIN_TICK_SPACING / scale;
    let magnitude = 1;
    for (;;) {
        for (const m of [1, 2, 5]) {
            const step = m * magnitude;
            if (step >= minImagePx) return step;
        }
        magnitude *= 10;
    }
}
