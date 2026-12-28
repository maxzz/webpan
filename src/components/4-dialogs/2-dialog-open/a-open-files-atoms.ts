import { atom, type Getter, type Setter } from "jotai";
import { notice } from "@/ui/local-ui/7-toaster";

import { appSettings } from "@/store/1-ui-settings";

import { MainPage, navigateToPageAtom } from "@/components/5-welcome/a-ui-app-page";
import { type DocumentKind, type GroupingMode, type PixiSheet, type RawFrameSpec, type StoredDocument } from "@/components/2-main/editor/0-model/0-types";
import { classifyFiles, isAnimatedWebp, matchAtlasImage, matchSeparateFrames, type FileItem } from "@/components/2-main/editor/0-model/4-classify";
import { naturalSortNames } from "@/components/2-main/editor/0-model/2-grouping";
import { parsePixiSheet } from "@/components/2-main/editor/0-model/1-pixi-json";
import { detectGridCandidates, gridRects, type GridSuggestion, type RgbaRaster } from "@/components/2-main/editor/0-model/3-grid-detect";
import { preferRememberedLayout, recalledGridLayout, rememberGridLayout, type GridLayout } from "@/components/2-main/editor/0-model/7-grid-layout-memory";
import { probeAnimatedImage } from "@/components/2-main/editor/3-decode/0-image-decoder";
import { isGifRef, probeGifBlob } from "@/components/2-main/editor/3-decode/4-gif-decode";
import { blobToCanvas, imageSizeOfBlob } from "@/components/2-main/editor/3-decode/1-sprite-slice";
import { buildRuntimeDocument } from "@/components/2-main/editor/3-decode/3-build-document";
import { addDocumentsAtom, documentsAtom, activeDocumentIdAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { ensurePlaybackForDocument } from "@/components/2-main/editor/1-store/1-player-atoms";
import { idbSaveDocument, type StoredHandleEntry } from "@/components/2-main/editor/1-store/4-idb";
import { type AddDocumentsDestination } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { collectDroppedFiles, getDirectoryHandle, getFileHandle, isAbortError, openFilesWithPicker, openFolderWithPicker } from "@/components/2-main/editor/1-store/6-fs-access";

// ---------------------------------------------------------------------------
// Open pipeline: files -> classify/pair -> (pendingOpen dialog) -> documents.
// Both drag-and-drop and the file picker funnel into doSetFilesFromOpenAtom.

export type OpenDestination = AddDocumentsDestination;
export type StillsInterpretation = 'sequence' | 'tabs';

export type ParsedJson = {
    item: FileItem;
    sheet: PixiSheet;
};

export type PreparedOpen = {
    animated: FileItem[];
    stills: FileItem[];
    parsedJsons: ParsedJson[];
    invalidJsonNames: string[];
    others: FileItem[];
    sizes: Map<File, { w: number; h: number; }>;
    sameSizeGroup: FileItem[];
};

//---------------------------------------------------------------------------

export type PendingOpen = {
    files: File[];
    prep: PreparedOpen;
    destination: OpenDestination;
    stillsInterpretation: StillsInterpretation;
    groupingMode: GroupingMode;
    useGrid: boolean;
    gridCols: number;
    gridRows: number;
    gridSuggestion: GridSuggestion | null;
    /** All plausible layouts for the single still, best first. Remembered layout for this size is first when present. */
    gridCandidates: GridSuggestion[];
    /** Layout last confirmed for this sheet size, if any. */
    rememberedLayout: GridLayout | null;
    needsDestination: boolean;
    needsStillsChoice: boolean;
    needsGridConfirm: boolean;
    needsGrouping: boolean;
    summary: string[];
};

export const pendingOpenAtom = atom<PendingOpen | null>(null);

export const updatePendingOpenAtom = atom(null, (get, set, patch: Partial<PendingOpen>) => {
    const pending = get(pendingOpenAtom);
    if (pending) {
        set(pendingOpenAtom, { ...pending, ...patch });
    }
});

//---------------------------------------------------------------------------

export const cancelOpenAtom = atom(null, (_get, set) => {
    set(pendingOpenAtom, null);
});

function newId(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `doc-${Date.now()}-${Math.random()}`;
}

async function rasterOf(file: File): Promise<RgbaRaster | null> {
    try {
        const bitmap = await createImageBitmap(file);
        const canvas = blobToCanvas(bitmap);
        bitmap.close();
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
            return null;
        }
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        return { width: canvas.width, height: canvas.height, data: image.data };
    } catch {
        return null;
    }
}

async function prepareOpen(files: readonly File[]): Promise<PreparedOpen> {
    const classified = classifyFiles(files);
    const animated = [...classified.animated];

    const stills: FileItem[] = [];
    for (const item of classified.stills) {
        if (item.ext === 'webp' && await isAnimatedWebp(item.file)) {
            animated.push(item);
        } else {
            stills.push(item);
        }
    }

    const parsedJsons: ParsedJson[] = [];
    const invalidJsonNames: string[] = [];
    for (const item of classified.jsons) {
        try {
            const text = await item.file.text();
            parsedJsons.push({ item, sheet: parsePixiSheet(JSON.parse(text) as unknown) });
        } catch {
            invalidJsonNames.push(item.name);
        }
    }

    const sizes = new Map<File, { w: number; h: number; }>();
    await Promise.all(stills.map(async (item) => {
        try {
            sizes.set(item.file, await imageSizeOfBlob(item.file));
        } catch {
            sizes.set(item.file, { w: 0, h: 0 });
        }
    }));

    const bySize = new Map<string, FileItem[]>();
    for (const item of stills) {
        const size = sizes.get(item.file);
        if (!size || size.w <= 0) {
            continue;
        }
        const key = `${size.w}x${size.h}`;
        bySize.set(key, [...(bySize.get(key) ?? []), item]);
    }

    let sameSizeGroup: FileItem[] = [];
    for (const group of bySize.values()) {
        if (group.length > sameSizeGroup.length) {
            sameSizeGroup = group;
        }
    }
    if (sameSizeGroup.length < 2) {
        sameSizeGroup = [];
    }

    return { animated, stills, parsedJsons, invalidJsonNames, others: classified.others, sizes, sameSizeGroup };
}

//---------------------------------------------------------------------------

export async function buildPendingOpen(files: readonly File[], hasOpenDocs: boolean): Promise<PendingOpen | null> {
    if (files.length === 0) {
        return null;
    }
    const prep = await prepareOpen(files);
    const defaults = appSettings.playerDefaults;

    const jsonConsumesStills = prep.parsedJsons.some(({ sheet }) => matchAtlasImage(sheet, prep.stills) !== null || matchSeparateFrames(sheet, prep.stills) !== null);
    const needsStillsChoice = prep.sameSizeGroup.length >= 2 && !jsonConsumesStills;
    const needsGrouping = prep.parsedJsons.length > 0;
    const needsGridConfirm = prep.stills.length === 1 && prep.animated.length === 0 && prep.parsedJsons.length === 0 && prep.sameSizeGroup.length === 0;

    let gridCandidates: GridSuggestion[] = [];
    let rememberedLayout: GridLayout | null = null;
    if (needsGridConfirm && prep.stills[0]) {
        const still = prep.stills[0];
        const size = prep.sizes.get(still.file);
        if (size && size.w > 0 && size.h > 0) {
            rememberedLayout = recalledGridLayout(size.w, size.h);
        }
        const raster = await rasterOf(still.file);
        if (raster) {
            gridCandidates = detectGridCandidates(raster);
        }
        gridCandidates = preferRememberedLayout(gridCandidates, rememberedLayout, (layout) => ({ ...layout, score: 1 }));
    }
    const gridSuggestion = gridCandidates[0] ?? null;

    const summary: string[] = [];
    if (prep.animated.length > 0) {
        summary.push(`${prep.animated.length} animated file(s): ${prep.animated.map((f) => f.name).join(', ')}`);
    }

    for (const { item, sheet } of prep.parsedJsons) {
        const atlas = matchAtlasImage(sheet, prep.stills);
        const separate = atlas ? null : matchSeparateFrames(sheet, prep.stills);
        summary.push(atlas
            ? `Sprite sheet "${atlas.name}" with Pixi JSON "${item.name}" (${sheet.frames.length} frames)`
            : separate
                ? `Pixi JSON "${item.name}" describes ${sheet.frames.length} separate image file(s)`
                : `Pixi JSON "${item.name}" (${sheet.frames.length} frames, unpaired)`);
    }

    if (needsStillsChoice) {
        const size = prep.sizes.get(prep.sameSizeGroup[0]!.file);
        summary.push(`${prep.sameSizeGroup.length} same-size image(s)${size ? ` (${size.w}×${size.h})` : ''} detected`);
    }

    if (needsGridConfirm) {
        const size = prep.stills[0] ? prep.sizes.get(prep.stills[0].file) : undefined;
        const sizeLabel = size && size.w > 0 ? ` ${size.w}×${size.h}` : '';
        const alternatives = gridCandidates.slice(1, 4).map((g) => `${g.cols}×${g.rows}`);
        if (rememberedLayout) {
            summary.push(`Single image${sizeLabel} — last used grid ${rememberedLayout.cols}×${rememberedLayout.rows}${alternatives.length ? ` (also ${alternatives.join(', ')})` : ''}`);
        } else {
            summary.push(gridSuggestion
                ? `Single image${sizeLabel} — auto-detected grid ${gridSuggestion.cols}×${gridSuggestion.rows}${alternatives.length ? ` (also ${alternatives.join(', ')})` : ''}`
                : `Single image${sizeLabel} — no grid auto-detected`);
        }
    }

    if (prep.stills.length > (needsStillsChoice ? prep.sameSizeGroup.length : 0) && !needsGridConfirm && !jsonConsumesStills) {
        summary.push(`${prep.stills.length} still image(s)`);
    }

    if (prep.others.length > 0) {
        summary.push(`Unsupported (ignored): ${prep.others.map((f) => f.name).join(', ')}`);
    }

    if (prep.invalidJsonNames.length > 0) {
        summary.push(`Invalid JSON (ignored): ${prep.invalidJsonNames.join(', ')}`);
    }

    return {
        files: [...files],
        prep,
        destination: 'newTab',
        stillsInterpretation: 'sequence',
        groupingMode: defaults.groupingMode,
        useGrid: gridSuggestion !== null,
        gridCols: gridSuggestion?.cols ?? 2,
        gridRows: gridSuggestion?.rows ?? 2,
        gridSuggestion,
        gridCandidates,
        rememberedLayout,
        needsDestination: hasOpenDocs,
        needsStillsChoice,
        needsGridConfirm,
        needsGrouping,
        summary,
    };
}

function pendingNeedsDialog(pending: PendingOpen): boolean {
    return pending.needsDestination || pending.needsStillsChoice || pending.needsGridConfirm || pending.needsGrouping;
}

// ---------------------------------------------------------------------------
// Materialize a confirmed (or direct) open into stored+runtime documents.

type DocDraft = {
    stored: StoredDocument;
    blobs: Map<string, Blob>;
    handles: StoredHandleEntry[];
    blobCounter: number;
};

function newDraft(title: string, kind: DocumentKind, groupingMode: GroupingMode): DocDraft {
    const id = newId();
    return {
        stored: {
            id, title, kind, groupingMode,
            activeSequenceId: 'seq-0',
            order: 0, createdAt: Date.now(),
            blobs: [], rawFrames: [], fallback: false,
        },
        blobs: new Map(),
        handles: [],
        blobCounter: 0,
    };
}

function registerBlob(draft: DocDraft, file: File): string {
    const key = `${draft.stored.id}-b${draft.blobCounter++}`;
    draft.blobs.set(key, file);
    draft.stored.blobs.push({ key, name: file.name, type: file.type || 'application/octet-stream' });

    const handle = getFileHandle(file);
    if (handle) {
        draft.handles.push({ key, handle, directoryHandle: getDirectoryHandle(file) });
    }
    return key;
}

async function buildDocuments(pending: PendingOpen): Promise<DocDraft[]> {
    const { prep } = pending;
    const defaultDuration = appSettings.playerDefaults.defaultFrameDurationMs;
    const drafts: DocDraft[] = [];
    const stillsPool = [...prep.stills];
    const unmatchedJsonNames: string[] = [];

    const removeStill = (item: FileItem) => {
        const at = stillsPool.indexOf(item);
        if (at >= 0) {
            stillsPool.splice(at, 1);
        }
    };

    // 1) Pixi JSON documents: atlas sheet, or frames as separate image files.
    for (const { item, sheet } of prep.parsedJsons) {
        const atlas = matchAtlasImage(sheet, stillsPool);
        if (atlas) {
            const draft = newDraft(atlas.name, 'sprite-json', pending.groupingMode);
            const key = registerBlob(draft, atlas.file);
            draft.stored.rawFrames = sheet.frames.map(
                (frame, i) => ({
                    id: `${draft.stored.id}-f${i}`,
                    name: frame.name,
                    durationMs: frame.durationMs ?? defaultDuration,
                    width: frame.sourceSize.w,
                    height: frame.sourceSize.h,
                    blobKey: key,
                    rect: frame.frame,
                    rotated: frame.rotated,
                    trimmed: frame.trimmed,
                    spriteSourceSize: frame.spriteSourceSize,
                    sourceSize: frame.sourceSize,
                })
            );
            drafts.push(draft);
            removeStill(atlas);
            continue;
        }
        const separate = matchSeparateFrames(sheet, stillsPool);
        if (separate) {
            const draft = newDraft(sheet.title ?? item.name, 'sequence', pending.groupingMode);
            draft.stored.rawFrames = separate.map(
                (still, i) => {
                    const size = prep.sizes.get(still.file) ?? { w: 0, h: 0 };
                    return {
                        id: `${draft.stored.id}-f${i}`,
                        name: sheet.frames[i]?.name ?? still.name,
                        durationMs: sheet.frames[i]?.durationMs ?? defaultDuration,
                        width: size.w,
                        height: size.h,
                        blobKey: registerBlob(draft, still.file),
                    } satisfies RawFrameSpec;
                }
            );
            drafts.push(draft);

            for (const still of separate) {
                removeStill(still);
            }
            continue;
        }
        unmatchedJsonNames.push(item.name);
    }
    if (unmatchedJsonNames.length > 0) {
        notice.warning(`JSON file(s) without a matching image were ignored: ${unmatchedJsonNames.join(', ')}`);
    }

    // 2) Animated documents. GIFs are probed with the cross-browser gifuct-js
    // parser (per-frame delays + NETSCAPE loop count + safety caps);
    // animated WebP/APNG keep the Chrome ImageDecoder probe.
    for (const item of prep.animated) {
        const base = item.name.replace(/\.[^.]*$/, '');
        const draft = newDraft(item.name, 'animated', 'B');
        const key = registerBlob(draft, item.file);

        if (isGifRef(item.name, item.mime)) {
            const probe = await probeGifBlob(item.file);

            if (probe && !probe.overCapReason && probe.frameCount > 0) {
                draft.stored.loopCount = probe.loopCount ?? 1;
                draft.stored.rawFrames = Array.from({ length: probe.frameCount }, (_, i) => ({
                    id: `${draft.stored.id}-f${i}`,
                    name: `${base}_${pad(i)}.gif`,
                    durationMs: probe.delaysMs[i] ?? defaultDuration,
                    width: probe.width,
                    height: probe.height,
                    blobKey: key,
                    frameIndex: i,
                }));
            } else {
                draft.stored.rawFrames = [{
                    id: `${draft.stored.id}-f0`, name: item.name, durationMs: defaultDuration,
                    width: 0, height: 0, blobKey: key, frameIndex: 0,
                }];
                notice.warning(probe?.overCapReason
                    ? `Frame extraction skipped for "${item.name}": ${probe.overCapReason}. Showing <img> playback instead.`
                    : `Could not extract frames from "${item.name}". Showing <img> playback instead.`);
            }

            drafts.push(draft);
            continue;
        }

        const probe = await probeAnimatedImage(item.file);
        if (probe) {
            draft.stored.rawFrames = Array.from({ length: probe.frameCount }, (_, i) => ({
                id: `${draft.stored.id}-f${i}`,
                name: `${base}_${pad(i)}${item.ext ? '.' + item.ext : ''}`,
                durationMs: defaultDuration,
                width: probe.width,
                height: probe.height,
                blobKey: key,
                frameIndex: i,
            }));
        } else {
            draft.stored.rawFrames = [{
                id: `${draft.stored.id}-f0`, name: item.name, durationMs: defaultDuration,
                width: 0, height: 0, blobKey: key, frameIndex: 0,
            }];
        }
        drafts.push(draft);
    }

    // 3) Bare single still as a confirmed grid sprite sheet.
    const bareStill = pending.needsGridConfirm && pending.useGrid && stillsPool.length === 1 && prep.animated.length === 0 && prep.parsedJsons.length === 0;
    if (bareStill) {
        const item = stillsPool[0]!;
        const size = prep.sizes.get(item.file) ?? { w: 0, h: 0 };
        const cols = Math.max(1, Math.floor(pending.gridCols) || 1);
        const rows = Math.max(1, Math.floor(pending.gridRows) || 1);
        const draft = newDraft(item.name, 'sprite-grid', 'B');
        draft.stored.gridCols = cols;
        draft.stored.gridRows = rows;
        rememberGridLayout(size.w, size.h, cols, rows);

        const key = registerBlob(draft, item.file);
        const base = item.name.replace(/\.[^.]*$/, '');
        draft.stored.rawFrames = gridRects(size.w, size.h, cols, rows).map(
            (rect, i) => ({
                id: `${draft.stored.id}-f${i}`,
                name: `${base}_${pad(i)}`,
                durationMs: defaultDuration,
                width: rect.w,
                height: rect.h,
                blobKey: key,
                rect,
            })
        );
        drafts.push(draft);
        stillsPool.length = 0;
    }

    // 4) Same-size stills as one sequence (dialog choice), leftovers as stills.
    if (!bareStill && pending.stillsInterpretation === 'sequence' && pending.needsStillsChoice) {
        const group = naturalSortNames(prep.sameSizeGroup.filter((s) => stillsPool.includes(s)), (s) => s.name);
        if (group.length >= 2) {
            const firstBase = (group[0]?.name ?? 'sequence').replace(/\.[^.]*$/, '');
            const draft = newDraft(`${firstBase} (+${group.length - 1})`, 'sequence', 'B');
            draft.stored.rawFrames = group.map(
                (still, i) => {
                    const size = prep.sizes.get(still.file) ?? { w: 0, h: 0 };
                    return {
                        id: `${draft.stored.id}-f${i}`,
                        name: still.name,
                        durationMs: defaultDuration,
                        width: size.w,
                        height: size.h,
                        blobKey: registerBlob(draft, still.file),
                    } satisfies RawFrameSpec;
                }
            );
            drafts.push(draft);
            for (const still of group) removeStill(still);
        }
    }
    for (const item of stillsPool) {
        const size = prep.sizes.get(item.file) ?? { w: 0, h: 0 };
        const draft = newDraft(item.name, 'still', 'B');
        draft.stored.rawFrames = [{
            id: `${draft.stored.id}-f0`,
            name: item.name,
            durationMs: defaultDuration,
            width: size.w,
            height: size.h,
            blobKey: registerBlob(draft, item.file),
        }];
        drafts.push(draft);
    }

    return drafts;
}

function pad(index: number): string {
    return String(index).padStart(4, '0');
}

//---------------------------------------------------------------------------

export const confirmOpenAtom = atom(
    null,
    async (get, set, destination?: OpenDestination) => {
        const pending = get(pendingOpenAtom);
        if (!pending) {
            return;
        }

        try {
            await executeOpen(get, set, destination ? { ...pending, destination } : pending);
            set(pendingOpenAtom, null);
        } catch (e) {
            notice.error(`Failed to open file(s): ${e instanceof Error ? e.message : String(e)}`);
        }
    }
);

/** Core open entry point shared by drag-and-drop and the file picker. */
export const doSetFilesFromOpenAtom = atom(
    null,
    async (get, set, files: readonly File[]) => {
        try {
            const pending = await buildPendingOpen(files, get(documentsAtom).length > 0);
            if (!pending) {
                return;
            }

            if (pendingNeedsDialog(pending)) {
                set(pendingOpenAtom, pending);
            } else {
                await executeOpen(get, set, pending);
            }
        } catch (e) {
            notice.error(`Failed to open file(s): ${e instanceof Error ? e.message : String(e)}`);
        }
    }
);

//---------------------------------------------------------------------------

async function executeOpen(get: Getter, set: Setter, pending: PendingOpen): Promise<void> {
    const drafts = await buildDocuments(pending);
    if (drafts.length === 0) {
        notice.warning('No documents could be opened from the selected file(s).');
        return;
    }

    if (pending.destination === 'replace') {
        const current = get(documentsAtom);
        const activeId = get(activeDocumentIdAtom);
        const baseOrder = current.find((d) => d.id === activeId)?.stored.order ?? current[0]?.stored.order ?? 0;
        drafts.forEach(
            (draft, i) => {
                draft.stored = { ...draft.stored, order: baseOrder + i };
            }
        );
    }

    const docs = [];
    for (const draft of drafts) {
        const runtime = await buildRuntimeDocument(draft.stored, draft.blobs);
        await idbSaveDocument(runtime.stored, draft.blobs, draft.handles).catch(() => {
            notice.error(`Opened "${runtime.title}" but failed to persist it in IndexedDB (tabs will not survive a reload).`);
        });
        ensurePlaybackForDocument(runtime);
        docs.push(runtime);
    }

    set(addDocumentsAtom, { docs, destination: pending.destination });
    set(navigateToPageAtom, MainPage.main);
    
    if (docs.length > 0) {
        notice.success(docs.length === 1 ? `Opened "${docs[0]!.title}"` : `Opened ${docs.length} documents`);
    }
}

//---------------------------------------------------------------------------

export const doSetFilesFromPickerAtom = atom(
    null,
    async (_get, set) => {
        try {
            const files = await openFilesWithPicker();
            if (files.length > 0) {
                await set(doSetFilesFromOpenAtom, files);
            }
        } catch (e) {
            if (isAbortError(e)) {
                return;
            }
            notice.error(`Failed to open file(s): ${e instanceof Error ? e.message : String(e)}`);
        }
    }
);

export const doSetFolderFromPickerAtom = atom(
    null,
    async (_get, set) => {
        try {
            const files = await openFolderWithPicker();
            if (files.length === 0) {
                notice.warning('The selected folder has no files to open.');
                return;
            }
            await set(doSetFilesFromOpenAtom, files);
        } catch (e) {
            if (isAbortError(e)) {
                return;
            }
            notice.error(`Failed to open folder: ${e instanceof Error ? e.message : String(e)}`);
        }
    }
);

// Used by DropItDoc only (see 2-dnd/ui-drop-it-doc.tsx). Handle and File
// extraction must start during the drop event, before any await.
export const doSetFilesFrom_Dnd_Atom = atom(
    null,
    async (_get, set, dataTransfer: DataTransfer) => {
        const { files } = await collectDroppedFiles(dataTransfer);
        await set(doSetFilesFromOpenAtom, files);
    }
);

export type DoSetFilesFrom_Dnd_Atom = typeof doSetFilesFrom_Dnd_Atom;

//---------------------------------------------------------------------------
