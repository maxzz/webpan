// File System Access helpers built on browser-fs-access.
// Dialogs and drag-and-drop keep real file names and FileSystemHandles so the
// same names can be reused when saving, and so granted access can be restored
// from IndexedDB after a restart.

import { directoryOpen, directoryOpenLegacy, fileOpen, fileOpenLegacy, fileSave, supported, type FileWithDirectoryAndFileHandle, type FileWithHandle } from "browser-fs-access";
import { idbDeleteFsMeta, idbGetFsMeta, idbPutFsMeta, type FsMetaKey } from "./4-idb";

export const FS_OPEN_EXTENSIONS = ['.gif', '.webp', '.png', '.jpg', '.jpeg', '.avif', '.bmp', '.json'] as const;
export const FS_OPEN_MIME_TYPES = ['image/gif', 'image/webp', 'image/png', 'image/jpeg', 'image/avif', 'image/bmp', 'application/json'] as const;

const PICKER_ID_FILES = 'webpan-files';
const PICKER_ID_FOLDER = 'webpan-folder';
const PICKER_ID_SAVE_PNG = 'webpan-save-png';
const PICKER_ID_SAVE_ZIP = 'webpan-save-zip';

//---------------------------------------------------------------------------

export type AccessibleFile = FileWithDirectoryAndFileHandle;

export interface CollectedDrop {
    files: AccessibleFile[];
    directories: FileSystemDirectoryHandle[];
}

interface FileSystemEntryLike {
    readonly isFile: boolean;
    readonly isDirectory: boolean;
    readonly name: string;
    readonly fullPath: string;
}

interface FileSystemFileEntryLike extends FileSystemEntryLike {
    file(success: (file: File) => void, error?: (err: DOMException) => void): void;
}

interface FileSystemDirectoryEntryLike extends FileSystemEntryLike {
    createReader(): { readEntries(success: (entries: FileSystemEntryLike[]) => void, error?: (err: DOMException) => void): void; };
}

//---------------------------------------------------------------------------

let lastDirectoryHandle: FileSystemDirectoryHandle | null = null;
let lastPngSaveHandle: FileSystemFileHandle | null = null;
let lastZipSaveHandle: FileSystemFileHandle | null = null;
let fsMetaLoaded = false;
// Cursor/Electron can show the File System Access picker, then deny getFile().
// Prefer the legacy <input type="file"> path there so Open files still works.
let preferLegacyOpen = !supported || isEmbeddedElectron();

export function isAbortError(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
}

export function fileSystemAccessSupported(): boolean {
    return supported && !preferLegacyOpen;
}

function isEmbeddedElectron(): boolean {
    return typeof navigator !== 'undefined' && /\bElectron\b/i.test(navigator.userAgent);
}

function isHandleReadDenied(error: unknown): boolean {
    if (!(error instanceof DOMException)) {
        return false;
    }
    if (error.name !== 'NotAllowedError' && error.name !== 'SecurityError') {
        return false;
    }
    return /getFile|FileSystemFileHandle|not allowed by the user agent/i.test(error.message);
}

function isStartInError(error: unknown): boolean {
    return error instanceof Error && /startIn/i.test(error.message);
}

export function getFileHandle(file: File): FileSystemFileHandle | undefined {
    return (file as FileWithHandle).handle;
}

export function getDirectoryHandle(file: File): FileSystemDirectoryHandle | undefined {
    return (file as FileWithDirectoryAndFileHandle).directoryHandle;
}

export function attachFileHandles(file: File, handle?: FileSystemFileHandle, directoryHandle?: FileSystemDirectoryHandle): AccessibleFile {
    const accessible = file as AccessibleFile;
    if (handle) {
        accessible.handle = handle;
    }
    if (directoryHandle) {
        accessible.directoryHandle = directoryHandle;
    }
    return accessible;
}

export async function loadPersistedFsMeta(): Promise<void> {
    if (fsMetaLoaded) {
        return;
    }
    fsMetaLoaded = true;
    try {
        const [directory, png, zip] = await Promise.all([
            idbGetFsMeta('last-directory'),
            idbGetFsMeta('save-png'),
            idbGetFsMeta('save-zip'),
        ]);
        if (directory?.kind === 'directory') {
            if (await isBucketFileSystemHandle(directory)) {
                lastDirectoryHandle = null;
                await idbDeleteFsMeta('last-directory').catch(() => undefined);
            } else {
                lastDirectoryHandle = directory as FileSystemDirectoryHandle;
            }
        }
        if (png?.kind === 'file') {
            lastPngSaveHandle = png as FileSystemFileHandle;
        }
        if (zip?.kind === 'file') {
            lastZipSaveHandle = zip as FileSystemFileHandle;
        }
    } catch {
        // IndexedDB unavailable: pickers still work, they just start without a remembered handle.
    }
}

//---------------------------------------------------------------------------

export async function rememberDirectoryHandle(handle: FileSystemDirectoryHandle | null | undefined): Promise<void> {
    if (!handle || await isBucketFileSystemHandle(handle)) {
        return;
    }
    lastDirectoryHandle = handle;
    await idbPutFsMeta('last-directory', handle).catch(() => undefined);
}

async function isBucketFileSystemHandle(handle: FileSystemHandle): Promise<boolean> {
    if (typeof navigator === 'undefined' || typeof navigator.storage?.getDirectory !== 'function') {
        return false;
    }
    try {
        const root = await navigator.storage.getDirectory();
        if (await handle.isSameEntry(root)) {
            return true;
        }
        const resolve = (root as FileSystemDirectoryHandle & {
            resolve?: (possibleDescendant: FileSystemHandle) => Promise<string[] | null>;
        }).resolve;
        if (typeof resolve === 'function') {
            return (await resolve.call(root, handle)) !== null;
        }
    } catch {
        return false;
    }
    return false;
}

async function rememberSaveHandle(key: FsMetaKey, handle: FileSystemFileHandle | null): Promise<void> {
    if (!handle) {
        return;
    }
    if (key === 'save-png') {
        lastPngSaveHandle = handle;
    } else if (key === 'save-zip') {
        lastZipSaveHandle = handle;
    }
    await idbPutFsMeta(key, handle).catch(() => undefined);
}

//---------------------------------------------------------------------------

export async function queryHandlePermission(handle: FileSystemHandle, mode: 'read' | 'readwrite' = 'read'): Promise<PermissionState | 'unknown'> {
    if (typeof handle.queryPermission !== 'function') {
        return 'unknown';
    }
    try {
        return await handle.queryPermission({ mode });
    } catch {
        return 'unknown';
    }
}

/** Re-request access after a restart. Must run from a user gesture when permission is "prompt". */
export async function ensureHandlePermission(handle: FileSystemHandle, mode: 'read' | 'readwrite' = 'read'): Promise<boolean> {
    const current = await queryHandlePermission(handle, mode);
    if (current === 'granted' || current === 'unknown') {
        return true;
    }
    if (typeof handle.requestPermission !== 'function') {
        return false;
    }
    try {
        return (await handle.requestPermission({ mode })) === 'granted';
    } catch {
        return false;
    }
}

//---------------------------------------------------------------------------

export async function readFileFromHandle(handle: FileSystemFileHandle, directoryHandle?: FileSystemDirectoryHandle): Promise<AccessibleFile | null> {
    if ((await queryHandlePermission(handle, 'read')) === 'prompt') {
        return null;
    }
    if (!(await ensureHandlePermission(handle, 'read'))) {
        return null;
    }
    try {
        const file = await handle.getFile();
        return attachFileHandles(file, handle, directoryHandle);
    } catch {
        return null;
    }
}

function pickerStartIn(): FileSystemHandle | undefined {
    return lastDirectoryHandle ?? undefined;
}

async function withOptionalStartIn<T>(startIn: FileSystemHandle | undefined, run: (startIn?: FileSystemHandle) => Promise<T>): Promise<T> {
    try {
        return await run(startIn);
    } catch (error) {
        // Only retry when startIn itself prevented the picker from opening.
        // Retrying after a completed pick reopens the dialog, which is the
        // "Open files" double-prompt the user sees when getFile() is denied.
        if (!startIn || isAbortError(error) || !isStartInError(error)) {
            throw error;
        }
        return await run(undefined);
    }
}

function fileOpenOptions(startIn?: FileSystemHandle) {
    return {
        description: 'Animations, images, and Pixi JSON',
        mimeTypes: [...FS_OPEN_MIME_TYPES],
        extensions: [...FS_OPEN_EXTENSIONS],
        multiple: true as const,
        id: PICKER_ID_FILES,
        startIn,
    };
}

async function openFilesOnce(startIn?: FileSystemHandle): Promise<AccessibleFile[]> {
    const options = fileOpenOptions(startIn);
    if (preferLegacyOpen) {
        return asFileList(await fileOpenLegacy(options));
    }
    try {
        return asFileList(await fileOpen(options));
    } catch (error) {
        if (isAbortError(error) || !isHandleReadDenied(error)) {
            throw error;
        }
        preferLegacyOpen = true;
        return asFileList(await fileOpenLegacy(options));
    }
}

async function openFolderOnce(startIn?: FileSystemHandle): Promise<FileWithHandle[] | FileSystemDirectoryHandle[]> {
    const options = {
        recursive: true as const,
        mode: 'read' as const,
        id: PICKER_ID_FOLDER,
        startIn,
        skipDirectory: skipHiddenDirectory,
    };
    if (preferLegacyOpen) {
        return await directoryOpenLegacy(options);
    }
    try {
        return await directoryOpen(options);
    } catch (error) {
        if (isAbortError(error) || !isHandleReadDenied(error)) {
            throw error;
        }
        preferLegacyOpen = true;
        return await directoryOpenLegacy(options);
    }
}

function skipHiddenDirectory(entry: { name: string; }): boolean {
    return entry.name.startsWith('.');
}

function asFileList(result: FileWithHandle | FileWithHandle[]): AccessibleFile[] {
    return (Array.isArray(result) ? result : [result]).filter((file): file is AccessibleFile => file instanceof File);
}

function isDirectoryHandle(value: unknown): value is FileSystemDirectoryHandle {
    return !!value && typeof value === 'object' && (value as FileSystemHandle).kind === 'directory';
}

//---------------------------------------------------------------------------

/** Open one or more files through browser-fs-access (native picker, with a legacy fallback). */
export async function openFilesWithPicker(): Promise<AccessibleFile[]> {
    void loadPersistedFsMeta();

    const files = await withOptionalStartIn(pickerStartIn(), (startIn) => openFilesOnce(startIn));

    const directory = files.map(getDirectoryHandle).find(Boolean);
    await rememberDirectoryHandle(directory);
    return files;
}

/** Open a folder through browser-fs-access and return every nested file, with handles attached. */
export async function openFolderWithPicker(): Promise<AccessibleFile[]> {
    void loadPersistedFsMeta();
    const opened = await withOptionalStartIn(pickerStartIn(), (startIn) => openFolderOnce(startIn));

    if (opened.length === 1 && isDirectoryHandle(opened[0])) {
        await rememberDirectoryHandle(opened[0]);
        return [];
    }

    const files = asFileList(opened as FileWithHandle[]);
    const directory = files.map(getDirectoryHandle).find(Boolean);
    await rememberDirectoryHandle(directory);
    return files;
}

//---------------------------------------------------------------------------

/**
 * Collect dropped files during the drop event.
 * getAsFileSystemHandle() / getAsFile() / webkitGetAsEntry() must run before any await.
 */
export async function collectDroppedFiles(dataTransfer: DataTransfer): Promise<CollectedDrop> {
    const directories: FileSystemDirectoryHandle[] = [];
    const files: AccessibleFile[] = [];

    const items = dataTransfer.items ? [...dataTransfer.items] : [];
    const pending: {
        handlePromise: Promise<FileSystemHandle | null> | null;
        entry: FileSystemEntryLike | null;
        fallbackFile: File | null;
    }[] = [];

    if (items.length > 0) {
        for (const item of items) {
            if (item.kind !== 'file') {
                continue;
            }
            const handlePromise = typeof item.getAsFileSystemHandle === 'function'
                ? item.getAsFileSystemHandle()
                : null;
            const entry = item.webkitGetAsEntry?.() ?? null;
            const fallbackFile = item.getAsFile();
            pending.push({ handlePromise, entry, fallbackFile });
        }
    } else if (dataTransfer.files?.length) {
        return { files: Array.from(dataTransfer.files), directories };
    }

    for (const item of pending) {
        const handle = item.handlePromise ? await item.handlePromise.catch(() => null) : null;
        if (handle?.kind === 'file') {
            try {
                files.push(await fileFromHandle(handle as FileSystemFileHandle));
            } catch {
                if (item.fallbackFile) {
                    files.push(item.fallbackFile);
                }
            }
            continue;
        }
        if (handle?.kind === 'directory') {
            directories.push(handle as FileSystemDirectoryHandle);
            try {
                await collectFilesFromDirectoryHandle(handle as FileSystemDirectoryHandle, files, handle.name);
            } catch {
                if (item.fallbackFile) {
                    files.push(item.fallbackFile);
                }
            }
            continue;
        }
        if (item.entry) {
            await collectFilesFromEntry(item.entry, files);
            continue;
        }
        if (item.fallbackFile) {
            files.push(item.fallbackFile);
        }
    }

    if (directories[0]) {
        await rememberDirectoryHandle(directories[0]);
    }
    return { files, directories };
}

//---------------------------------------------------------------------------

async function fileFromHandle(handle: FileSystemFileHandle, directoryHandle?: FileSystemDirectoryHandle, relativePath?: string): Promise<AccessibleFile> {
    const file = attachFileHandles(await handle.getFile(), handle, directoryHandle);
    if (relativePath) {
        defineRelativePath(file, relativePath);
    }
    return file;
}

async function collectFilesFromDirectoryHandle(directory: FileSystemDirectoryHandle, files: AccessibleFile[], path: string): Promise<void> {
    for await (const entry of directory.values()) {
        if (entry.kind === 'file') {
            files.push(await fileFromHandle(entry, directory, `${path}/${entry.name}`));
        }
        else if (entry.kind === 'directory' && !skipHiddenDirectory(entry)) {
            await collectFilesFromDirectoryHandle(entry, files, `${path}/${entry.name}`);
        }
    }
}

async function collectFilesFromEntry(entry: FileSystemEntryLike, files: AccessibleFile[]): Promise<void> {
    if (entry.isFile) {
        const file = await readFileEntry(entry as FileSystemFileEntryLike);
        if (file) {
            defineRelativePath(file, entry.fullPath.replace(/^\//, ''));
            files.push(file);
        }
        return;
    }
    if (!entry.isDirectory || skipHiddenDirectory(entry)) {
        return;
    }
    const children = await readDirectoryEntries(entry as FileSystemDirectoryEntryLike);
    for (const child of children) {
        await collectFilesFromEntry(child, files);
    }
}

//---------------------------------------------------------------------------

function readFileEntry(entry: FileSystemFileEntryLike): Promise<File | null> {
    return new Promise(
        (resolve, reject) => {
            entry.file((file) => resolve(file), (err) => reject(err));
        }
    );
}

function readDirectoryEntries(entry: FileSystemDirectoryEntryLike): Promise<FileSystemEntryLike[]> {
    const reader = entry.createReader();
    const all: FileSystemEntryLike[] = [];
    return new Promise(
        (resolve, reject) => {
            const readBatch = () => {
                reader.readEntries((batch) => {
                    if (batch.length === 0) {
                        resolve(all);
                        return;
                    }
                    all.push(...batch);
                    readBatch();
                }, reject);
            };
            readBatch();
        }
    );
}

function defineRelativePath(file: File, relativePath: string): void {
    try {
        Object.defineProperty(file, 'webkitRelativePath', {
            configurable: true,
            enumerable: true,
            get: () => relativePath,
        });
    } catch {
        // Some File objects freeze webkitRelativePath; the basename is still available.
    }
}

//---------------------------------------------------------------------------

export interface SaveBlobOptions {
    blob: Blob | Promise<Blob>;
    fileName: string;
    description: string;
    mimeType: string;
    extensions: string[];
    kind: 'png' | 'zip';
}

/** Save a blob with the File System Access picker, suggesting the given file name. */
export async function saveBlobWithPicker(options: SaveBlobOptions): Promise<boolean> {
    void loadPersistedFsMeta();
    const remembered = (options.kind === 'png' ? lastPngSaveHandle : lastZipSaveHandle) ?? lastDirectoryHandle ?? undefined;
    const handle = await withOptionalStartIn(
        remembered,
        (startIn) => fileSave(options.blob, {
            fileName: options.fileName,
            description: options.description,
            mimeTypes: [options.mimeType],
            extensions: options.extensions,
            id: options.kind === 'png' ? PICKER_ID_SAVE_PNG : PICKER_ID_SAVE_ZIP,
            startIn,
        })
    );
    if (handle) {
        await rememberSaveHandle(options.kind === 'png' ? 'save-png' : 'save-zip', handle);
    }
    return true;
}
