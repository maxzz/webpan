import { useAtom } from "jotai";
import { exportGifOptionsAtom } from "./export-state/0-export-atoms";
import { type GifDither, type GifLoopMode } from "./9-types-export";
import { ColorRow, NumberRow, type SelectItems, SelectRow, SubHeader, SwitchRow } from "./8-export-controls";

export function Tab_Gif() {
    const [options, patch] = useAtom(exportGifOptionsAtom);

    return (
        <div className="flex flex-col gap-2">
            <SubHeader>Playback</SubHeader>
            <SelectRow label="Loop" items={LOOP_ITEMS} value={options.loopMode} onChange={(loopMode) => patch({ loopMode })} />
            {options.loopMode === 'count' && (
                <NumberRow
                    label="Loop count"
                    tip="Written to the file as its loop count. Some players treat it as the number of plays, others as repeats after the first play."
                    value={options.loopCount}
                    min={1}
                    max={65535}
                    onChange={(loopCount) => patch({ loopCount })}
                />
            )}
            <SwitchRow
                label="Override frame delay"
                tip="Off: every frame keeps its own duration from the document. On: all frames use the delay below."
                checked={options.overrideDelay}
                onChange={(overrideDelay) => patch({ overrideDelay })}
            />
            {options.overrideDelay && (
                <NumberRow
                    label="Frame delay, ms"
                    tip="GIF stores delays in steps of 10 ms. Delays below 20 ms are slowed down by browsers, so 20 ms is the minimum."
                    value={options.delayMs}
                    min={20}
                    max={60000}
                    onChange={(delayMs) => patch({ delayMs })}
                />
            )}

            <SubHeader>Image</SubHeader>
            <SelectRow label="Scale" items={SCALE_ITEMS} value={options.scale} onChange={(scale) => patch({ scale })} />
            <SelectRow label="Colors" tip="Palette size of each frame. Fewer colors make a smaller file." items={COLOR_ITEMS} value={options.colors} onChange={(colors) => patch({ colors })} />
            <SelectRow
                label="Dithering"
                tip={<>
                    <div><b>Diffusion:</b> smoothest gradients, larger file.</div>
                    <div><b>Ordered:</b> regular pattern that stays still between frames.</div>
                    <div><b>None:</b> flat colors, best for pixel art.</div>
                </>}
                items={DITHER_ITEMS}
                value={options.dither}
                onChange={(dither) => patch({ dither })}
            />
            <SwitchRow
                label="Transparent background"
                tip="GIF pixels are either fully transparent or fully opaque, so soft edges become hard. Turn off to fill the background with a color."
                checked={options.transparent}
                onChange={(transparent) => patch({ transparent })}
            />
            {!options.transparent && (
                <ColorRow label="Background color" value={options.matteColor} onChange={(matteColor) => patch({ matteColor })} />
            )}
        </div>
    );
}

const LOOP_ITEMS: SelectItems<GifLoopMode> = [
    ["Forever", 'forever'],
    ["Play once", 'once'],
    ["Custom count", 'count'],
];

const SCALE_ITEMS: SelectItems<number> = [
    ["0.5x", 0.5],
    ["1x", 1],
    ["2x", 2],
    ["3x", 3],
    ["4x", 4],
];

const COLOR_ITEMS: SelectItems<number> = [256, 128, 64, 32, 16].map((n) => [String(n), n] as const);

const DITHER_ITEMS: SelectItems<GifDither> = [
    ["Diffusion", 'floyd-steinberg'],
    ["Ordered", 'ordered'],
    ["None", 'none'],
];
