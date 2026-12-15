import { atom } from "jotai";
import JSZip from "jszip";
import { notice } from "@/ui/local-ui/7-toaster";
import { activeDocumentAtom, activeSequenceAtom } from "./0-documents-atoms";
import { activePlaybackAtom, compositedFramesAtom } from "./1-player-atoms";
import { frameToPngBlob } from "../3-decode/2-frame-thumbs";

function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeBaseName(title: string): string {
    const base = title.replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|]/g, '_').trim();
    return base.length > 0 ? base : 'document';
}

/** Download the active frame as PNG. */
export const exportCurrentFrameAtom = atom(null, async (get) => {
    const doc = get(activeDocumentAtom);
    const sequence = get(activeSequenceAtom);
    const playback = get(activePlaybackAtom);
    const frame = sequence?.frames[playback?.frameIndex ?? 0];
    if (!doc || !sequence || !frame) {
        return;
    }
    if (doc.fallbackUrl || frame.fallbackUrl) {
        notice.warning('Frame export is unavailable in <img> fallback mode (frames could not be extracted).');
        return;
    }
    const blob = await frameToPngBlob(frame, get(compositedFramesAtom));
    if (!blob) {
        notice.error('Failed to export the current frame.');
        return;
    }
    downloadBlob(blob, `${safeBaseName(doc.title)}_${sequence.name}_frame_${String(playback?.frameIndex ?? 0).padStart(4, '0')}.png`);
});

/** Download all frames of the active sequence as a ZIP of PNGs + a JSON manifest. */
export const exportAllFramesAtom = atom(null, async (get) => {
    const doc = get(activeDocumentAtom);
    const sequence = get(activeSequenceAtom);
    if (!doc || !sequence || sequence.frames.length === 0) {
        return;
    }
    if (doc.fallbackUrl) {
        notice.warning('Frame export is unavailable in <img> fallback mode (frames could not be extracted).');
        return;
    }
    const composited = get(compositedFramesAtom);
    try {
        const zip = new JSZip();
        const manifestFrames: { file: string; name: string; durationMs: number; width: number; height: number }[] = [];
        for (let i = 0; i < sequence.frames.length; i++) {
            const frame = sequence.frames[i]!;
            const blob = await frameToPngBlob(frame, composited);
            if (!blob) continue;
            const fileName = `frame_${String(i).padStart(4, '0')}.png`;
            zip.file(fileName, blob);
            manifestFrames.push({ file: fileName, name: frame.name, durationMs: frame.durationMs, width: frame.width, height: frame.height });
        }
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
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(blob, `${safeBaseName(doc.title)}_${sequence.name}.zip`);
        notice.success(`Exported ${manifestFrames.length} frame(s).`);
    } catch (e) {
        notice.error(`Failed to export frames: ${e instanceof Error ? e.message : String(e)}`);
    }
});
