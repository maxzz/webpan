import { EXPORT_LIMITS, GIF_COLORS, GIF_SCALES, WEBP_QUALITIES, type ExportSettings } from "../9-types-export";

/** Export dialog settings, kept under their own localStorage key. */

const STORAGE_ID = "webpan__export__v1.0";

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
    format: 'png',
    scope: 'all',
    gif: {
        loopMode: 'forever',
        loopCount: 3,
        overrideDelay: false,
        delayMs: 100,
        colors: 256,
        dither: 'floyd-steinberg',
        scale: 1,
        transparent: true,
        matteColor: '#ffffff',
    },
    webp: {
        mode: 'animation',
        stillFormat: 'webp',
        quality: 'lossless',
    },
    sprite: {
        gridMode: 'auto',
        count: 4,
        padding: 0,
        spacing: 0,
        saveJson: true,
    },
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Take every valid stored value; anything missing or invalid gets its default. */
export function getValidExportSettings(stored: unknown): ExportSettings {
    const root = asRecord(stored);
    const gif = asRecord(root.gif);
    const webp = asRecord(root.webp);
    const sprite = asRecord(root.sprite);
    const d = DEFAULT_EXPORT_SETTINGS;
    return {
        format: oneOf(root.format, ['png', 'gif', 'webp'], d.format),
        scope: oneOf(root.scope, ['all', 'current', 'selected'], d.scope),
        gif: {
            loopMode: oneOf(gif.loopMode, ['forever', 'once', 'count'], d.gif.loopMode),
            loopCount: integerIn(gif.loopCount, EXPORT_LIMITS.loopCount, d.gif.loopCount),
            overrideDelay: bool(gif.overrideDelay, d.gif.overrideDelay),
            delayMs: integerIn(gif.delayMs, EXPORT_LIMITS.delayMs, d.gif.delayMs),
            colors: oneOf(gif.colors, GIF_COLORS, d.gif.colors),
            dither: oneOf(gif.dither, ['none', 'floyd-steinberg', 'ordered'], d.gif.dither),
            scale: oneOf(gif.scale, GIF_SCALES, d.gif.scale),
            transparent: bool(gif.transparent, d.gif.transparent),
            matteColor: typeof gif.matteColor === 'string' && HEX_COLOR.test(gif.matteColor) ? gif.matteColor : d.gif.matteColor,
        },
        webp: {
            mode: oneOf(webp.mode, ['animation', 'sprite', 'frames'], d.webp.mode),
            stillFormat: oneOf(webp.stillFormat, ['webp', 'png'], d.webp.stillFormat),
            quality: oneOf(webp.quality, WEBP_QUALITIES, d.webp.quality),
        },
        sprite: {
            gridMode: oneOf(sprite.gridMode, ['auto', 'columns', 'rows'], d.sprite.gridMode),
            count: integerIn(sprite.count, EXPORT_LIMITS.gridCount, d.sprite.count),
            padding: integerIn(sprite.padding, EXPORT_LIMITS.gap, d.sprite.padding),
            spacing: integerIn(sprite.spacing, EXPORT_LIMITS.gap, d.sprite.spacing),
            saveJson: bool(sprite.saveJson, d.sprite.saveJson),
        },
    };
}

function asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function oneOf<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
    return allowed.find((item) => item === value) ?? fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
    return typeof value === 'boolean' ? value : fallback;
}

function integerIn(value: unknown, { min, max }: { min: number; max: number; }, fallback: number): number {
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

//---------------------------------------------------------------------------

export function loadExportSettings(): ExportSettings {
    try {
        return getValidExportSettings(JSON.parse(localStorage.getItem(STORAGE_ID) ?? 'null'));
    } catch (e) {
        console.error("Failed to load export settings", e);
        return DEFAULT_EXPORT_SETTINGS;
    }
}

export function saveExportSettings(settings: ExportSettings): void {
    try {
        localStorage.setItem(STORAGE_ID, JSON.stringify(settings));
    } catch (e) {
        console.error("Failed to save export settings", e);
    }
}
