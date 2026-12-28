// Core types for the WebPan animation player (editor/).
// StoredDocument/RawFrameSpec are the serializable form persisted in IndexedDB;
// PlayerDocument/Sequence/RuntimeFrame are the in-memory runtime form built from them.

export type GroupingMode = 'A' | 'B' | 'C';

export const GROUPING_MODES: readonly GroupingMode[] = ['A', 'B', 'C'];

export function isGroupingMode(value: unknown): value is GroupingMode {
    return value === 'A' || value === 'B' || value === 'C';
}

export type Size = {
    w: number;
    h: number;
};

export type Rect = {
    x: number;
    y: number;
    w: number;
    h: number;
};

/** One frame entry of a PixiJS/TexturePacker spritesheet JSON. */
export type PixiFrame = {
    name: string;
    frame: Rect;
    rotated: boolean;
    trimmed: boolean;
    spriteSourceSize: Rect;
    sourceSize: Size;
    durationMs?: number; // Aseprite-style "duration"; absent when the JSON has none
    file?: string;       // Image file of this frame; only in the manifest of exported separate frames
};

export type PixiSheet = {
    frames: PixiFrame[];
    title?: string; // Only in the manifest of exported separate frames
    metaImage?: string;
    metaSize?: Size;
};

export type DocumentKind = 'animated' | 'animated-fallback' | 'sprite-json' | 'sprite-grid' | 'sequence' | 'still';

/**
 * Serializable description of one frame, enough to rebuild it from stored Blobs.
 * - `frameIndex` set: frame of an animated GIF/WebP Blob (`blobKey`).
 * - `rect` set: sub-rect of a still/sprite-sheet Blob (`blobKey`), optionally rotated/trimmed.
 * - neither: whole still image identified by `blobKey`.
 */
export type RawFrameSpec = {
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
};

export type StoredBlobRef = {
    key: string;
    name: string;
    type: string;
};

export type GuideAxis = 'horizontal' | 'vertical';

/** Preview ruler guides in image pixels: `horizontal` holds y positions, `vertical` holds x positions. */
export type StoredGuides = {
    horizontal: number[];
    vertical: number[];
    locked: boolean; // Existing guides can't be moved or removed; new ones can still be added
    visible?: boolean;     // Absent = shown. Independent of whether the rulers are visible.
    showButtons?: boolean; // Absent = hidden. Lock/eye/close strip used while rulers are off.
};

/** Which neighbouring frames the preview shows as onion skins. */
export type OnionSkinMode = 'off' | 'backward' | 'forward' | 'both';

export function isOnionSkinMode(value: unknown): value is OnionSkinMode {
    return value === 'off' || value === 'backward' || value === 'forward' || value === 'both';
}

export type StoredDocument = {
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
    /** GIF NETSCAPE loop count: 0 = loop forever, N = N passes. Absent = 1 pass (GIF) / unset (other kinds). */
    loopCount?: number;
    guides?: StoredGuides;
    onionSkin?: OnionSkinMode; // Absent = off
};

// ---------------------------------------------------------------------------
// Runtime (non-serializable) forms

export type RuntimeFrame = {
    id: string;
    name: string;
    durationMs: number;
    width: number;
    height: number;
    canvas: HTMLCanvasElement | OffscreenCanvas | null;
    bitmap: ImageBitmap | null;
    fallbackUrl: string | null;
    /**
     * Raw stored GIF patch (pre-compositing sub-rect) when available.
     * `canvas`/`width`/`height` always describe the full composited logical
     * frame; the patch fields drive the Frames panel's raw-patch view.
     */
    patchCanvas?: HTMLCanvasElement | null;
    patchX?: number;
    patchY?: number;
};

export type Sequence = {
    id: string;
    name: string;
    frames: RuntimeFrame[];
};

export type PlayerDocument = {
    id: string;
    title: string;
    kind: DocumentKind;
    groupingMode: GroupingMode;
    stored: StoredDocument;
    sequences: Sequence[];
    activeSequenceId: string;
    fallbackUrl: string | null;
};

export type PlaybackState = {
    frameIndex: number;
    isPlaying: boolean;
    speed: number;
    loop: boolean;
    sequenceId: string;
    accMs: number;
    /** Total passes before stopping at the last frame: 0 = infinite, N = N passes. Undefined = infinite when loop is on. */
    loopCount?: number;
    /** Full passes completed since last manual navigation / play restart. */
    completedPasses?: number;
};

export function defaultPlayback(sequenceId: string, loopCount = 0): PlaybackState {
    return { frameIndex: 0, isPlaying: false, speed: 1, loop: loopCount !== 1, loopCount, completedPasses: 0, sequenceId, accMs: 0 };
}
