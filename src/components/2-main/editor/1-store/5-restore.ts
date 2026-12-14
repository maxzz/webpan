import { atom, getDefaultStore } from "jotai";
import { notice } from "@/ui/local-ui/7-toaster";
import { buildRuntimeDocument } from "../3-decode/3-build-document";
import { documentsAtom, activeDocumentIdAtom } from "./0-documents-atoms";
import { ensurePlaybackForDocument } from "./1-player-atoms";
import { idbLoadAll } from "./4-idb";

// Restore-on-mount: subscribe once from the Editor root (same spirit as
// atomLoader in src/utils/util-hooks/atomsX.ts). Subscribing mounts the atom;
// the module-level guard makes it idempotent under React StrictMode.

let restoreStarted = false;

async function restoreOnce(): Promise<void> {
    if (restoreStarted) {
        return;
    }
    restoreStarted = true;
    try {
        const { documents, blobs } = await idbLoadAll();
        if (documents.length === 0) {
            return;
        }
        const store = getDefaultStore();
        if (store.get(documentsAtom).length > 0) {
            return;
        }
        const built = [];
        for (const stored of documents) {
            try {
                const runtime = await buildRuntimeDocument(stored, blobs);
                ensurePlaybackForDocument(runtime);
                built.push(runtime);
            } catch (e) {
                notice.error(`Failed to restore "${stored.title}": ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        if (built.length > 0) {
            store.set(documentsAtom, built);
            store.set(activeDocumentIdAtom, built[0]!.id);
        }
    } catch {
        // IndexedDB unavailable (private mode etc.): start empty, in-memory only.
    }
}

export const restoreDocumentsAtom = atom(0);
restoreDocumentsAtom.onMount = () => {
    void restoreOnce();
};
