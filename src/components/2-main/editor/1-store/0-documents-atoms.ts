import { atom } from "jotai";
import { type PlayerDocument, type Sequence } from "../0-model/0-types";
import { disposeDocument, regroupDocument } from "../3-decode/3-build-document";
import { idbDeleteDocument, idbPutDocument } from "./4-idb";
import { notice } from "@/ui/local-ui/7-toaster";

// ---------------------------------------------------------------------------
// Document/tab state. Transient runtime documents live in Jotai; their
// serializable StoredDocument+Blobs are mirrored to IndexedDB (4-idb.ts).

export const documentsAtom = atom<PlayerDocument[]>([]);
export const activeDocumentIdAtom = atom<string | null>(null);

export const activeDocumentAtom = atom(
    (get) => {
        const id = get(activeDocumentIdAtom);
        return get(documentsAtom).find((doc) => doc.id === id) ?? get(documentsAtom)[0] ?? null;
    }
);

export const activeSequenceAtom = atom<Sequence | null>(
    (get) => {
        const doc = get(activeDocumentAtom);
        if (!doc) {
            return null;
        }
        return doc.sequences.find((s) => s.id === doc.activeSequenceId) ?? doc.sequences[0] ?? null;
    }
);

export const hasDocumentsAtom = atom(
    (get) => get(documentsAtom).length > 0
);

// ---------------------------------------------------------------------------

export type AddDocumentsDestination = 'newTab' | 'replace';

/** Insert built documents (append for newTab; swap the active doc for replace). */
export const addDocumentsAtom = atom(
    null,
    (get, set, { docs, destination }: { docs: PlayerDocument[]; destination: AddDocumentsDestination; }) => {
        if (docs.length === 0) {
            return;
        }
        const current = get(documentsAtom);
        if (destination === 'replace' && current.length > 0) {
            const replacedId = get(activeDocumentIdAtom) ?? current[0]!.id;
            const index = Math.max(0, current.findIndex((d) => d.id === replacedId));
            const replaced = current[index];
            const next = [...current];
            next.splice(index, 1, ...docs);
            set(documentsAtom, next);
            set(activeDocumentIdAtom, docs[0]!.id);
            if (replaced) {
                disposeDocument(replaced);
                void idbDeleteDocument(replaced.stored).catch(() => undefined);
            }
            return;
        }
        const maxOrder = current.reduce((max, d) => Math.max(max, d.stored.order), -1);
        docs.forEach(
            (doc, i) => {
                doc.stored = { ...doc.stored, order: maxOrder + 1 + i };
            }
        );
        set(documentsAtom, [...current, ...docs]);
        set(activeDocumentIdAtom, docs[0]!.id);
    },
);

export const setActiveDocumentAtom = atom(null, (_get, set, id: string | null) => {
    set(activeDocumentIdAtom, id);
});

export const closeDocumentAtom = atom(null, (get, set, id: string) => {
    const current = get(documentsAtom);
    const index = current.findIndex((d) => d.id === id);
    if (index < 0) {
        return;
    }
    const closing = current[index]!;
    const next = current.filter((d) => d.id !== id);
    set(documentsAtom, next);
    if (get(activeDocumentIdAtom) === id) {
        set(activeDocumentIdAtom, next[Math.min(index, next.length - 1)]?.id ?? null);
    }
    disposeDocument(closing);
    void idbDeleteDocument(closing.stored).catch(() => undefined);
});

export const setActiveSequenceInDocAtom = atom(null, (get, set, sequenceId: string) => {
    const id = get(activeDocumentIdAtom);
    set(documentsAtom,
        get(documentsAtom).map(
            (doc) => doc.id === id ? { ...doc, activeSequenceId: sequenceId, stored: { ...doc.stored, activeSequenceId: sequenceId } } : doc,
        )
    );
    const doc = get(documentsAtom).find((d) => d.id === id);
    if (doc) {
        void idbPutDocument(doc.stored).catch(() => notice.error('Failed to persist the active sequence.'));
    }
});

/** Re-group the active document's frames (A/B/C) and persist the descriptor. */
export const regroupActiveDocumentAtom = atom(null, (get, set, mode: PlayerDocument['groupingMode']) => {
    const id = get(activeDocumentIdAtom);
    const doc = get(documentsAtom).find((d) => d.id === id);
    if (!doc) {
        return;
    }
    const regrouped = regroupDocument(doc, mode);
    set(documentsAtom, get(documentsAtom).map((d) => (d.id === id ? regrouped : d)));
    void idbPutDocument(regrouped.stored).catch(() => notice.error('Failed to persist the grouping mode.'));
});
