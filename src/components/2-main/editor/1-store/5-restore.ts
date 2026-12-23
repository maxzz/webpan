import { atom, getDefaultStore } from "jotai";
import { notice } from "@/ui/local-ui/7-toaster";

import { type StoredDocument } from "../0-model/0-types";
import { buildRuntimeDocument } from "../3-decode/3-build-document";
import { documentsAtom, activeDocumentIdAtom } from "./0-documents-atoms";
import { ensurePlaybackForDocument } from "./1-player-atoms";
import { idbLoadAll, idbPutBlobs, type StoredHandleEntry } from "./4-idb";
import { attachFileHandles, loadPersistedFsMeta, readFileFromHandle } from "./6-fs-access";

// Restore-on-mount: subscribe once from the Editor root (same spirit as
// atomLoader in src/utils/util-hooks/atomsX.ts). Subscribing mounts the atom;
// the module-level guard makes it idempotent under React StrictMode.

//---------------------------------------------------------------------------

async function refreshBlobsFromHandles(documents: readonly StoredDocument[], blobs: Map<string, Blob>, handles: ReadonlyMap<string, StoredHandleEntry>): Promise<void> {
    if (handles.size === 0) {
        return;
    }
    
    const names = new Map<string, string>();
    for (const stored of documents) {
        for (const ref of stored.blobs) {
            names.set(ref.key, ref.name);
        }
    }

    const refreshed: [string, Blob][] = [];
    for (const [key, entry] of handles) {
        const storedName = names.get(key) ?? 'file';
        const live = await readFileFromHandle(entry.handle, entry.directoryHandle);
        if (live) {
            const named = live.name === storedName
                ? live
                : new File([live], storedName, { type: live.type, lastModified: live.lastModified });
            const accessible = attachFileHandles(named, entry.handle, entry.directoryHandle);
            blobs.set(key, accessible);
            refreshed.push([key, accessible]);
            continue;
        }
        const stored = blobs.get(key);
        if (!stored) {
            continue;
        }
        const file = stored instanceof File && stored.name === storedName
            ? stored
            : new File([stored], storedName, { type: stored.type });
        blobs.set(key, attachFileHandles(file, entry.handle, entry.directoryHandle));
    }
    if (refreshed.length > 0) {
        await idbPutBlobs(refreshed).catch(() => undefined);
    }
}

//---------------------------------------------------------------------------

export const restoreDocumentsAtom = atom(0);
restoreDocumentsAtom.onMount = () => {
    void restoreOnce();
};

async function restoreOnce(): Promise<void> {
    if (restoreStarted) {
        return;
    }

    restoreStarted = true;
    try {
        await loadPersistedFsMeta();
        const { documents, blobs, handles } = await idbLoadAll();
        if (documents.length === 0) {
            return;
        }
    
        try {
            await refreshBlobsFromHandles(documents, blobs, handles);
        } catch {
            // Keep the IndexedDB blob copies if a persisted handle cannot be read.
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

let restoreStarted = false;

//---------------------------------------------------------------------------
