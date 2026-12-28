import { type PixiFrame, type PixiSheet, type Rect, type Size } from "./0-types";

/**
 * Parse a PixiJS/TexturePacker-style spritesheet JSON:
 * {
 *   "frames": { "walk_00.png": { "frame": {x,y,w,h}, "rotated": bool, "trimmed": bool,
 *                                "spriteSourceSize": {x,y,w,h}, "sourceSize": {w,h} }, ... },
 *   "meta": { "image": "sheet.png", "size": {w,h}, "scale": "1" }
 * }
 * A frame may also have "duration" in ms (Aseprite and this app's sprite export).
 * Frame order = JSON insertion order (Object.entries order for string keys).
 *
 * Also accepts the "document.json" manifest that this app saves next to separately exported
 * frames, where "frames" is an array of { file, name, durationMs, width, height }.
 */
export function parsePixiSheet(input: unknown): PixiSheet {
    if (!input || typeof input !== 'object') {
        throw new Error('Pixi JSON must be an object.');
    }
    const root = input as Record<string, unknown>;
    const framesRaw = root['frames'];
    if (Array.isArray(framesRaw) && framesRaw.length > 0) {
        const title = root['title'];
        return { frames: framesRaw.map(parseManifestFrame), ...(typeof title === 'string' && title && { title }) };
    }
    if (!framesRaw || typeof framesRaw !== 'object' || Array.isArray(framesRaw)) {
        throw new Error('Pixi JSON has no "frames" object.');
    }

    const frames: PixiFrame[] = [];
    for (const [name, raw] of Object.entries(framesRaw as Record<string, unknown>)) {
        frames.push(parsePixiFrame(name, raw));
    }
    if (frames.length === 0) {
        throw new Error('Pixi JSON contains no frames.');
    }

    const meta = (root['meta'] && typeof root['meta'] === 'object') ? root['meta'] as Record<string, unknown> : undefined;
    const metaImage = typeof meta?.['image'] === 'string' ? (meta['image'] as string) : undefined;
    const metaSizeRaw = meta?.['size'] as Partial<Size> | undefined;
    const metaSize = metaSizeRaw && isPositiveNumber(metaSizeRaw.w) && isPositiveNumber(metaSizeRaw.h)
        ? { w: metaSizeRaw.w as number, h: metaSizeRaw.h as number }
        : undefined;

    return { frames, metaImage, metaSize };
}

function parseManifestFrame(raw: unknown, index: number): PixiFrame {
    const entry = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const { file, name, durationMs, width, height } = entry;
    if (typeof file !== 'string' || !file) {
        throw new Error(`Frame ${index} has no "file".`);
    }
    const frame = parseRect({ x: 0, y: 0, w: width, h: height }, file);
    return {
        name: typeof name === 'string' && name ? name : file,
        file,
        frame,
        rotated: false,
        trimmed: false,
        spriteSourceSize: { ...frame },
        sourceSize: { w: frame.w, h: frame.h },
        ...(isPositiveNumber(durationMs) && { durationMs: durationMs as number }),
    };
}

function parsePixiFrame(name: string, raw: unknown): PixiFrame {
    if (!raw || typeof raw !== 'object') {
        throw new Error(`Frame "${name}" must be an object.`);
    }
    const entry = raw as Record<string, unknown>;
    const frame = parseRect(entry['frame'], name);
    const rotated = entry['rotated'] === true;
    // Stored rect dims are post-rotation; an absent sourceSize means untrimmed.
    const fallbackSize = rotated ? { w: frame.h, h: frame.w } : { w: frame.w, h: frame.h };
    const sourceSize = parseSize(entry['sourceSize'], fallbackSize);
    const spriteSourceSize = entry['spriteSourceSize']
        ? parseRect(entry['spriteSourceSize'], name)
        : { x: 0, y: 0, w: sourceSize.w, h: sourceSize.h };

    return {
        name,
        frame,
        rotated,
        trimmed: entry['trimmed'] === true,
        spriteSourceSize,
        sourceSize,
        ...(isPositiveNumber(entry['duration']) && { durationMs: entry['duration'] as number }),
    };
}

function parseRect(raw: unknown, name: string): Rect {
    if (!raw || typeof raw !== 'object') {
        throw new Error(`Frame "${name}" has no valid rect.`);
    }
    const r = raw as Record<string, unknown>;
    const x = num(r['x']), y = num(r['y']), w = num(r['w']), h = num(r['h']);
    if (x === undefined || y === undefined || w === undefined || h === undefined || w <= 0 || h <= 0) {
        throw new Error(`Frame "${name}" has an invalid rect (need x/y/w/h, w/h > 0).`);
    }
    return { x, y, w, h };
}

function parseSize(raw: unknown, fallback: Size): Size {
    if (!raw || typeof raw !== 'object') {
        return { w: fallback.w, h: fallback.h };
    }
    const s = raw as Record<string, unknown>;
    const w = num(s['w']), h = num(s['h']);
    return (w !== undefined && h !== undefined && w > 0 && h > 0) ? { w, h } : { w: fallback.w, h: fallback.h };
}

function num(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isPositiveNumber(value: unknown): boolean {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
}
