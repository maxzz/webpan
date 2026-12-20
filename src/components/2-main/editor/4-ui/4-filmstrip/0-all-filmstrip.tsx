import { useAtomValue, useSetAtom } from "jotai";
import { motion } from "motion/react";
import { Checkbox } from "@/ui/shadcn/checkbox";
import { ScrollArea } from "@/ui/shadcn/scroll-area";
import { classNames } from "@/utils";
import { type RuntimeFrame } from "../../0-model/0-types";
import { activeSequenceAtom } from "../../1-store/0-documents-atoms";
import { activePlaybackAtom, compositedFramesAtom, setFrameIndexAtom } from "../../1-store/1-player-atoms";
import { paintFrameThumbnail } from "../../3-decode/2-frame-thumbs";
import { useOnionSkinLayers } from "../2-preview/4-onion-skin/a-0-onion-skin-atoms";

export function Panel_Filmstrip() {
    const sequence = useAtomValue(activeSequenceAtom);
    const playback = useAtomValue(activePlaybackAtom);
    const composited = useAtomValue(compositedFramesAtom);
    const setComposited = useSetAtom(compositedFramesAtom);
    const setFrame = useSetAtom(setFrameIndexAtom);
    const onionLayers = useOnionSkinLayers();
    const onionIndices = onionLayers.length > 0 ? new Set(onionLayers.map((l) => l.index)) : null;

    if (!sequence || sequence.frames.length === 0) {
        return (
            <div className="size-full text-xs text-muted-foreground grid place-items-center">No frames</div>
        );
    }

    const hasPatches = sequence.frames.some((f) => f.patchCanvas);

    return (
        <div className="size-full min-h-0 flex flex-col">
            <div className="shrink-0 px-3 py-2 border-b flex items-center gap-3">
                <span className="text-xs font-semibold">Frames</span>
                <label
                    className={classNames("text-xs flex items-center gap-1.5 cursor-pointer", !hasPatches && "opacity-50 pointer-events-none")}
                    title={hasPatches
                        ? "Composited: full frames with GIF disposal/transparency applied. Uncheck: raw stored GIF patches (sub-rects)."
                        : "Raw patches are only available for GIF documents"}
                >
                    <Checkbox
                        checked={composited}
                        disabled={!hasPatches}
                        onCheckedChange={(value) => setComposited(value === true)}
                    />
                    <span>Composited</span>
                </label>
                <span className="ml-auto text-xs text-muted-foreground">{sequence.name} · {sequence.frames.length}</span>
            </div>
            <ScrollArea className="min-h-0 flex-1">
                <div className="p-2 grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5">
                    {sequence.frames.map((frame, index) => (
                        <FilmstripThumb
                            key={frame.id}
                            frame={frame}
                            index={index}
                            composited={composited}
                            isActive={index === (playback?.frameIndex ?? 0)}
                            isPlaying={playback?.isPlaying ?? false}
                            isDimmed={!!onionIndices && index !== (playback?.frameIndex ?? 0) && !onionIndices.has(index)}
                            onSelect={() => setFrame(index)}
                        />
                    ))}
                </div>
            </ScrollArea>
        </div>
    );
}

function FilmstripThumb({ frame, index, composited, isActive, isPlaying, isDimmed, onSelect }: { frame: RuntimeFrame; index: number; composited: boolean; isActive: boolean; isPlaying: boolean; isDimmed: boolean; onSelect: () => void; }) {
    const rawTitle = !composited && frame.patchCanvas
        ? ` — raw patch ${frame.patchCanvas.width}x${frame.patchCanvas.height} @ (${frame.patchX ?? 0}, ${frame.patchY ?? 0})`
        : '';
    return (
        <button
            type="button"
            title={`${frame.name} (${frame.durationMs} ms)${rawTitle}`}
            onClick={onSelect}
            className={classNames(
                "relative p-1 text-left transition-colors border rounded-md flex flex-col gap-0.5 cursor-pointer",
                isActive ? (isPlaying ? "border-transparent bg-primary/10" : "border-primary bg-primary/10") : "border-border hover:bg-muted",
                isDimmed ? "opacity-35" : frame.fallbackUrl ? "opacity-60" : "",
            )}
        >
            {/* Animated ring lags behind the frame during playback; show only the background then. */}
            {isActive && !isPlaying && (
                <motion.span
                    layoutId="filmstrip-active-ring"
                    className="absolute inset-0 ring-2 ring-primary rounded-md pointer-events-none"
                />
            )}
            {frame.fallbackUrl ? (
                <span className="w-full h-14 text-[10px] text-muted-foreground grid place-items-center">img</span>
            ) : (
                <canvas
                    ref={(node) => { if (node) paintFrameThumbnail(node, frame, composited); }}
                    width={152}
                    height={96}
                    className="w-full h-14 object-contain"
                />
            )}
            <span className="w-full text-center text-[10px] text-muted-foreground truncate">
                {index + 1}. {frame.name}
            </span>
        </button>
    );
}
