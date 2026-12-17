import { useAtomValue, useSetAtom } from "jotai";
import { ChevronLeft, ChevronRight, Download, FileArchive, Pause, Play, Repeat, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { Slider } from "@/ui/shadcn/slider";
import { activeDocumentAtom, activeSequenceAtom } from "../../1-store/0-documents-atoms";
import { activePlaybackAtom, setFrameIndexAtom, setSpeedAtom, stepFrameAtom, toggleLoopAtom, togglePlayAtom } from "../../1-store/1-player-atoms";
import { exportAllFramesAtom, exportCurrentFrameAtom } from "../../1-store/3-export-atoms";

const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4];

export function Panel_Transport() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const playback = useAtomValue(activePlaybackAtom);
    const togglePlay = useSetAtom(togglePlayAtom);
    const step = useSetAtom(stepFrameAtom);
    const setFrame = useSetAtom(setFrameIndexAtom);
    const setSpeed = useSetAtom(setSpeedAtom);
    const toggleLoop = useSetAtom(toggleLoopAtom);
    const exportCurrent = useSetAtom(exportCurrentFrameAtom);
    const exportAll = useSetAtom(exportAllFramesAtom);

    const frameCount = sequence?.frames.length ?? 0;
    const frameIndex = playback?.frameIndex ?? 0;
    const isFallback = !!doc?.fallbackUrl;
    const controlsDisabled = isFallback || frameCount <= 1;

    return (
        <div className="shrink-0 px-3 py-2 border-t flex flex-col gap-2">
            <div className="flex items-center gap-2">
                <Slider
                    value={[frameIndex]}
                    min={0}
                    max={Math.max(0, frameCount - 1)}
                    step={1}
                    disabled={controlsDisabled}
                    onValueChange={(values) => setFrame(values[0] ?? 0)}
                />
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {frameCount > 0 ? frameIndex + 1 : 0} / {frameCount}
                </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="outline" size="icon-sm" title="First frame (-10)" disabled={controlsDisabled} onClick={() => step(-10)}>
                    <SkipBack />
                </Button>
                <Button variant="outline" size="icon-sm" title="Previous frame" disabled={controlsDisabled} onClick={() => step(-1)}>
                    <ChevronLeft />
                </Button>
                <Button variant="secondary" size="icon-sm" title={playback?.isPlaying ? 'Pause' : 'Play'} disabled={controlsDisabled} onClick={() => togglePlay()}>
                    {playback?.isPlaying ? <Pause /> : <Play />}
                </Button>
                <Button variant="outline" size="icon-sm" title="Next frame" disabled={controlsDisabled} onClick={() => step(1)}>
                    <ChevronRight />
                </Button>
                <Button variant="outline" size="icon-sm" title="Last frame (+10)" disabled={controlsDisabled} onClick={() => step(10)}>
                    <SkipForward />
                </Button>

                <Button
                    variant={playback?.loop ? 'secondary' : 'outline'}
                    size="icon-sm"
                    title="Loop playback"
                    disabled={controlsDisabled}
                    onClick={() => toggleLoop()}
                >
                    <Repeat />
                </Button>

                <Select
                    value={String(playback?.speed ?? 1)}
                    disabled={controlsDisabled}
                    onValueChange={(value) => setSpeed(Number.parseFloat(value))}
                >
                    <SelectTrigger size="sm" className="w-20" title="Playback speed">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" align="start">
                        {SPEEDS.map((speed) => (
                            <SelectItem key={speed} value={String(speed)}>{speed}×</SelectItem>
                        ))}
                    </SelectContent>
                </Select>

                <div className="ml-auto flex items-center gap-1.5">
                    <Button variant="outline" size="sm" title="Export current frame as PNG" disabled={isFallback || frameCount === 0} onClick={() => void exportCurrent()}>
                        <Download /> PNG
                    </Button>
                    <Button variant="outline" size="sm" title="Export all frames as ZIP" disabled={isFallback || frameCount === 0} onClick={() => void exportAll()}>
                        <FileArchive /> ZIP frames
                    </Button>
                </div>
            </div>
        </div>
    );
}
