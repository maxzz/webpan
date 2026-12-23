// File System Access API pieces that TypeScript's DOM lib may not declare yet.
// browser-fs-access ships its own FileSystemHandle types, but they are module
// exports rather than globals, so app code still needs these.

interface FileSystemHandlePermissionDescriptor {
    mode?: 'read' | 'readwrite';
}

interface FileSystemHandle {
    readonly kind: 'file' | 'directory';
    readonly name: string;
    isSameEntry(other: FileSystemHandle): Promise<boolean>;
    queryPermission(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
    requestPermission(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
}

interface FileSystemCreateWritableOptions {
    keepExistingData?: boolean;
}

interface FileSystemWritableFileStream extends WritableStream {
    write(data: BufferSource | Blob | string | WriteParams): Promise<void>;
    seek(position: number): Promise<void>;
    truncate(size: number): Promise<void>;
}

interface WriteParams {
    type: 'write' | 'seek' | 'truncate';
    size?: number;
    position?: number;
    data?: BufferSource | Blob | string;
}

interface FileSystemFileHandle extends FileSystemHandle {
    readonly kind: 'file';
    getFile(): Promise<File>;
    createWritable(options?: FileSystemCreateWritableOptions): Promise<FileSystemWritableFileStream>;
}

interface FileSystemDirectoryHandle extends FileSystemHandle {
    readonly kind: 'directory';
    values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
    getDirectoryHandle(name: string, options?: { create?: boolean; }): Promise<FileSystemDirectoryHandle>;
    getFileHandle(name: string, options?: { create?: boolean; }): Promise<FileSystemFileHandle>;
}

interface DataTransferItem {
    getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
}

interface Window {
    showOpenFilePicker?: (options?: unknown) => Promise<FileSystemFileHandle[]>;
    showSaveFilePicker?: (options?: unknown) => Promise<FileSystemFileHandle>;
    showDirectoryPicker?: (options?: unknown) => Promise<FileSystemDirectoryHandle>;
}
