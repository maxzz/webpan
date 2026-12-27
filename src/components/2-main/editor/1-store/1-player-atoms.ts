import { atom, getDefaultStore, type PrimitiveAtom } from "jotai";
import { advancePlayback } from "../0-model/5-playback";
import { clampFrameIndex } from "../0-model/5-playback";
import { defaultPlayback, type PlaybackState, type PlayerDocument } from "../0-model/0-types";
import { activeDocumentAtom, activeDocumentIdAtom, activeSequenceAtom, setActiveSequenceInDocAtom } from "./0-documents-atoms";

// Playback state per document id (family of primitive atoms, created lazily).
// Only the transport/preview subscribe to the active document's atom, so the
// rAF ticker does not re-render the whole editor on every frame.

const playbackAtoms = new Map<string, PrimitiveAtom<PlaybackState>>();

export function playbackAtomFor(docId: string): PrimitiveAtom<PlaybackState> {
    let existing = playbackAtoms.get(docId);
    if (!existing) {
        existing = atom<PlaybackState>(defaultPlayback('seq-0'));
        playbackAtoms.set(docId, existing);
    }
    return existing;
}

export function discardPlayback(docId: string): void {
    playbackAtoms.delete(docId);
}

/** Register default playback for a freshly built/restored document. */
export function ensurePlaybackForDocument(doc: PlayerDocument): void {
    const store = getDefaultStore();
    const existing = playbackAtoms.get(doc.id);
    if (!existing) {
        store.set(playbackAtomFor(doc.id), defaultPlayback(doc.activeSequenceId, doc.stored.loopCount ?? 0));
        return;
    }
    const state = store.get(existing);
    if (!doc.sequences.some((s) => s.id === state.sequenceId)) {
        store.set(existing, { ...state, sequenceId: doc.activeSequenceId, frameIndex: 0, accMs: 0, isPlaying: false });
    }
}

//---------------------------------------------------------------------------

export const activePlaybackAtom = atom<PlaybackState | null>(
    (get) => {
        const id = get(activeDocumentIdAtom);
        return id ? get(playbackAtomFor(id)) : null;
    }
);

/**
 * Frames panel view mode (header checkbox next to "Frames"): true (default)
 * shows composited full-screen GIF frames; false shows the raw stored GIF
 * patches. Applies to filmstrip thumbnails, preview, and PNG/ZIP export.
 */
export const compositedFramesAtom = atom(true);

// ---------------------------------------------------------------------------
// Active-document playback write atoms (used directly as onClick handlers).

export const togglePlayAtom = atom(
    null,
    (get, set) => {
        const id = get(activeDocumentIdAtom);
        if (!id) return;
        const frames = get(activeSequenceAtom)?.frames ?? [];
        set(playbackAtomFor(id), (prev) => {
            // Pressing play after a finite-loop GIF played to completion (paused
            // on the last frame, all passes spent) restarts from the beginning.
            let restart: Partial<PlaybackState> = {};
            if (!prev.isPlaying && frames.length > 0 && prev.frameIndex >= frames.length - 1) {
                const finitePasses = prev.loop ? (prev.loopCount ?? 0) : 1;
                if (finitePasses > 0 && (prev.completedPasses ?? 0) >= finitePasses) {
                    restart = { frameIndex: 0, completedPasses: 0 };
                }
            }
            return { ...prev, ...restart, isPlaying: !prev.isPlaying, accMs: 0 };
        });
    }
);

export const setPlayingAtom = atom(
    null,
    (get, set, playing: boolean) => {
        const id = get(activeDocumentIdAtom);
        if (!id) return;
        set(playbackAtomFor(id), (prev) => ({ ...prev, isPlaying: playing, accMs: 0 }));
    }
);

export const stepFrameAtom = atom(
    null,
    (get, set, delta: number) => {
        const id = get(activeDocumentIdAtom);
        const frames = get(activeSequenceAtom)?.frames ?? [];
        if (!id || frames.length === 0) return;
        set(playbackAtomFor(id), (prev) => ({
            ...prev,
            isPlaying: false,
            accMs: 0,
            completedPasses: 0,
            frameIndex: clampFrameIndex(prev.frameIndex + delta, frames.length),
        }));
    }
);

export const setFrameIndexAtom = atom(
    null,
    (get, set, index: number) => {
        const id = get(activeDocumentIdAtom);
        const frames = get(activeSequenceAtom)?.frames ?? [];
        if (!id) return;
        set(playbackAtomFor(id), (prev) => ({ ...prev, frameIndex: clampFrameIndex(index, frames.length), accMs: 0, completedPasses: 0 }));
    }
);

/** Timeline scrub: jump to `index` and stop playback so the clicked frame stays put. */
export const scrubFrameAtom = atom(
    null,
    (get, set, index: number) => {
        const id = get(activeDocumentIdAtom);
        const frames = get(activeSequenceAtom)?.frames ?? [];
        if (!id) return;
        set(playbackAtomFor(id), (prev) => ({
            ...prev,
            isPlaying: false,
            frameIndex: clampFrameIndex(index, frames.length),
            accMs: 0,
            completedPasses: 0,
        }));
    }
);

export const setSpeedAtom = atom(
    null,
    (get, set, speed: number) => {
        const id = get(activeDocumentIdAtom);
        if (!id) return;
        const clamped = Math.min(4, Math.max(0.1, speed));
        set(playbackAtomFor(id), (prev) => ({ ...prev, speed: clamped }));
    }
);

export const toggleLoopAtom = atom(
    null,
    (get, set) => {
        const id = get(activeDocumentIdAtom);
        if (!id) return;
        // The Repeat toggle overrides the file's loop count: on = loop forever,
        // off = a single pass. Pass counting restarts either way.
        set(playbackAtomFor(id), (prev) =>
            prev.loop
                ? { ...prev, loop: false, loopCount: 1, completedPasses: 0 }
                : { ...prev, loop: true, loopCount: 0, completedPasses: 0 });
    }
);

export const selectSequenceAtom = atom(
    null, 
    (get, set, sequenceId: string) => {
    const id = get(activeDocumentIdAtom);
    if (!id) return;
    set(setActiveSequenceInDocAtom, sequenceId);
    set(playbackAtomFor(id), (prev) => ({ ...prev, sequenceId, frameIndex: 0, accMs: 0, isPlaying: false, completedPasses: 0 }));
}
);

// ---------------------------------------------------------------------------
// rAF ticker: mounted by subscribing anywhere (Editor root does). Advances
// only the active document's playback, using the default store.

export const playerTickerAtom = atom(0);
playerTickerAtom.onMount = () => {
    let raf = 0;
    let last = performance.now();
    const store = getDefaultStore();

    const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = now - last;
        last = now;
        const docId = store.get(activeDocumentIdAtom);
        if (!docId) return;
        const playback = store.get(playbackAtomFor(docId));
        if (!playback.isPlaying) return;
        const doc = store.get(activeDocumentAtom);
        const sequence = doc?.sequences.find((s) => s.id === playback.sequenceId) ?? doc?.sequences[0];
        if (!sequence || sequence.frames.length <= 1) return;
        const next = advancePlayback(playback, sequence.frames, dt);
        if (next !== playback) {
            store.set(playbackAtomFor(docId), next);
        }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
};
