import { buildSequences } from "../0-model/2-grouping";
import { type PlayerDocument, type RawFrameSpec, type RuntimeFrame, type Sequence, type StoredDocument } from "../0-model/0-types";
import { decodeAnimatedImage } from "./0-image-decoder";
import { blobToCanvas, loadImageBitmap, rgbaToCanvas, sliceFrameToCanvas } from "./1-sprite-slice";
import { decodeGifBlob, isGifRef } from "./4-gif-decode";

/** Materialize a serializable StoredDocument (+ its Blobs) into a runtime PlayerDocument. */
export async function buildRuntimeDocument(storedInput: StoredDocument, blobs: ReadonlyMap<string, Blob>): Promise<PlayerDocument> {
    const stored = { ...storedInput };
    const stillCache = new Map<string, ImageBitmap>();

    async function sheetBitmap(key: string): Promise<ImageBitmap> {
        let bitmap = stillCache.get(key);
        if (!bitmap) {
            const blob = blobs.get(key);
            if (!blob) {
                throw new Error(`Missing stored blob "${key}".`);
            }
            bitmap = await loadImageBitmap(blob);
            stillCache.set(key, bitmap);
        }
        return bitmap;
    }

    function finish(sequences: Sequence[], fallbackUrl: string | null): PlayerDocument {
        const activeSequenceId = sequences.some((s) => s.id === stored.activeSequenceId) ? stored.activeSequenceId : sequences[0]?.id ?? 'seq-0';
        return {
            id: stored.id,
            title: stored.title,
            kind: stored.kind,
            groupingMode: stored.groupingMode,
            stored,
            sequences,
            activeSequenceId,
            fallbackUrl,
        };
    }

    function sequencesFromRuntime(runtimeById: ReadonlyMap<string, RuntimeFrame>): Sequence[] {
        return buildSequences(stored.rawFrames, stored.groupingMode).map((specSeq) => ({
            id: specSeq.id,
            name: specSeq.name,
            frames: specSeq.frames.map((spec) => runtimeById.get(spec.id)!).filter(Boolean),
        }));
    }

    // Animated fallback: plain <img> playback, one pseudo-frame.
    if (stored.fallback || stored.kind === 'animated-fallback') {
        const blob = blobs.get(stored.rawFrames[0]?.blobKey ?? '');
        const url = blob ? URL.createObjectURL(blob) : null;
        const runtime = new Map<string, RuntimeFrame>();
        for (const spec of stored.rawFrames) {
            runtime.set(spec.id, {
                id: spec.id, name: spec.name, durationMs: spec.durationMs,
                width: spec.width, height: spec.height,
                canvas: null, bitmap: null, fallbackUrl: url,
            });
        }
        stored.kind = 'animated-fallback';
        stored.fallback = true;
        return finish(sequencesFromRuntime(runtime), url);
    }

    // Animated documents: GIFs via the cross-browser gifuct-js parser
    // (composited frames + raw patches), WebP/APNG via ImageDecoder.
    if (stored.kind === 'animated') {
        const runtime = new Map<string, RuntimeFrame>();
        const byBlob = new Map<string, RawFrameSpec[]>();
        for (const spec of stored.rawFrames) {
            const list = byBlob.get(spec.blobKey) ?? [];
            list.push(spec);
            byBlob.set(spec.blobKey, list);
        }
        const refByKey = new Map(stored.blobs.map((b) => [b.key, b]));
        let decodedOk = true;
        for (const [blobKey, specs] of byBlob) {
            const blob = blobs.get(blobKey);
            if (!blob) {
                throw new Error(`Missing stored blob "${blobKey}".`);
            }
            const ref = refByKey.get(blobKey);
            if (ref && isGifRef(ref.name, ref.type)) {
                const decoded = await decodeGifBlob(blob);
                if (!decoded || decoded.frames.length === 0) {
                    decodedOk = false;
                    break;
                }
                stored.loopCount ??= decoded.loopCount ?? 1;
                for (const spec of specs) {
                    const frame = decoded.frames[spec.frameIndex ?? 0];
                    if (!frame) {
                        decodedOk = false;
                        break;
                    }
                    runtime.set(spec.id, {
                        id: spec.id, name: spec.name, durationMs: frame.delayMs,
                        width: decoded.width, height: decoded.height,
                        canvas: rgbaToCanvas(frame.composited, decoded.width, decoded.height),
                        bitmap: null, fallbackUrl: null,
                        patchCanvas: rgbaToCanvas(frame.patch, frame.w, frame.h),
                        patchX: frame.x, patchY: frame.y,
                    });
                }
                if (!decodedOk) break;
                continue;
            }
            const decoded = await decodeAnimatedImage(blob, specs[0]?.durationMs ?? 100);
            if (!decoded || decoded.length === 0) {
                decodedOk = false;
                break;
            }
            for (const spec of specs) {
                const frame = decoded[spec.frameIndex ?? 0];
                if (!frame) continue;
                runtime.set(spec.id, {
                    id: spec.id, name: spec.name, durationMs: frame.durationMs,
                    width: frame.width, height: frame.height,
                    canvas: null, bitmap: frame.bitmap, fallbackUrl: null,
                });
            }
        }
        if (decodedOk && runtime.size > 0) {
            return finish(sequencesFromRuntime(runtime), null);
        }
        for (const frame of runtime.values()) {
            frame.bitmap?.close();
        }
        stored.fallback = true;
        stored.kind = 'animated-fallback';
        return buildRuntimeDocument(stored, blobs);
    }

    // Sprite sheet / grid / still / separate-image sequence: slice or draw whole images.
    const runtime = new Map<string, RuntimeFrame>();
    for (const spec of stored.rawFrames) {
        const sheet = await sheetBitmap(spec.blobKey);
        const canvas = spec.rect ? sliceFrameToCanvas(sheet, spec) : blobToCanvas(sheet);
        runtime.set(spec.id, {
            id: spec.id, name: spec.name, durationMs: spec.durationMs,
            width: canvas.width, height: canvas.height,
            canvas, bitmap: null, fallbackUrl: null,
        });
    }
    for (const bitmap of stillCache.values()) {
        bitmap.close();
    }
    return finish(sequencesFromRuntime(runtime), null);
}

/** Rebuild runtime sequences after a grouping-mode change (frames stay materialized). */
export function regroupDocument(doc: PlayerDocument, mode: PlayerDocument['groupingMode']): PlayerDocument {
    const byId = new Map<string, RuntimeFrame>();
    for (const seq of doc.sequences) {
        for (const frame of seq.frames) {
            byId.set(frame.id, frame);
        }
    }
    const stored: StoredDocument = { ...doc.stored, groupingMode: mode };
    const sequences = buildSequences(stored.rawFrames, mode).map((specSeq) => ({
        id: specSeq.id,
        name: specSeq.name,
        frames: specSeq.frames.map((s) => byId.get(s.id)!).filter(Boolean),
    }));
    const activeSequenceId = sequences.some((s) => s.id === doc.activeSequenceId) ? doc.activeSequenceId : sequences[0]?.id ?? 'seq-0';
    return { ...doc, stored, groupingMode: mode, sequences, activeSequenceId };
}

/** Rename all frames and rebuild the sequences, whose names and order depend on the frame names. */
export function renameDocumentFrames(doc: PlayerDocument, rename: (name: string) => string): PlayerDocument {
    const renamed: PlayerDocument = {
        ...doc,
        stored: { ...doc.stored, rawFrames: doc.stored.rawFrames.map((spec) => ({ ...spec, name: rename(spec.name) })) },
        sequences: doc.sequences.map((seq) => ({ ...seq, frames: seq.frames.map((frame) => ({ ...frame, name: rename(frame.name) })) })),
    };
    return regroupDocument(renamed, doc.groupingMode);
}

export function disposeDocument(doc: PlayerDocument): void {
    if (doc.fallbackUrl) {
        URL.revokeObjectURL(doc.fallbackUrl);
    }
    for (const seq of doc.sequences) {
        for (const frame of seq.frames) {
            frame.bitmap?.close();
        }
    }
}
