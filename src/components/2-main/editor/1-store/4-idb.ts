// Tiny promise wrapper over IndexedDB. Stores:
// - "documents": StoredDocument descriptors (keyPath "id")
// - "blobs":     { key, blob } original file Blobs (keyPath "key")
// - "handles":   FileSystemFileHandle (+ optional directory handle) per blob
// - "fs-meta":   remembered directory / save handles so access survives restart
// Documents are restored on reload by re-decoding Blobs, preferring a live
// handle read when the browser still grants permission.

import { type StoredDocument } from "../0-model/0-types";

//---------------------------------------------------------------------------

const DB_NAME = 'webpan-editor';
const DB_VERSION = 2;
const META_STORE = 'documents';
const BLOBS_STORE = 'blobs';
const HANDLES_STORE = 'handles';
const FS_META_STORE = 'fs-meta';

export type FsMetaKey = 'last-directory' | 'save-png' | 'save-zip';

export interface StoredHandleEntry {
    key: string;
    handle: FileSystemFileHandle;
    directoryHandle?: FileSystemDirectoryHandle;
}

interface StoredBlobEntry {
    key: string;
    blob: Blob;
}

interface FsMetaEntry {
    key: FsMetaKey;
    handle: FileSystemHandle;
}

let dbPromise: Promise<IDBDatabase> | null = null;

//---------------------------------------------------------------------------

function openDb(): Promise<IDBDatabase> {
    if (!dbPromise) {
        dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(META_STORE)) {
                    db.createObjectStore(META_STORE, { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains(BLOBS_STORE)) {
                    db.createObjectStore(BLOBS_STORE, { keyPath: 'key' });
                }
                if (!db.objectStoreNames.contains(HANDLES_STORE)) {
                    db.createObjectStore(HANDLES_STORE, { keyPath: 'key' });
                }
                if (!db.objectStoreNames.contains(FS_META_STORE)) {
                    db.createObjectStore(FS_META_STORE, { keyPath: 'key' });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed.'));
        });
        dbPromise.catch(() => { dbPromise = null; });
    }
    return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
    });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
    });
}

//---------------------------------------------------------------------------

export async function idbPutDocument(stored: StoredDocument): Promise<void> {
    const db = await openDb();
    await requestToPromise(db.transaction(META_STORE, 'readwrite').objectStore(META_STORE).put(structuredClone(stored)));
}

export async function idbPutBlobs(entries: Iterable<readonly [string, Blob]>): Promise<void> {
    const list = [...entries];
    if (list.length === 0) {
        return;
    }

    const db = await openDb();
    const tx = db.transaction(BLOBS_STORE, 'readwrite');
    const store = tx.objectStore(BLOBS_STORE);

    for (const [key, blob] of list) {
        store.put({ key, blob } satisfies StoredBlobEntry);
    }
    await transactionDone(tx);
}

export async function idbPutHandles(entries: Iterable<StoredHandleEntry>): Promise<void> {
    const list = [...entries];
    if (list.length === 0) {
        return;
    }

    const db = await openDb();
    const tx = db.transaction(HANDLES_STORE, 'readwrite');
    const store = tx.objectStore(HANDLES_STORE);

    for (const entry of list) {
        store.put(entry);
    }
    await transactionDone(tx);
}

export async function idbSaveDocument(stored: StoredDocument, blobs: Iterable<readonly [string, Blob]>, handles: Iterable<StoredHandleEntry> = []): Promise<void> {
    await idbPutBlobs(blobs);
    await idbPutHandles(handles);
    await idbPutDocument(stored);
}

export async function idbDeleteDocument(stored: StoredDocument): Promise<void> {
    const db = await openDb();
    const storeNames = [META_STORE, BLOBS_STORE, HANDLES_STORE].filter((name) => db.objectStoreNames.contains(name));
    const tx = db.transaction(storeNames, 'readwrite');
    tx.objectStore(META_STORE).delete(stored.id);
    const blobs = tx.objectStore(BLOBS_STORE);
    const handles = db.objectStoreNames.contains(HANDLES_STORE) ? tx.objectStore(HANDLES_STORE) : null;

    for (const ref of stored.blobs) {
        blobs.delete(ref.key);
        handles?.delete(ref.key);
    }
    await transactionDone(tx);
}

//---------------------------------------------------------------------------

export async function idbLoadAll(): Promise<{ documents: StoredDocument[]; blobs: Map<string, Blob>; handles: Map<string, StoredHandleEntry>; }> {
    const db = await openDb();
    const documents = await requestToPromise(db.transaction(META_STORE, 'readonly').objectStore(META_STORE).getAll()) as StoredDocument[];
    const entries = await requestToPromise(db.transaction(BLOBS_STORE, 'readonly').objectStore(BLOBS_STORE).getAll()) as StoredBlobEntry[];
    const handleEntries = db.objectStoreNames.contains(HANDLES_STORE)
        ? await requestToPromise(db.transaction(HANDLES_STORE, 'readonly').objectStore(HANDLES_STORE).getAll()) as StoredHandleEntry[]
        : [];

    const blobs = new Map<string, Blob>();
    for (const entry of entries) {
        blobs.set(entry.key, entry.blob);
    }

    const handles = new Map<string, StoredHandleEntry>();
    for (const entry of handleEntries) {
        handles.set(entry.key, entry);
    }

    documents.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    return { documents, blobs, handles };
}

export async function idbGetFsMeta(key: FsMetaKey): Promise<FileSystemHandle | null> {
    const db = await openDb();
    if (!db.objectStoreNames.contains(FS_META_STORE)) {
        return null;
    }

    const entry = await requestToPromise(db.transaction(FS_META_STORE, 'readonly').objectStore(FS_META_STORE).get(key)) as FsMetaEntry | undefined;
    return entry?.handle ?? null;
}

export async function idbPutFsMeta(key: FsMetaKey, handle: FileSystemHandle): Promise<void> {
    const db = await openDb();
    await requestToPromise(db.transaction(FS_META_STORE, 'readwrite').objectStore(FS_META_STORE).put({ key, handle } satisfies FsMetaEntry));
}

export async function idbDeleteFsMeta(key: FsMetaKey): Promise<void> {
    const db = await openDb();
    if (!db.objectStoreNames.contains(FS_META_STORE)) {
        return;
    }
    await requestToPromise(db.transaction(FS_META_STORE, 'readwrite').objectStore(FS_META_STORE).delete(key));
}
