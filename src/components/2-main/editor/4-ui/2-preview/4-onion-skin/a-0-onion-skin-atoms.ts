import { atom, useAtomValue } from "jotai";
import { useSnapshot } from "valtio";
import { isOnionSkinMode, type OnionSkinMode } from "../../../0-model/0-types";
import { nextOnionSkinMode, onionSkinLayers, type OnionLayer } from "../../../0-model/6-onion-skin";
import { activeDocumentAtom, activeSequenceAtom, documentsAtom } from "../../../1-store/0-documents-atoms";
import { activePlaybackAtom } from "../../../1-store/1-player-atoms";
import { idbPutDocument } from "../../../1-store/4-idb";
import { notice } from "@/ui/local-ui/7-toaster";
import { onionSkinSettings } from "./8-onion-skin-local-storage";

//---------------------------------------------------------------------------
// Onion skin mode of the active document, persisted on StoredDocument.onionSkin.

export const activeOnionModeAtom = atom<OnionSkinMode>((get) => {
    const mode = get(activeDocumentAtom)?.stored.onionSkin;
    return isOnionSkinMode(mode) ? mode : 'off';
});

/** Onion skin needs real frame access and more than one frame; buttons and the shortcut are hidden/ignored otherwise. */
export const onionSkinAvailableAtom = atom((get) => {
    const doc = get(activeDocumentAtom);
    const frameCount = get(activeSequenceAtom)?.frames.length ?? 0;
    return !!doc && !doc.fallbackUrl && frameCount > 1;
});

export const setOnionModeAtom = atom(null, (get, set, mode: OnionSkinMode) => {
    const docId = get(activeDocumentAtom)?.id;
    if (!docId) {
        return;
    }
    set(documentsAtom, get(documentsAtom).map((d) => (d.id === docId ? { ...d, stored: { ...d.stored, onionSkin: mode } } : d)));
    const doc = get(documentsAtom).find((d) => d.id === docId);
    if (doc) {
        void idbPutDocument(doc.stored).catch(() => notice.error('Failed to persist the onion skin mode.'));
    }
});

/** Button behaviour: selecting the active mode turns onion skin off. */
export const toggleOnionModeAtom = atom(null, (get, set, mode: Exclude<OnionSkinMode, 'off'>) => {
    set(setOnionModeAtom, get(activeOnionModeAtom) === mode ? 'off' : mode);
});

export const cycleOnionModeAtom = atom(null, (get, set) => {
    set(setOnionModeAtom, nextOnionSkinMode(get(activeOnionModeAtom)));
});

//---------------------------------------------------------------------------

/** Skins to show around the current frame right now: none while playing or when unavailable. */
export function useOnionSkinLayers(): OnionLayer[] {
    const mode = useAtomValue(activeOnionModeAtom);
    const available = useAtomValue(onionSkinAvailableAtom);
    const playback = useAtomValue(activePlaybackAtom);
    const frameCount = useAtomValue(activeSequenceAtom)?.frames.length ?? 0;
    const range = useSnapshot(onionSkinSettings);

    if (!available || !playback || playback.isPlaying) {
        return [];
    }
    return onionSkinLayers(playback.frameIndex, frameCount, mode, range);
}
