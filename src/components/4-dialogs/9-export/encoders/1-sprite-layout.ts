import { type Size } from "@/components/2-main/editor/0-model/0-types";
import { type SpriteOptions } from "../9-types-export";

export interface SpriteLayout {
    columns: number;
    rows: number;
    width: number;
    height: number;
    cells: { x: number; y: number; }[]; // Top-left corner of each frame's cell, row by row
}

/** Smallest box that holds every frame. */
export function maxFrameSize(frames: readonly { width: number; height: number; }[]): Size {
    return frames.reduce<Size>((max, { width, height }) => ({ w: Math.max(max.w, width), h: Math.max(max.h, height) }), { w: 1, h: 1 });
}

export function spriteLayout(frameCount: number, cell: Size, { gridMode, count, padding, spacing }: Omit<SpriteOptions, 'saveJson'>): SpriteLayout {
    const total = Math.max(1, frameCount);
    const fixed = Math.min(total, Math.max(1, count));
    const columns = gridMode === 'columns' ? fixed
        : gridMode === 'rows' ? Math.ceil(total / fixed)
            : Math.ceil(Math.sqrt(total));
    const rows = gridMode === 'rows' ? fixed : Math.ceil(total / columns);

    return {
        columns,
        rows,
        width: 2 * padding + columns * cell.w + (columns - 1) * spacing,
        height: 2 * padding + rows * cell.h + (rows - 1) * spacing,
        cells: Array.from({ length: frameCount }, (_, i) => ({
            x: padding + (i % columns) * (cell.w + spacing),
            y: padding + Math.floor(i / columns) * (cell.h + spacing),
        })),
    };
}
