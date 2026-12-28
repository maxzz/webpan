import { type PixiSheet } from "./0-types";

export type FileItem = {
    file: File;
    name: string;
    ext: string;
    mime: string;
};

export type ClassifiedFiles = {
    animated: FileItem[];
    stills: FileItem[];
    jsons: FileItem[];
    others: FileItem[];
};

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg']);
const ANIMATED_EXTS = new Set(['gif', 'apng']);

export function fileExt(name: string): string {
    const dot = name.lastIndexOf('.');
    return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function baseNameNoExt(name: string): string {
    const base = name.split(/[\\/]/).pop() ?? name;
    const dot = base.lastIndexOf('.');
    return (dot >= 0 ? base.slice(0, dot) : base).toLowerCase();
}

export function toFileItem(file: File): FileItem {
    return { file, name: file.name, ext: fileExt(file.name), mime: (file.type || '').toLowerCase() };
}

/** Animated WebP needs a content sniff (RIFF/WEBP + ANIM chunk); GIF/APNG by extension/mime. */
export async function isAnimatedWebp(file: File): Promise<boolean> {
    try {
        const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
        const ascii = (bytes: Uint8Array, from: number, len: number) =>
            String.fromCharCode(...bytes.subarray(from, from + len));
        // RIFF....WEBP, then look for ANIM/VP8X...ANIM within the header window.
        if (ascii(head, 0, 4) !== 'RIFF' || ascii(head, 8, 4) !== 'WEBP') {
            return false;
        }
        const text = String.fromCharCode(...head);
        return text.includes('ANIM');
    } catch {
        return false;
    }
}

export function isAnimatedByName(item: FileItem): boolean {
    return ANIMATED_EXTS.has(item.ext) || item.mime === 'image/gif' || item.mime === 'image/apng';
}

export function isImageItem(item: FileItem): boolean {
    return item.mime.startsWith('image/') || IMAGE_EXTS.has(item.ext);
}

export function isJsonItem(item: FileItem): boolean {
    return item.ext === 'json' || item.mime === 'application/json';
}

/** Synchronous classification (WebP animation resolved by the async open atom). */
export function classifyFiles(files: readonly File[]): ClassifiedFiles {
    const rv: ClassifiedFiles = { animated: [], stills: [], jsons: [], others: [] };
    for (const file of files) {
        const item = toFileItem(file);
        if (isJsonItem(item)) {
            rv.jsons.push(item);
        } else if (isAnimatedByName(item)) {
            rv.animated.push(item);
        } else if (isImageItem(item)) {
            rv.stills.push(item);
        } else {
            rv.others.push(item);
        }
    }
    return rv;
}

/**
 * Pair an atlas JSON with its sheet image:
 * 1. `meta.image` basename match, 2. sole still + sole json.
 */
export function matchAtlasImage(sheet: PixiSheet, stills: readonly FileItem[]): FileItem | null {
    if (sheet.frames.some((f) => f.file)) {
        return null; // Every frame has its own image file, so there is no sheet
    }
    if (sheet.metaImage) {
        const wanted = sheet.metaImage.split(/[\\/]/).pop()?.toLowerCase();
        const hit = stills.find((s) => s.name.toLowerCase() === wanted);
        if (hit) {
            return hit;
        }
    }
    return stills.length === 1 ? stills[0]! : null;
}

/** Lowercase name of the image file behind a frame. */
function frameFileKey(frame: PixiSheet['frames'][number]): string {
    return (frame.file ?? frame.name).toLowerCase();
}

/** True when every JSON frame name matches a dropped still filename (frames are separate files). */
export function jsonFramesMatchStills(sheet: PixiSheet, stills: readonly FileItem[]): boolean {
    if (stills.length === 0) {
        return false;
    }
    const names = new Set(stills.map((s) => s.name.toLowerCase()));
    return sheet.frames.every((f) => names.has(frameFileKey(f)));
}

/** Pixi frames backed by separate still files, in JSON order; null when they do not match. */
export function matchSeparateFrames(sheet: PixiSheet, stills: readonly FileItem[]): FileItem[] | null {
    if (!jsonFramesMatchStills(sheet, stills)) {
        return null;
    }
    const byName = new Map(stills.map((s) => [s.name.toLowerCase(), s]));
    return sheet.frames.map((f) => byName.get(frameFileKey(f))!);
}
