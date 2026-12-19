import { atom, type Getter, type Setter } from "jotai";
import { type GuideAxis, type StoredGuides } from "../../../0-model/0-types";
import { activeDocumentAtom, documentsAtom } from "../../../1-store/0-documents-atoms";
import { idbPutDocument } from "../../../1-store/4-idb";
import { notice } from "@/ui/local-ui/7-toaster";

// ---------------------------------------------------------------------------
// Ruler guides of the active document. Committed guides live on
// StoredDocument.guides (persisted to IndexedDB with the document); the drag
// in progress and the undo history are transient.

const EMPTY_GUIDES: StoredGuides = { horizontal: [], vertical: [], locked: false, visible: true, showButtons: false };

const HISTORY_LIMIT = 50;

/** Fill flags missing from documents saved before visibility and the button strip existed. */
export function normalizeGuides(guides?: StoredGuides): StoredGuides {
    return {
        horizontal: guides?.horizontal ?? [],
        vertical: guides?.vertical ?? [],
        locked: guides?.locked ?? false,
        visible: guides?.visible ?? true,
        showButtons: guides?.showButtons ?? false,
    };
}

export const activeGuidesAtom = atom<StoredGuides>((get) => normalizeGuides(get(activeDocumentAtom)?.stored.guides));

function writeGuides(get: Getter, set: Setter, docId: string, guides: StoredGuides) {
    set(documentsAtom, get(documentsAtom).map((d) => (d.id === docId ? { ...d, stored: { ...d.stored, guides } } : d)));
    const doc = get(documentsAtom).find((d) => d.id === docId);
    if (doc) {
        void idbPutDocument(doc.stored).catch(() => notice.error('Failed to persist the guides.'));
    }
}

// ---------------------------------------------------------------------------
// Undo history: per document, in memory only. Snapshots hold positions only,
// so undo never flips the lock.

type GuidePositions = Pick<StoredGuides, 'horizontal' | 'vertical'>;

interface GuidesHistory {
    past: GuidePositions[];
    future: GuidePositions[];
}

const guidesHistoryAtom = atom<Record<string, GuidesHistory>>({});

function positionsOf(guides: StoredGuides): GuidePositions {
    return { horizontal: guides.horizontal, vertical: guides.vertical };
}

/** Apply an undoable change to the active document's guides. */
export const changeGuidesAtom = atom(null, (get, set, recipe: (guides: StoredGuides) => GuidePositions) => {
    const doc = get(activeDocumentAtom);
    if (!doc) {
        return;
    }
    const current = get(activeGuidesAtom);
    const next = recipe(current);
    if (sameList(next.horizontal, current.horizontal) && sameList(next.vertical, current.vertical)) {
        return;
    }
    const history = get(guidesHistoryAtom)[doc.id] ?? { past: [], future: [] };
    set(guidesHistoryAtom, {
        ...get(guidesHistoryAtom),
        [doc.id]: { past: [...history.past, positionsOf(current)].slice(-HISTORY_LIMIT), future: [] },
    });
    writeGuides(get, set, doc.id, { ...current, ...next });
});

function stepHistory(get: Getter, set: Setter, direction: 'undo' | 'redo'): boolean {
    const doc = get(activeDocumentAtom);
    if (!doc) {
        return false;
    }
    const history = get(guidesHistoryAtom)[doc.id];
    const source = direction === 'undo' ? history?.past : history?.future;
    if (!history || !source?.length) {
        return false;
    }
    const current = get(activeGuidesAtom);
    const target = source[source.length - 1]!;
    const remaining = source.slice(0, -1);
    const pushed = [...(direction === 'undo' ? history.future : history.past), positionsOf(current)];
    set(guidesHistoryAtom, {
        ...get(guidesHistoryAtom),
        [doc.id]: direction === 'undo' ? { past: remaining, future: pushed } : { past: pushed, future: remaining },
    });
    writeGuides(get, set, doc.id, { ...current, ...target });
    return true;
}

/** Returns true when there was something to undo. */
export const undoGuidesAtom = atom(null, (get, set) => stepHistory(get, set, 'undo'));

/** Returns true when there was something to redo. */
export const redoGuidesAtom = atom(null, (get, set) => stepHistory(get, set, 'redo'));

// ---------------------------------------------------------------------------
// Edits

export const setGuidesLockedAtom = atom(null, (get, set, locked: boolean) => {
    const doc = get(activeDocumentAtom);
    if (doc) {
        writeGuides(get, set, doc.id, { ...get(activeGuidesAtom), locked });
    }
});

export const setGuidesVisibleAtom = atom(null, (get, set, visible: boolean) => {
    const doc = get(activeDocumentAtom);
    if (doc) {
        writeGuides(get, set, doc.id, { ...get(activeGuidesAtom), visible });
    }
});

export const setGuideButtonsAtom = atom(null, (get, set, showButtons: boolean) => {
    const doc = get(activeDocumentAtom);
    if (doc) {
        writeGuides(get, set, doc.id, { ...get(activeGuidesAtom), showButtons });
    }
});

export const addGuideAtom = atom(null, (get, set, { axis, pos }: { axis: GuideAxis; pos: number; }) => {
    if (!get(activeGuidesAtom).visible) {
        set(setGuidesVisibleAtom, true);
    }
    set(changeGuidesAtom, (g) => ({ ...positionsOf(g), [axis]: [...g[axis], pos] }));
});

export const moveGuideAtom = atom(null, (_get, set, { axis, index, pos }: { axis: GuideAxis; index: number; pos: number; }) => {
    set(changeGuidesAtom, (g) => ({ ...positionsOf(g), [axis]: g[axis].map((v, i) => (i === index ? pos : v)) }));
});

export const deleteGuideAtom = atom(null, (_get, set, { axis, index }: { axis: GuideAxis; index: number; }) => {
    set(changeGuidesAtom, (g) => ({ ...positionsOf(g), [axis]: g[axis].filter((_, i) => i !== index) }));
});

/** Clear one axis, or both when axis is omitted. */
export const clearGuidesAtom = atom(null, (_get, set, axis?: GuideAxis) => {
    set(changeGuidesAtom, (g) => ({
        horizontal: !axis || axis === 'horizontal' ? [] : g.horizontal,
        vertical: !axis || axis === 'vertical' ? [] : g.vertical,
    }));
});

// ---------------------------------------------------------------------------
// Drag in progress. `index` is null while creating a new guide from a ruler.

export interface GuideDrag {
    axis: GuideAxis;
    index: number | null;
    pos: number;        // image px, snapped
    removing: boolean;  // pointer is over the guide's own ruler (or past it)
    cursorX: number;    // px, pointer inside the preview cell, for the position label
    cursorY: number;
}

export const guideDragAtom = atom<GuideDrag | null>(null);

export const endGuideDragAtom = atom(null, (get, set) => {
    const drag = get(guideDragAtom);
    set(guideDragAtom, null);
    if (!drag) {
        return;
    }
    const { axis, index, pos, removing } = drag;
    if (index === null) {
        if (!removing) {
            set(addGuideAtom, { axis, pos });
        }
    } else if (removing) {
        set(deleteGuideAtom, { axis, index });
    } else {
        set(moveGuideAtom, { axis, index, pos });
    }
});

// ---------------------------------------------------------------------------
// Set position… dialog target

export const guidePositionEditAtom = atom<{ axis: GuideAxis; index: number; } | null>(null);

function sameList(a: number[], b: number[]) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
}
