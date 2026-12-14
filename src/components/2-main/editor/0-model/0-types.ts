// Core types for the WebPan animation player (editor/).
// StoredDocument/RawFrameSpec are the serializable form persisted in IndexedDB;
// PlayerDocument/Sequence/RuntimeFrame are the in-memory runtime form built from them.

export type GroupingMode = 'A' | 'B' | 'C';

export const GROUPING_MODES: readonly GroupingMode[] = ['A', 'B', 'C'];

export function isGroupingMode(value: unknown): value is GroupingMode {
    return value === 'A' || value === 'B' || value === 'C';
}

export interface Size {
    w: number;
    h: number;
}

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** One frame entry of a PixiJS/TexturePacker spritesheet JSON. */
export interface PixiFrame {
    name: string;
    frame: Rect;
    rotated: boolean;
    trimmed: boolean;
    spriteSourceSize: Rect;
    sourceSize: Size;
}

export interface PixiSheet {
    frames: PixiFrame[];
    metaImage?: string;
    metaSize?: Size;
}

export type DocumentKind = 'animated' | 'animated-fallback' | 'sprite-json' | 'sprite-grid' | 'sequence' | 'still';

/**
 * Serializable description of one frame, enough to rebuild it from stored Blobs.
 * - `frameIndex` set: frame of an animated GIF/WebP Blob (`blobKey`).
 * - `rect` set: sub-rect of a still/sprite-sheet Blob (`blobKey`), optionally rotated/trimmed.
 * - neither: whole still image identified by `blobKey`.
 */
export interface RawFrameSpec {
    id: string;
    name: string;
    durationMs: number;
    width: number;
    height: number;
    blobKey: string;
    frameIndex?: number;
    rect?: Rect;
    rotated?: boolean;
    trimmed?: boolean;
    spriteSourceSize?: Rect;
    sourceSize?: Size;
}

export interface StoredBlobRef {
    key: string;
    name: string;
    type: string;
}

export interface StoredDocument {
    id: string;
    title: string;
    kind: DocumentKind;
    groupingMode: GroupingMode;
    activeSequenceId: string;
    order: number;
    createdAt: number;
    blobs: StoredBlobRef[];
    rawFrames: RawFrameSpec[];
    fallback: boolean;
    gridCols?: number;
    gridRows?: number;
}

// ---------------------------------------------------------------------------
// Runtime (non-serializable) forms

export interface RuntimeFrame {
    id: string;
    name: string;
    durationMs: number;
    width: number;
    height: number;
    canvas: HTMLCanvasElement | OffscreenCanvas | null;
    bitmap: ImageBitmap | null;
    fallbackUrl: string | null;
}

export interface Sequence {
    id: string;
    name: string;
    frames: RuntimeFrame[];
}

export interface PlayerDocument {
    id: string;
    title: string;
    kind: DocumentKind;
    groupingMode: GroupingMode;
    stored: StoredDocument;
    sequences: Sequence[];
    activeSequenceId: string;
    fallbackUrl: string | null;
}

export interface PlaybackState {
    frameIndex: number;
    isPlaying: boolean;
    speed: number;
    loop: boolean;
    sequenceId: string;
    accMs: number;
}

export function defaultPlayback(sequenceId: string): PlaybackState {
    return { frameIndex: 0, isPlaying: false, speed: 1, loop: true, sequenceId, accMs: 0 };
}
