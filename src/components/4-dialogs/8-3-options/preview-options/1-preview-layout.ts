import { proxy } from "valtio";

/**
 * Preview-area geometry for the rulers. The preview cell is measured by the
 * Preview component (useResizeObserver writes into previewBoxSize); the ruler
 * math below derives the displayed image box from it. Not persisted.
 */

export const RULER_SIZE = 16;     // px, thickness of the rulers
export const PREVIEW_PADDING = 16; // px, padding around the image inside the preview cell (p-4)

const MIN_TICK_SPACING = 40;      // px, minimum on-screen distance between numbered ticks
const MIN_MINOR_SPACING = 8;      // px, minimum on-screen distance for smaller ticks

export const previewBoxSize = proxy({ width: 0, height: 0 });

export type RulerTickKind = 'major' | 'mid' | 'minor';

export interface RulerTick {
    value: number;         // image px
    kind: RulerTickKind;
}

export interface RulerLayout {
    scale: number;     // displayed px per image px (never upscaled)
    originX: number;   // px, left edge of the image inside the preview cell
    originY: number;   // px, top edge of the image inside the preview cell
    displayWidth: number;  // px, displayed image width
    displayHeight: number; // px, displayed image height
    viewWidth: number;     // px, preview cell / top-ruler length
    viewHeight: number;    // px, preview cell / left-ruler length
    step: number;      // image px between numbered ticks
    ticksX: RulerTick[];
    ticksY: RulerTick[];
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

    return {
        scale,
        originX,
        originY,
        displayWidth: displayW,
        displayHeight: displayH,
        viewWidth: box.width,
        viewHeight: box.height,
        step,
        ticksX: buildAxisTicks(image.width, step, scale),
        ticksY: buildAxisTicks(image.height, step, scale),
    };
}

/** Numbered ticks on the nice step, a numbered far edge when needed, and smaller ticks between them. */
export function buildAxisTicks(size: number, step: number, scale: number): RulerTick[] {
    const majors: number[] = [];
    for (let v = 0; v <= size; v += step) {
        majors.push(v);
    }
    if (majors[majors.length - 1] !== size) {
        majors.push(size);
    }

    const ticks: RulerTick[] = [];
    for (let i = 0; i < majors.length; i++) {
        const value = majors[i]!;
        ticks.push({ value, kind: 'major' });
        const next = majors[i + 1];
        if (next !== undefined) {
            ticks.push(...minorTicksBetween(value, next, step, scale));
        }
    }
    return ticks;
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

/** Finest nice whole-pixel step that divides `majorStep` and stays at least MIN_MINOR_SPACING apart on screen. */
export function pickMinorStep(majorStep: number, scale: number): number | null {
    if (majorStep <= 1) {
        return null;
    }
    const minImagePx = MIN_MINOR_SPACING / scale;
    let magnitude = 1;
    for (;;) {
        for (const m of [1, 2, 5]) {
            const step = m * magnitude;
            if (step >= majorStep) {
                return null;
            }
            if (step >= minImagePx && majorStep % step === 0) {
                return step;
            }
        }
        magnitude *= 10;
    }
}

function minorTicksBetween(start: number, end: number, majorStep: number, scale: number): RulerTick[] {
    const span = end - start;
    if (span <= 1) {
        return [];
    }

    const minImagePx = MIN_MINOR_SPACING / scale;
    const values = new Set<number>();
    const minorStep = pickMinorStep(majorStep, scale);
    if (minorStep) {
        for (let v = start + minorStep; v < end; v += minorStep) {
            if (v - start >= minImagePx && end - v >= minImagePx) {
                values.add(v);
            }
        }
    }

    const mid = start + span / 2;
    if (Number.isInteger(mid) && mid - start >= minImagePx && end - mid >= minImagePx) {
        values.add(mid);
    }

    return [...values].sort((a, b) => a - b).map((value) => ({
        value,
        kind: value === mid ? 'mid' : 'minor',
    }));
}
