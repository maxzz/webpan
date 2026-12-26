import { atom, type Getter } from "jotai";
import JSZip from "jszip";
import { notice } from "@/ui/local-ui/7-toaster";
import { activeDocumentAtom, activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { compositedFramesAtom } from "@/components/2-main/editor/1-store/1-player-atoms";
import { isAbortError, saveBlobWithPicker } from "@/components/2-main/editor/1-store/6-fs-access";
import { canvasToPngBlob } from "@/components/2-main/editor/3-decode/1-sprite-slice";
import { frameToPngBlob, frameView } from "@/components/2-main/editor/3-decode/2-frame-thumbs";
import { isOpenExportDialogAtom, type StillFormat } from "../9-types-export";
import { maxFrameSize } from "../encoders/1-sprite-layout";
import { toGifDelays } from "../encoders/2-gif-encoder";
import { withEncoder } from "../encoders/5-encode-client";
import { composeSprite, createFrameRenderer, readRgba, renderView } from "../encoders/6-frame-canvas";
import { spriteJson } from "../encoders/7-sprite-json";
import { exportGifOptionsAtom, exportSpriteOptionsAtom, exportWebpOptionsAtom } from "./0-export-atoms";
import { exportCanEmitAtom, exportFileNameAtom, exportFramesAtom, exportOutputAtom, exportProgressAtom, exportSizeAtom, exportSpriteLayoutAtom } from "./1-export-derived-atoms";

interface JobContext {
    get: Getter;
    signal: AbortSignal;
    onProgress: (value: number) => void;
}

const abortControllerAtom = atom<AbortController | null>(null);

/** `closeAfter` closes the dialog once the file is saved; otherwise it stays open for another export. */
export const runExportAtom = atom(null, async (get, set, { closeAfter }: { closeAfter: boolean; }) => {
    if (!get(exportCanEmitAtom)) {
        return;
    }
    const abort = new AbortController();
    set(abortControllerAtom, abort);
    set(exportProgressAtom, 0);

    const fileName = get(exportFileNameAtom);
    // The picker must open right after the click, so encoding runs behind it.
    const blob = encodeOutput({ get, signal: abort.signal, onProgress: (value) => set(exportProgressAtom, value) });
    blob.catch(() => undefined); // Handled below, unless the picker is cancelled first

    try {
        await saveBlobWithPicker({ blob, fileName, ...fileTypeOf(fileName) });
        notice.success(`Exported ${fileName}`);
        if (closeAfter) {
            set(isOpenExportDialogAtom, false);
        }
    } catch (e) {
        if (!isAbortError(e)) {
            notice.error(`Failed to export: ${e instanceof Error ? e.message : String(e)}`);
        }
    } finally {
        abort.abort();
        set(abortControllerAtom, null);
        set(exportProgressAtom, null);
    }
});

/** Close the dialog and stop a running export. */
export const closeExportDialogAtom = atom(null, (get, set) => {
    get(abortControllerAtom)?.abort();
    set(isOpenExportDialogAtom, false);
});

//---------------------------------------------------------------------------

/** `kind` only selects which remembered folder the picker starts in; all images share one. */
function fileTypeOf(fileName: string) {
    const extension = fileName.slice(fileName.lastIndexOf('.'));
    switch (extension) {
        case '.gif': return { description: 'GIF animation', mimeType: 'image/gif', extensions: [extension], kind: 'png' as const };
        case '.webp': return { description: 'WebP image', mimeType: 'image/webp', extensions: [extension], kind: 'png' as const };
        case '.png': return { description: 'PNG image', mimeType: 'image/png', extensions: [extension], kind: 'png' as const };
        default: return { description: 'ZIP archive', mimeType: 'application/zip', extensions: ['.zip'], kind: 'zip' as const };
    }
}

function encodeOutput(context: JobContext): Promise<Blob> {
    const output = context.get(exportOutputAtom);
    switch (output.kind) {
        case 'gif': return encodeGif(context);
        case 'webp-animation': return encodeWebpAnimation(context);
        case 'sprite': return encodeSprite(context, output.still);
        case 'frames': return encodeFrames(context, output.still);
    }
}

async function encodeGif({ get, signal, onProgress }: JobContext): Promise<Blob> {
    const options = get(exportGifOptionsAtom);
    const frames = get(exportFramesAtom).map((item) => item.frame);
    const size = get(exportSizeAtom)!;
    const render = createFrameRenderer(maxFrameSize(frames), size, options.transparent ? null : options.matteColor);
    const delays = toGifDelays(frames.map((frame) => options.overrideDelay ? options.delayMs : frame.durationMs));
    const repeat = options.loopMode === 'forever' ? 0 : options.loopMode === 'once' ? -1 : options.loopCount;

    return withEncoder(signal, async (send) => {
        const { colors, dither, transparent } = options;
        await send({ type: 'gif-start', options: { width: size.w, height: size.h, repeat, colors, dither, transparent } });
        for (const [i, frame] of frames.entries()) {
            await send({ type: 'gif-frame', rgba: render(frame), delayCs: delays[i]! });
            onProgress((i + 1) / frames.length);
        }
        return toBlob(await send({ type: 'gif-finish' }), 'image/gif');
    });
}

async function encodeWebpAnimation({ get, signal, onProgress }: JobContext): Promise<Blob> {
    const { quality } = get(exportWebpOptionsAtom);
    const loopCount = get(activeDocumentAtom)?.stored.loopCount ?? 0;
    const frames = get(exportFramesAtom).map((item) => item.frame);
    const size = get(exportSizeAtom)!;
    const render = createFrameRenderer(size, size, null);

    return withEncoder(signal, async (send) => {
        for (const [i, frame] of frames.entries()) {
            await send({ type: 'webp-frame', rgba: render(frame), durationMs: frame.durationMs });
            onProgress((i + 1) / frames.length / 2); // The second half is the encoding itself
        }
        return toBlob(await send({ type: 'webp-finish', width: size.w, height: size.h, quality, loopCount }), 'image/webp');
    });
}

/** One sheet image, or a ZIP with the sheet and its JSON description. */
async function encodeSprite({ get, signal }: JobContext, still: StillFormat): Promise<Blob> {
    // Everything is read before the first await, so later changes can't mix into this export.
    const frames = get(exportFramesAtom).map((item) => item.frame);
    const cell = maxFrameSize(frames);
    const layout = get(exportSpriteLayoutAtom);
    const { saveJson } = get(exportSpriteOptionsAtom);
    const { quality } = get(exportWebpOptionsAtom);
    const baseName = get(exportFileNameAtom).replace(/\.[^.]*$/, '');
    const animationName = get(activeSequenceAtom)!.name;

    const ctx = composeSprite(frames, cell, layout);
    const image = still === 'png'
        ? requireBlob(await canvasToPngBlob(ctx.canvas))
        : await withEncoder(signal, (send) => encodeStill(ctx, quality, send));
    if (!saveJson) {
        return image;
    }

    const imageName = `${baseName}.${still}`;
    const zip = new JSZip();
    zip.file(imageName, image);
    zip.file(`${baseName}.json`, JSON.stringify(spriteJson({ frames, cell, layout, imageName, animationName }), null, 2));
    return zip.generateAsync({ type: 'blob' });
}

/** Separate images: one file for a single frame, otherwise a ZIP with a JSON manifest. */
async function encodeFrames({ get, signal, onProgress }: JobContext, still: StillFormat): Promise<Blob> {
    const doc = get(activeDocumentAtom)!;
    const sequence = get(activeSequenceAtom)!;
    const items = get(exportFramesAtom);
    const composited = get(compositedFramesAtom);
    const { quality } = get(exportWebpOptionsAtom);

    return withEncoder(signal, async (send) => {
        const images: Blob[] = [];
        for (const { frame } of items) {
            signal.throwIfAborted();
            images.push(still === 'png'
                ? requireBlob(await frameToPngBlob(frame, composited))
                : await encodeStill(renderView(frameView(frame, composited)), quality, send));
            onProgress(images.length / items.length);
        }
        if (images.length === 1) {
            return images[0]!;
        }

        const zip = new JSZip();
        const manifestFrames = items.map(({ index, frame }, i) => {
            const file = `frame_${String(index).padStart(4, '0')}.${still}`;
            zip.file(file, images[i]!);
            const { width, height } = frameView(frame, composited);
            return { file, name: frame.name, durationMs: frame.durationMs, width, height };
        });
        zip.file('document.json', JSON.stringify({
            title: doc.title,
            kind: doc.kind,
            groupingMode: doc.groupingMode,
            sequence: sequence.name,
            composited,
            loopCount: doc.stored.loopCount ?? null,
            exportedAt: new Date().toISOString(),
            frames: manifestFrames,
        }, null, 2));
        return zip.generateAsync({ type: 'blob' });
    });
}

//---------------------------------------------------------------------------

async function encodeStill(ctx: CanvasRenderingContext2D, quality: number | 'lossless', send: Parameters<Parameters<typeof withEncoder>[1]>[0]): Promise<Blob> {
    const { width, height } = ctx.canvas;
    return toBlob(await send({ type: 'webp-still', rgba: readRgba(ctx), width, height, quality }), 'image/webp');
}

function toBlob(bytes: Uint8Array<ArrayBuffer> | undefined, type: string): Blob {
    if (!bytes) {
        throw new Error('The encoder returned no data.');
    }
    return new Blob([bytes], { type });
}

function requireBlob(blob: Blob | null): Blob {
    if (!blob) {
        throw new Error('The browser could not encode the PNG image.');
    }
    return blob;
}
