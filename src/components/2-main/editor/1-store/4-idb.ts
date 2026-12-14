import { type StoredDocument } from "../0-model/0-types";

// Tiny promise wrapper over IndexedDB. Two stores:
// - "documents": StoredDocument descriptors (keyPath "id")
// - "blobs":     { key, blob } original file Blobs (keyPath "key")
// Documents are restored on reload by re-decoding these Blobs.

const DB_NAME = 'webpan-editor';
const DB_VERSION = 1;
const META_STORE = 'documents';
const BLOBS_STORE = 'blobs';

interface StoredBlobEntry {
    key: string;
    blob: Blob;
}

let dbPromise: Promise<IDBDatabase> | null = null;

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

async function transact(storeNames: string[], mode: IDBTransactionMode, run: (db: IDBDatabase) => IDBRequest | IDBRequest[] | void): Promise<void> {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
        try {
            run(db);
        } catch (e) {
            reject(e instanceof Error ? e : new Error(String(e)));
        }
    });
}

export async function idbPutDocument(stored: StoredDocument): Promise<void> {
    const db = await openDb();
    await requestToPromise(db.transaction(META_STORE, 'readwrite').objectStore(META_STORE).put(structuredClone(stored)));
}

export async function idbPutBlobs(entries: Iterable<readonly [string, Blob]>): Promise<void> {
    const list = [...entries];
    if (list.length === 0) {
        return;
    }
    await transact([BLOBS_STORE], 'readwrite', (db) => {
        const store = db.transaction(BLOBS_STORE, 'readwrite').objectStore(BLOBS_STORE);
        return list.map(([key, blob]) => store.put({ key, blob } satisfies StoredBlobEntry));
    });
}

export async function idbSaveDocument(stored: StoredDocument, blobs: Iterable<readonly [string, Blob]>): Promise<void> {
    await idbPutBlobs(blobs);
    await idbPutDocument(stored);
}

export async function idbDeleteDocument(stored: StoredDocument): Promise<void> {
    await transact([META_STORE, BLOBS_STORE], 'readwrite', (db) => {
        const tx = db.transaction([META_STORE, BLOBS_STORE], 'readwrite');
        tx.objectStore(META_STORE).delete(stored.id);
        const blobs = tx.objectStore(BLOBS_STORE);
        for (const ref of stored.blobs) {
            blobs.delete(ref.key);
        }
    });
}

export async function idbLoadAll(): Promise<{ documents: StoredDocument[]; blobs: Map<string, Blob> }> {
    const db = await openDb();
    const documents = await requestToPromise(db.transaction(META_STORE, 'readonly').objectStore(META_STORE).getAll()) as StoredDocument[];
    const entries = await requestToPromise(db.transaction(BLOBS_STORE, 'readonly').objectStore(BLOBS_STORE).getAll()) as StoredBlobEntry[];
    const blobs = new Map<string, Blob>();
    for (const entry of entries) {
        blobs.set(entry.key, entry.blob);
    }
    documents.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    return { documents, blobs };
}
