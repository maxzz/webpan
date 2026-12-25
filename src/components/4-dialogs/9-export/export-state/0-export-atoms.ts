import { atom } from "jotai";
import { activeDocumentAtom, activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { setPlayingAtom } from "@/components/2-main/editor/1-store/1-player-atoms";
import { type ExportFormat, type ExportScope, type ExportSettings, isOpenExportDialogAtom } from "../9-types-export";
import { loadExportSettings, saveExportSettings } from "./4-export-local-storage";

// Settings of the dialog. Every change is saved, so they survive a restart.

const settingsAtom = atom<ExportSettings>(loadExportSettings());

const updateSettingsAtom = atom(null, (get, set, patch: Partial<ExportSettings>) => {
    const next = { ...get(settingsAtom), ...patch };
    set(settingsAtom, next);
    saveExportSettings(next);
});

export const exportFormatAtom = atom(
    (get) => get(settingsAtom).format,
    (_get, set, format: ExportFormat) => set(updateSettingsAtom, { format }),
);

export const exportScopeAtom = atom(
    (get) => get(settingsAtom).scope,
    (_get, set, scope: ExportScope) => set(updateSettingsAtom, { scope }),
);

/** Options of one group. The setter merges a partial update. */
function optionsAtom<K extends 'gif' | 'webp' | 'sprite'>(group: K) {
    return atom(
        (get) => get(settingsAtom)[group],
        (get, set, patch: Partial<ExportSettings[K]>) => set(updateSettingsAtom, { [group]: { ...get(settingsAtom)[group], ...patch } }),
    );
}

export const exportGifOptionsAtom = optionsAtom('gif');
export const exportWebpOptionsAtom = optionsAtom('webp');
export const exportSpriteOptionsAtom = optionsAtom('sprite');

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
