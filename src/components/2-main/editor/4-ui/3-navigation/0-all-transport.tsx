import { useAtomValue, useSetAtom } from "jotai";
import { Slider } from "@/ui/shadcn/slider";
import { activeSequenceAtom } from "../../1-store/0-documents-atoms";
import { activePlaybackAtom, scrubFrameAtom, setPlayingAtom } from "../../1-store/1-player-atoms";
import { OnionSkinButtons } from "../2-preview/4-onion-skin/1-ui-buttons";
import { FrameTicks } from "./1-frame-ticks";
import { FrameStepButtons, PlaybackSpeedSelect, useTransportControlsDisabled } from "./2-playback-controls";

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
