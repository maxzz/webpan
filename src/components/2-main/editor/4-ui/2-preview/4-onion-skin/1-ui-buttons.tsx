import { useId } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Button } from "@/ui/shadcn/button";
import { type OnionSkinMode } from "../../../0-model/0-types";
import { activeOnionModeAtom, onionSkinAvailableAtom, toggleOnionModeAtom } from "./a-0-onion-skin-atoms";

type OnionButtonMode = Exclude<OnionSkinMode, 'off'>;

/** Backward / Forward / Both toggles; hidden when the document has no animation frames. */
export function OnionSkinButtons() {
    const available = useAtomValue(onionSkinAvailableAtom);
    const mode = useAtomValue(activeOnionModeAtom);
    const toggle = useSetAtom(toggleOnionModeAtom);

    if (!available) {
        return null;
    }

    return (
        <div className="flex items-center gap-1.5" role="group" aria-label="Onion skin">
            {BUTTONS.map(
                ({ mode: buttonMode, title }) => {
                    const active = mode === buttonMode;
                    return (
                        <Button
                            variant={active ? 'secondary' : 'outline'}
                            size="icon-sm"
                            onClick={() => toggle(buttonMode)}
                            title={`${title} (O cycles modes)`}
                            aria-pressed={active}
                            key={buttonMode}
                        >
                            <OnionIcon mode={buttonMode} active={active} />
                        </Button>
                    );
                }
            )}
        </div>
    );
}

const BUTTONS: { mode: OnionButtonMode; title: string; }[] = [
    { mode: 'backward', title: 'Onion skin: previous frames' },
    { mode: 'both', title: 'Onion skin: previous and next frames' },
    { mode: 'forward', title: 'Onion skin: next frames' },
];

//---------------------------------------------------------------------------

/** Outlined current-frame card with shorter outlined skins on the onion side(s). */
function OnionIcon({ mode, active }: { mode: OnionButtonMode; active: boolean; }) {
    const clipId = `onion-skin-${useId().replace(/:/g, '')}`;
    const center = CENTER[mode];

    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true">
            <defs>
                <clipPath id={clipId}>
                    <path fillRule="evenodd" d={`M0 0h24v24H0z${roundedRectPath(center)}`} />
                </clipPath>
            </defs>

            <g clipPath={`url(#${clipId})`}>
                {SIDE_FRAMES[mode].map(
                    (frame) => (
                        <rect key={`${frame.x}-${frame.y}`} x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={frame.rx} />
                    )
                )}
            </g>

            <rect
                x={center.x}
                y={center.y}
                width={center.w}
                height={center.h}
                rx={center.rx}
                fill={active ? 'currentColor' : 'none'}
                fillOpacity={active ? 0.18 : undefined}
            />
        </svg>
    );
}

type FrameRect = { x: number; y: number; w: number; h: number; rx: number; };

const CENTER: Record<OnionButtonMode, FrameRect> = {
    backward: { x: 12.25, y: 6, w: 9.5, h: 12, rx: 0.85 },
    both:     { x: 7.25,  y: 6, w: 9.5, h: 12, rx: 0.85 },
    forward:  { x: 2.25,  y: 6, w: 9.5, h: 12, rx: 0.85 },
};

const SIDE_FRAMES: Record<OnionButtonMode, FrameRect[]> = {
    backward: [
        { x: 1.5,  y: 8.75, w: 6.5, h: 6.5, rx: 0.65 },
        { x: 5.75, y: 7.25, w: 7.5, h: 9.5, rx: 0.75 },
    ],
    both: [
        { x: 1.75,  y: 7.5, w: 7.25, h: 9, rx: 0.75 },
        { x: 15,    y: 7.5, w: 7.25, h: 9, rx: 0.75 },
    ],
    forward: [
        { x: 16,    y: 8.75, w: 6.5, h: 6.5, rx: 0.65 },
        { x: 10.75, y: 7.25, w: 7.5, h: 9.5, rx: 0.75 },
    ],
};

function roundedRectPath({ x, y, w, h, rx }: FrameRect): string {
    const r = Math.min(rx, w / 2, h / 2);
    return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
}

//---------------------------------------------------------------------------
