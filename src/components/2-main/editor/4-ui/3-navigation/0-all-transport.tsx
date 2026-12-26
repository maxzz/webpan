import { memo, useMemo } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { selectAtom } from "jotai/utils";
import { ChevronLeft, ChevronRight, Pause, Play, Repeat, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { Slider } from "@/ui/shadcn/slider";
import { cn } from "@/utils/classnames";
import { activeDocumentAtom, activeSequenceAtom } from "../../1-store/0-documents-atoms";
import { activePlaybackAtom, scrubFrameAtom, setPlayingAtom, setSpeedAtom, stepFrameAtom, toggleLoopAtom, togglePlayAtom } from "../../1-store/1-player-atoms";
import { OnionSkinButtons } from "../2-preview/4-onion-skin/1-ui-buttons";

export function Panel_Navigation() {
    const sequence = useAtomValue(activeSequenceAtom);
    const playback = useAtomValue(activePlaybackAtom);
    const scrubFrame = useSetAtom(scrubFrameAtom);
    const setPlaying = useSetAtom(setPlayingAtom);

    const frameCount = sequence?.frames.length ?? 0;
    const frameIndex = playback?.frameIndex ?? 0;
    const controlsDisabled = useTransportControlsDisabled();

    return (
        <div className="shrink-0 px-3 py-3 border-t flex flex-col gap-y-3">
            <div className="flex flex-col gap-1">
                <FrameTicks frameCount={frameCount} disabled={controlsDisabled} />
                <Slider
                    value={[frameIndex]}
                    min={0}
                    max={Math.max(0, frameCount - 1)}
                    step={1}
                    disabled={controlsDisabled}
                    // Pause immediately so a click on the moving thumb (which does not fire onValueChange) still stops playback.
                    onPointerDown={() => setPlaying(false)}
                    onValueChange={(values) => scrubFrame(values[0] ?? 0)}
                    trackClasses="data-horizontal:h-4 rounded-xs"
                    rangeClasses="bg-primary/40"
                    thumbClasses="rounded-xs w-2 h-5"
                />
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] gap-x-2 items-center">
                <div className="justify-self-start">
                    <OnionSkinButtons />
                </div>

                <div className="flex gap-1.5 items-center">
                    <FrameStepButtons />
                    <PlaybackSpeedSelect />
                </div>

                <span className="shrink-0 text-xs tabular-nums text-muted-foreground justify-self-end">
                    {frameCount > 0 ? frameIndex + 1 : 0} / {frameCount}
                </span>
            </div>
        </div>
    );
}

//---------------------------------------------------------------------------

const FrameTicks = memo(function FrameTicks({ frameCount, disabled }: { frameCount: number; disabled: boolean; }) {
    const ticks = useMemo(() => buildFrameTicks(frameCount), [frameCount]);
    if (frameCount <= 1) {
        return null;
    }

    const lastIndex = frameCount - 1;

    return (
        // px-1.5 matches half the slider thumb width: Radix keeps the thumb center inset by that amount at both ends.
        <div className={cn("relative px-1.5 h-5 select-none pointer-events-none", disabled && "opacity-50")}>
            <div className="relative h-full">
                {ticks.map(
                    ({ index, label }) => (
                        <FrameTickMark key={index} index={index} label={label} lastIndex={lastIndex} />
                    )
                )}
            </div>
        </div>
    );
});

const FrameTickMark = memo(function FrameTickMark({ index, label, lastIndex }: { index: number; label: boolean; lastIndex: number; }) {
    const isCurrent = useIsCurrentFrame(index);

    return (
        <div className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center" style={{ left: `${(index / lastIndex) * 100}%` }}>
            {label && (
                <span className={cn("text-[10px] leading-3 tabular-nums", isCurrent ? "text-foreground" : "text-muted-foreground")}>
                    {index + 1}
                </span>
            )}
            <div className={cn("w-px", label ? "h-1.5" : "h-1", isCurrent ? "bg-primary" : "bg-muted-foreground/50")} />
        </div>
    );
});

function useIsCurrentFrame(index: number): boolean {
    const isCurrentAtom = useMemo(
        () => selectAtom(activePlaybackAtom, (playback) => (playback?.frameIndex ?? 0) === index),
        [index],
    );
    return useAtomValue(isCurrentAtom);
}

type FrameTick = { index: number; label: boolean; };

function buildFrameTicks(frameCount: number): FrameTick[] {
    if (frameCount <= 1) {
        return [];
    }

    const lastIndex = frameCount - 1;
    const labelStep = niceStep(frameCount / MAX_TICK_LABELS);
    const minorStep = frameCount <= MAX_MINOR_TICKS ? 1 : niceStep(frameCount / MAX_MINOR_TICKS);

    const ticks: FrameTick[] = [{ index: 0, label: true }];
    for (let frameNumber = minorStep; frameNumber <= frameCount; frameNumber += minorStep) {
        const index = frameNumber - 1;
        if (index === 0) {
            continue;
        }
        const label = frameNumber % labelStep === 0 && lastIndex - index >= labelStep / 2;
        ticks.push({ index, label });
    }

    const last = ticks[ticks.length - 1];
    if (last.index === lastIndex) {
        last.label = true;
    } else {
        ticks.push({ index: lastIndex, label: true });
    }

    return ticks;
}

/** Rounds up to the nearest 1, 2, 5 × 10^n. */
function niceStep(raw: number): number {
    if (raw <= 1) {
        return 1;
    }
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const normalized = raw / magnitude;
    const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return factor * magnitude;
}

const MAX_TICK_LABELS = 10;
const MAX_MINOR_TICKS = 100;

//---------------------------------------------------------------------------

function FrameStepButtons() {
    const playback = useAtomValue(activePlaybackAtom);
    const togglePlay = useSetAtom(togglePlayAtom);
    const step = useSetAtom(stepFrameAtom);
    const toggleLoop = useSetAtom(toggleLoopAtom);
    const controlsDisabled = useTransportControlsDisabled();

    return (
        <>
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
        </>
    );
}

function useTransportControlsDisabled() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const frameCount = sequence?.frames.length ?? 0;
    return !!doc?.fallbackUrl || frameCount <= 1;
}

//---------------------------------------------------------------------------

function PlaybackSpeedSelect() {
    const playback = useAtomValue(activePlaybackAtom);
    const setSpeed = useSetAtom(setSpeedAtom);
    const controlsDisabled = useTransportControlsDisabled();

    return (
        <Select value={String(playback?.speed ?? 1)} onValueChange={(value) => setSpeed(Number.parseFloat(value))} disabled={controlsDisabled}>
            <SelectTrigger size="sm" className="w-20" title="Playback speed">
                <SelectValue />
            </SelectTrigger>

            <SelectContent position="popper" align="start">
                {SPEEDS.map(
                    (speed) => (
                        <SelectItem key={speed} value={String(speed)}>{speed}×</SelectItem>
                    )
                )}
            </SelectContent>
        </Select>
    );
}

const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4];

//---------------------------------------------------------------------------
