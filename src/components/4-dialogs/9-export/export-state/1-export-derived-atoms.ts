import { atom } from "jotai";
import { type RuntimeFrame } from "@/components/2-main/editor/0-model/0-types";
import { activeDocumentAtom, activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { activePlaybackAtom } from "@/components/2-main/editor/1-store/1-player-atoms";
import { safeBaseName } from "@/components/2-main/editor/1-store/3-export-atoms";
import { type StillFormat } from "../9-types-export";
import { maxFrameSize, spriteLayout } from "../encoders/1-sprite-layout";
import { cleanFileName } from "./3-file-name";
import { exportCustomNameAtom, exportFormatAtom, exportGifOptionsAtom, exportScopeAtom, exportSelectedFramesAtom, exportSpriteOptionsAtom, exportWebpOptionsAtom } from "./0-export-atoms";

const MAX_SIDE_WEBP = 16383;
const MAX_SIDE_CANVAS = 16384; // Also the practical limit for GIF, which is rendered through a canvas

/** What the current settings produce. 'frames' is one image, or a ZIP when there are several. */
export type ExportOutput =
    | { kind: 'gif'; }
    | { kind: 'webp-animation'; }
    | { kind: 'sprite'; still: StillFormat; }
    | { kind: 'frames'; still: StillFormat; };

export const exportOutputAtom = atom<ExportOutput>((get) => {
    const format = get(exportFormatAtom);
    if (format === 'gif') {
        return { kind: 'gif' };
    }
    if (format === 'png') {
        return { kind: 'frames', still: 'png' };
    }
    const { mode, stillFormat } = get(exportWebpOptionsAtom);
    return mode === 'animation' ? { kind: 'webp-animation' } : { kind: mode, still: stillFormat };
});

/** Scope resolved to frame indices of the active sequence, in playback order. */
export const exportFrameIndicesAtom = atom<number[]>((get) => {
    const count = get(activeSequenceAtom)?.frames.length ?? 0;
    const all = Array.from({ length: count }, (_, i) => i);
    switch (get(exportScopeAtom)) {
        case 'all': return all;
        case 'current': {
            const current = get(activePlaybackAtom)?.frameIndex ?? 0;
            return all.filter((i) => i === current);
        }
        case 'selected': {
            const selected = get(exportSelectedFramesAtom);
            return all.filter((i) => selected.has(i));
        }
    }
});

export const exportFramesAtom = atom<{ index: number; frame: RuntimeFrame; }[]>((get) => {
    const frames = get(activeSequenceAtom)?.frames ?? [];
    return get(exportFrameIndicesAtom).map((index) => ({ index, frame: frames[index]! }));
});

export const exportSpriteLayoutAtom = atom((get) => {
    const frames = get(exportFramesAtom).map((item) => item.frame);
    return spriteLayout(frames.length, maxFrameSize(frames), get(exportSpriteOptionsAtom));
});

/** Pixel size of the result; null when separate frames keep their own sizes. */
export const exportSizeAtom = atom<{ w: number; h: number; } | null>((get) => {
    const { kind } = get(exportOutputAtom);
    if (kind === 'frames') {
        return null;
    }
    if (kind === 'sprite') {
        const { width, height } = get(exportSpriteLayoutAtom);
        return { w: width, h: height };
    }
    const size = maxFrameSize(get(exportFramesAtom).map((item) => item.frame));
    const scale = kind === 'gif' ? get(exportGifOptionsAtom).scale : 1;
    return { w: Math.max(1, Math.round(size.w * scale)), h: Math.max(1, Math.round(size.h * scale)) };
});

/** Suggested name, without the extension. */
export const exportAutoNameAtom = atom((get) => {
    const doc = get(activeDocumentAtom);
    const sequence = get(activeSequenceAtom);
    if (!doc || !sequence) {
        return '';
    }
    const output = get(exportOutputAtom);
    const indices = get(exportFrameIndicesAtom);
    const base = safeBaseName(`${doc.title}`) + `_${sequence.name.replace(/[\\/:*?"<>|]/g, '_')}`;
    switch (output.kind) {
        case 'gif':
        case 'webp-animation': return base;
        case 'sprite': return `${base}_sprite`;
        case 'frames': return indices.length === 1
            ? `${base}_frame_${String(indices[0]).padStart(4, '0')}`
            : `${base}_${output.still}`;
    }
});

/** Follows from the settings, including the leading dot. */
export const exportExtensionAtom = atom((get) => {
    const output = get(exportOutputAtom);
    switch (output.kind) {
        case 'gif': return '.gif';
        case 'webp-animation': return '.webp';
        case 'sprite': return get(exportSpriteOptionsAtom).saveJson ? '.zip' : `.${output.still}`;
        case 'frames': return get(exportFrameIndicesAtom).length === 1 ? `.${output.still}` : '.zip';
    }
});

export const exportFileNameAtom = atom((get) => {
    const extension = get(exportExtensionAtom);
    return (cleanFileName(get(exportCustomNameAtom) ?? '', extension) || get(exportAutoNameAtom)) + extension;
});

/** Why the export can't run with the current settings, or null when it can. */
export const exportProblemAtom = atom<string | null>((get) => {
    const doc = get(activeDocumentAtom);
    const frames = get(exportFramesAtom);
    if (!doc) {
        return 'No file is open.';
    }
    if (doc.fallbackUrl || frames.some(({ frame }) => frame.fallbackUrl || !(frame.canvas ?? frame.bitmap))) {
        return 'Frame export is unavailable in <img> fallback mode (frames could not be extracted).';
    }
    if (frames.length === 0) {
        return get(exportScopeAtom) === 'selected' ? 'Select at least one frame.' : 'There are no frames to export.';
    }

    const output = get(exportOutputAtom);
    const { w, h } = get(exportSizeAtom) ?? maxFrameSize(frames.map(({ frame }) => frame));
    const isWebp = output.kind === 'webp-animation' || ('still' in output && output.still === 'webp');
    const maxSide = isWebp ? MAX_SIDE_WEBP : MAX_SIDE_CANVAS;
    const side = Math.max(w, h);
    if (side > maxSide) {
        return `The result is too large: ${side} px (limit ${maxSide} px per side).`;
    }
    return null;
});

/** Export progress 0..1 while an export is running, otherwise null. */
export const exportProgressAtom = atom<number | null>(null);

export const exportCanEmitAtom = atom((get) => get(exportProblemAtom) === null && get(exportProgressAtom) === null);

export const exportSummaryAtom = atom((get) => {
    const count = get(exportFrameIndicesAtom).length;
    const size = get(exportSizeAtom);
    const parts = [`${count} ${count === 1 ? 'frame' : 'frames'}`];
    if (get(exportOutputAtom).kind === 'sprite') {
        const { columns, rows } = get(exportSpriteLayoutAtom);
        parts.push(`${columns} × ${rows} cells`);
    }
    if (size) {
        parts.push(`${size.w} × ${size.h} px`);
    }
    return parts.join(' · ');
});
