import { useAtomValue, useSetAtom } from "jotai";
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { activeDocumentAtom, activeSequenceAtom } from "../../1-store/0-documents-atoms";
import { activePlaybackAtom, setSpeedAtom, stepFrameAtom, toggleLoopAtom, togglePlayAtom } from "../../1-store/1-player-atoms";
import { IconReplay } from "@/ui/icons/normal";

export function FrameStepButtons() {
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
                <IconReplay className="size-5 stroke-[1px]" />
            </Button>
        </>
    );
}

export function useTransportControlsDisabled() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const frameCount = sequence?.frames.length ?? 0;
    return !!doc?.fallbackUrl || frameCount <= 1;
}

//---------------------------------------------------------------------------

export function PlaybackSpeedSelect() {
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
