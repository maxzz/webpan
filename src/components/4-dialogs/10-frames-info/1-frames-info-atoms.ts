import { atom } from "jotai";
import { notice } from "@/ui/local-ui/7-toaster";
import { type Rect } from "@/components/2-main/editor/0-model/0-types";
import { commonFramePrefix, isValidFramePrefix, replaceFramePrefix } from "@/components/2-main/editor/0-model/8-frame-names";
import { activeDocumentAtom, documentsAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { ensurePlaybackForDocument } from "@/components/2-main/editor/1-store/1-player-atoms";
import { idbPutDocument } from "@/components/2-main/editor/1-store/4-idb";
import { renameDocumentFrames } from "@/components/2-main/editor/3-decode/3-build-document";

export const isOpenFramesInfoDialogAtom = atom(false);

/** The active file is open as a set of frames: several of them, all extracted. */
export const hasFrameSetAtom = atom((get) => {
    const doc = get(activeDocumentAtom);
    return !!doc && !doc.fallbackUrl && doc.stored.rawFrames.length > 1;
});

export type FrameInfo = {
    id: string;
    name: string;
    width: number;
    height: number;
    durationMs: number;
    rect?: Rect; // Place on the sprite sheet
};

/** All frames of the active file, sequence by sequence, in playback order. */
export const framesInfoAtom = atom<FrameInfo[]>((get) => {
    const doc = get(activeDocumentAtom);
    if (!doc) {
        return [];
    }
    const rects = new Map(doc.stored.rawFrames.map((spec) => [spec.id, spec.rect]));
    return doc.sequences.flatMap((sequence) => sequence.frames.map(
        ({ id, name, width, height, durationMs }) => ({ id, name, width, height, durationMs, rect: rects.get(id) })
    ));
});

export const framesPrefixAtom = atom((get) => commonFramePrefix(get(activeDocumentAtom)?.stored.rawFrames.map((spec) => spec.name) ?? []));

/** Change the prefix of all frames in the active file and persist it. */
export const setFramesPrefixAtom = atom(null, (get, set, nextPrefix: string) => {
    const doc = get(activeDocumentAtom);
    const prefix = get(framesPrefixAtom);
    if (!doc || nextPrefix === prefix || !isValidFramePrefix(nextPrefix)) {
        return;
    }
    const renamed = renameDocumentFrames(doc, (name) => replaceFramePrefix(name, prefix, nextPrefix));
    set(documentsAtom, get(documentsAtom).map((d) => (d.id === doc.id ? renamed : d)));
    ensurePlaybackForDocument(renamed);
    void idbPutDocument(renamed.stored).catch(() => notice.error('Failed to persist the frame names.'));
});
