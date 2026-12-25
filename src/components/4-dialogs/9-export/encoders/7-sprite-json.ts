import { type Rect, type Size } from "@/components/2-main/editor/0-model/0-types";
import { type SpriteLayout } from "./1-sprite-layout";

interface SpriteJsonFrame {
    frame: Rect;
    rotated: boolean;
    trimmed: boolean;
    spriteSourceSize: Rect;
    sourceSize: Size;
    duration: number; // ms, as written by Aseprite
}

export interface SpriteJson {
    frames: Record<string, SpriteJsonFrame>;
    animations: Record<string, string[]>; // PixiJS: Spritesheet.animations
    meta: { app: string; version: string; image: string; format: string; size: Size; scale: string; };
}

/**
 * Sheet description in the TexturePacker "JSON Hash" format, the one PixiJS loads natively.
 * Every frame covers its whole cell, so frames of different sizes stay aligned when played.
 */
export function spriteJson({ frames, cell, layout, imageName, animationName }: {
    frames: readonly { name: string; durationMs: number; }[];
    cell: Size;
    layout: SpriteLayout;
    imageName: string;
    animationName: string;
}): SpriteJson {
    const names = uniqueFrameNames(frames.map((frame) => frame.name));
    return {
        frames: Object.fromEntries(frames.map(({ durationMs }, i) => [names[i]!, {
            frame: { ...layout.cells[i]!, ...cell },
            rotated: false,
            trimmed: false,
            spriteSourceSize: { x: 0, y: 0, ...cell },
            sourceSize: { ...cell },
            duration: durationMs,
        }])),
        animations: { [animationName]: names },
        meta: {
            app: 'webpan',
            version: '1.0',
            image: imageName,
            format: 'RGBA8888',
            size: { w: layout.width, h: layout.height },
            scale: '1',
        },
    };
}

/** Names become object keys: they must be unique, and all-digit keys would be reordered by JavaScript. */
function uniqueFrameNames(names: readonly string[]): string[] {
    const used = new Set<string>();
    return names.map((original) => {
        const name = /^\d*$/.test(original) ? `frame_${original}` : original;
        const dot = name.lastIndexOf('.');
        const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
        let unique = name;
        for (let n = 2; used.has(unique); n++) {
            unique = `${base}_${n}${extension}`;
        }
        used.add(unique);
        return unique;
    });
}
