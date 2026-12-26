import { memo, useMemo } from "react";
import { useAtomValue } from "jotai";
import { selectAtom } from "jotai/utils";
import { cn } from "@/utils/classnames";

import { activePlaybackAtom } from "../../1-store/1-player-atoms";

export const FrameTicks = memo(
    function FrameTicks({ frameCount, disabled }: { frameCount: number; disabled: boolean; }) {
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
    }
);

const FrameTickMark = memo(
    function FrameTickMark({ index, label, lastIndex }: { index: number; label: boolean; lastIndex: number; }) {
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
    }
);

function useIsCurrentFrame(index: number): boolean {
    const isCurrentAtom = useMemo(
        () => selectAtom(activePlaybackAtom, (playback) => (playback?.frameIndex ?? 0) === index),
        [index]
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
