import { useMemo } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { useSnapshot } from "valtio";
import { motion } from "motion/react";
import { classNames } from "@/utils";
import { useResizeObserver } from "@/utils/util-hooks";
import { appSettings } from "@/store/1-ui-settings";
import { Label } from "@/ui/shadcn/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { type GroupingMode } from "../../0-model/0-types";
import { activeDocumentAtom, activeSequenceAtom, regroupActiveDocumentAtom } from "../../1-store/0-documents-atoms";
import { activePlaybackAtom, compositedFramesAtom, selectSequenceAtom, togglePlayAtom } from "../../1-store/1-player-atoms";
import { frameView } from "../../3-decode/2-frame-thumbs";
import { previewViewSettings } from "@/components/4-dialogs/8-3-options/preview-options/0-preview-view-settings";
import { PREVIEW_PADDING, RULER_SIZE, computePreviewRulers, previewBoxSize } from "@/components/4-dialogs/8-3-options/preview-options/1-preview-layout";
import { PreviewRulerX, PreviewRulerY } from "@/components/2-main/editor/4-ui/2-preview/2-rulers";
import { frameBackdropStyle, previewAreaStyle } from "@/components/4-dialogs/8-3-options/preview-options/3-backdrop-styles";
import { activeGuidesAtom } from "./3-guides/0-guides-atoms";
import { GuidesLayer } from "./3-guides/2-guides-layer";
import { GuidesButtonStrip, GuidesCornerButton, GuidesVisibilityButton } from "./3-guides/3-guides-menu";
import { GuidePositionDialog } from "./3-guides/4-guide-position-dialog";
import { onionSkinSettings } from "./4-onion-skin/8-onion-skin-local-storage";
import { useOnionSkinLayers } from "./4-onion-skin/a-0-onion-skin-atoms";
import { paintOnionSkinPreview } from "./4-onion-skin/2-paint-onion-skin";

export function Panel_Preview() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const playback = useAtomValue(activePlaybackAtom);
    const composited = useAtomValue(compositedFramesAtom);
    const selectSequence = useSetAtom(selectSequenceAtom);
    const regroup = useSetAtom(regroupActiveDocumentAtom);
    const togglePlay = useSetAtom(togglePlayAtom);
    const { showFrameBorder } = useSnapshot(appSettings);
    const viewSettings = useSnapshot(previewViewSettings);
    const guides = useAtomValue(activeGuidesAtom);
    const box = useSnapshot(previewBoxSize);
    const onionLayers = useOnionSkinLayers();
    const onionSettings = useSnapshot(onionSkinSettings);
    const measure = useResizeObserver<HTMLDivElement>({
        box: "border-box",
        onResize: ({ width, height }) => {
            previewBoxSize.width = width ?? 0;
            previewBoxSize.height = height ?? 0;
        },
    });

    const frame = sequence ? (sequence.frames[playback?.frameIndex ?? 0] ?? sequence.frames[0]) : undefined;
    const view = frame ? frameView(frame, composited) : null;
    // Layout measures the drawn canvas, so it only applies when that canvas is shown (not the <img> fallback).
    // Reuse the layout while the preview box and frame size stay put, so rulers are not rebuilt on frame changes.
    const canLayout = !!view && !!doc && !doc.fallbackUrl && !frame?.fallbackUrl;
    const imageWidth = view?.width ?? 0;
    const imageHeight = view?.height ?? 0;
    const layout = useMemo(
        () => canLayout
            ? computePreviewRulers({ width: box.width, height: box.height }, { width: imageWidth, height: imageHeight })
            : null,
        [box.height, box.width, canLayout, imageHeight, imageWidth],
    );

    if (!doc || !sequence) {
        return <div className="size-full text-xs text-muted-foreground grid place-items-center">No document</div>;
    }

    const showSequenceSelect = doc.sequences.length > 1;
    const showRaw = !!frame && !composited && !!frame.patchCanvas;
    const rulers = viewSettings.showRulers ? layout : null;
    const showGuideStrip = !!layout && !viewSettings.showRulers && !!guides.showButtons;
    const canTogglePlayback = !doc.fallbackUrl && sequence.frames.length > 1;

    return (
        <div className="size-full min-h-0 flex flex-col">
            {(showSequenceSelect || doc.kind === 'sprite-json' || doc.kind === 'sequence') && (
                <div className="shrink-0 px-3 py-2 border-b flex flex-wrap items-center gap-3">

                    {showSequenceSelect && (
                        <div className="flex items-center gap-2">
                            <Label className="text-xs" htmlFor="editor-sequence-select">
                                Sequence
                            </Label>

                            <Select value={sequence.id} onValueChange={(value) => selectSequence(value)}>
                                <SelectTrigger id="editor-sequence-select" size="sm" className="min-w-36">
                                    <SelectValue />
                                </SelectTrigger>

                                <SelectContent position="popper" align="start">
                                    {doc.sequences.map(
                                        (seq) => (
                                            <SelectItem key={seq.id} value={seq.id}>
                                                {seq.name} ({seq.frames.length})
                                            </SelectItem>
                                        )
                                    )}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {(doc.kind === 'sprite-json' || doc.kind === 'sequence') && (
                        <div className="flex items-center gap-2">
                            <Label className="text-xs" htmlFor="editor-grouping-select">Grouping</Label>
                            <Select
                                value={doc.groupingMode}
                                onValueChange={(value) => {
                                    regroup(value as GroupingMode);
                                    selectSequence('seq-0');
                                }}
                            >
                                <SelectTrigger id="editor-grouping-select" size="sm" className="min-w-44">
                                    <SelectValue />
                                </SelectTrigger>

                                <SelectContent position="popper" align="start">
                                    <SelectItem value="A">A — Group by prefix</SelectItem>
                                    <SelectItem value="B">B — Single sorted sequence</SelectItem>
                                    <SelectItem value="C">C — JSON order</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <span className="ml-auto text-xs text-muted-foreground truncate" title={doc.title}>
                        {doc.title}
                    </span>
                </div>
            )}

            <div
                data-guides-root
                className="flex-1 min-h-0 grid"
                style={{
                    gridTemplateColumns: rulers ? `${RULER_SIZE}px minmax(0,1fr)` : "minmax(0,1fr)",
                    gridTemplateRows: rulers || showGuideStrip ? `${RULER_SIZE}px minmax(0,1fr)` : "minmax(0,1fr)",
                }}
            >
                {rulers && (
                    <>
                        <GuidesCornerButton />
                        <div className="relative min-w-0 h-full">
                            <PreviewRulerX layout={rulers} />
                            <div className="absolute top-0 left-0 z-10">
                                <GuidesVisibilityButton />
                            </div>
                        </div>
                        <PreviewRulerY layout={rulers} />
                    </>
                )}

                {showGuideStrip && (
                    <div className="col-span-full">
                        <GuidesButtonStrip />
                    </div>
                )}

                <motion.div
                    ref={measure.ref}
                    data-guides-cell=""
                    key={doc.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.15 }}
                    className="relative min-h-0 min-w-0 overflow-hidden grid place-items-center"
                    style={{ ...previewAreaStyle(viewSettings), padding: PREVIEW_PADDING }}
                    onPointerDown={(event) => {
                        if (!canTogglePlayback || event.button !== 0 || !isPreviewSurfaceTarget(event.target, event.currentTarget)) {
                            return;
                        }
                        togglePlay();
                    }}
                >
                    {doc.fallbackUrl || frame?.fallbackUrl
                        ? (
                            <img
                                src={doc.fallbackUrl ?? frame?.fallbackUrl ?? undefined}
                                alt={doc.title}
                                style={frameBackdropStyle(viewSettings)}
                                className={classNames("max-w-full max-h-full object-contain", showFrameBorder && "outline-[1.5px] outline-dotted outline-primary/70")}
                            />
                        ) : frame && view
                            ? (
                                <canvas
                                    ref={(node) => {
                                        if (node) {
                                            paintOnionSkinPreview(node, { frame, view, composited }, sequence.frames, onionLayers, onionSettings);
                                        }
                                    }}
                                    // Outline hugs the logical frame (incl. transparent margins) at its
                                    // displayed size, so per-frame size changes snap visibly frame to frame.
                                    style={frameBackdropStyle(viewSettings)}
                                    className={classNames("max-w-full max-h-full object-contain", showFrameBorder && "outline-[1.5px] outline-dotted outline-primary/70")}
                                />
                            )
                            : (
                                <span className="text-xs text-muted-foreground">No frames</span>
                            )
                    }

                    {layout && <GuidesLayer layout={layout} />}
                </motion.div>
            </div>

            <GuidePositionDialog />

            {frame && (
                <div className="shrink-0 px-3 py-1.5 text-xs text-muted-foreground border-t flex items-center gap-3">
                    <span className="truncate" title={frame.name}>
                        {frame.name}
                    </span>

                    {showRaw
                        ? (
                            <span className="shrink-0">
                                {frame.patchCanvas!.width}×{frame.patchCanvas!.height} @ ({frame.patchX ?? 0}, {frame.patchY ?? 0}) raw
                            </span>
                        ) : (
                            <span className="shrink-0">
                                {frame.width}×{frame.height}
                            </span>
                        )
                    }

                    <span className="shrink-0">{frame.durationMs}
                        {' '}ms
                    </span>

                    {doc.fallbackUrl && (
                        <span className="shrink-0 text-orange-600">
                            img fallback — no frame access
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

/** True when the pointer hit the preview cell, the frame canvas/image, or empty space around the frame. */
function isPreviewSurfaceTarget(target: EventTarget, currentTarget: EventTarget): boolean {
    if (target === currentTarget) {
        return true;
    }
    return target instanceof HTMLCanvasElement || target instanceof HTMLImageElement;
}
