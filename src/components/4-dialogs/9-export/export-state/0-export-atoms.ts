import { atom } from "jotai";
import { activeDocumentAtom, activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { setPlayingAtom } from "@/components/2-main/editor/1-store/1-player-atoms";
import { type ExportFormat, type ExportScope, type GifOptions, type SpriteOptions, type WebpOptions, isOpenExportDialogAtom } from "../9-types-export";

/** Object atom whose setter merges a partial update. */
function patchableAtom<T extends object>(initial: T) {
    const baseAtom = atom(initial);
    return atom(
        (get) => get(baseAtom),
        (get, set, patch: Partial<T>) => set(baseAtom, { ...get(baseAtom), ...patch }),
    );
}

export const exportFormatAtom = atom<ExportFormat>('png');
export const exportScopeAtom = atom<ExportScope>('all');

export const exportGifOptionsAtom = patchableAtom<GifOptions>({
    loopMode: 'forever',
    loopCount: 3,
    overrideDelay: false,
    delayMs: 100,
    colors: 256,
    dither: 'floyd-steinberg',
    scale: 1,
    transparent: true,
    matteColor: '#ffffff',
});

export const exportWebpOptionsAtom = patchableAtom<WebpOptions>({
    mode: 'animation',
    stillFormat: 'webp',
    quality: 90,
});

export const exportSpriteOptionsAtom = patchableAtom<SpriteOptions>({
    gridMode: 'auto',
    count: 4,
    padding: 0,
    spacing: 0,
    saveJson: true,
});

//---------------------------------------------------------------------------
// Frame selection. It belongs to one sequence of one document: switching to
// another one yields an empty selection without any reset effect.

const selectionAtom = atom<{ key: string; indices: ReadonlySet<number>; }>({ key: '', indices: new Set<number>() });

const NO_FRAMES: ReadonlySet<number> = new Set();

const selectionKeyAtom = atom((get) => {
    const doc = get(activeDocumentAtom);
    return `${doc?.id}/${doc?.groupingMode}/${get(activeSequenceAtom)?.id}`;
});

export const exportSelectedFramesAtom = atom(
    (get) => {
        const { key, indices } = get(selectionAtom);
        return key === get(selectionKeyAtom) ? indices : NO_FRAMES;
    },
    (get, set, indices: ReadonlySet<number>) => set(selectionAtom, { key: get(selectionKeyAtom), indices }),
);

export const toggleExportFrameAtom = atom(null, (get, set, index: number) => {
    const next = new Set(get(exportSelectedFramesAtom));
    if (!next.delete(index)) {
        next.add(index);
    }
    set(exportSelectedFramesAtom, next);
});

export const selectAllExportFramesAtom = atom(null, (get, set, selected: boolean) => {
    const count = selected ? get(activeSequenceAtom)?.frames.length ?? 0 : 0;
    set(exportSelectedFramesAtom, new Set(Array.from({ length: count }, (_, i) => i)));
});

//---------------------------------------------------------------------------

// File name typed by the user, without the extension. Like the selection, it belongs
// to one sequence. null = not edited, so the automatic name is used.

const customNameAtom = atom<{ key: string; name: string; }>({ key: '', name: '' });

export const exportCustomNameAtom = atom(
    (get) => {
        const { key, name } = get(customNameAtom);
        return key === get(selectionKeyAtom) ? name : null;
    },
    (get, set, name: string) => set(customNameAtom, { key: get(selectionKeyAtom), name }),
);

//---------------------------------------------------------------------------

/** Open the dialog. Playback is paused so that "current frame" stays the frame the user sees. */
export const openExportDialogAtom = atom(null, (_get, set) => {
    set(setPlayingAtom, false);
    set(isOpenExportDialogAtom, true);
});
