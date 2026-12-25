import { useAtom } from "jotai";
import { exportSpriteOptionsAtom, exportWebpOptionsAtom } from "./export-state/0-export-atoms";
import { EXPORT_LIMITS, type SpriteGridMode, type StillFormat, type WebpMode, type WebpQuality } from "./9-types-export";
import { NumberRow, type SelectItems, SelectRow, SubHeader, SwitchRow } from "./8-export-controls";

export function Tab_Webp() {
    const [{ mode, stillFormat, quality }, patch] = useAtom(exportWebpOptionsAtom);
    const isWebp = mode === 'animation' || stillFormat === 'webp';

    return (
        <div className="flex flex-col gap-2">
            <SubHeader>Output</SubHeader>
            <SelectRow
                label="Save as"
                tip={<>
                    <div><b>Animation:</b> one animated WebP with the document's frame durations and loop count.</div>
                    <div><b>Sprite:</b> all frames on one sheet.</div>
                    <div><b>Separate frames:</b> one image per frame, in a ZIP archive when there are several.</div>
                </>}
                items={MODE_ITEMS}
                value={mode}
                onChange={(next) => patch({ mode: next })}
            />
            {mode !== 'animation' && (
                <SelectRow label="Image format" items={STILL_ITEMS} value={stillFormat} onChange={(next) => patch({ stillFormat: next })} />
            )}
            {isWebp && (
                <SelectRow<WebpQuality> label="Quality" items={QUALITY_ITEMS} value={quality} onChange={(next) => patch({ quality: next })} />
            )}

            {mode === 'sprite' && <SpriteSection />}
        </div>
    );
}

function SpriteSection() {
    const [{ gridMode, count, padding, spacing, saveJson }, patch] = useAtom(exportSpriteOptionsAtom);

    return (<>
        <SwitchRow
            label="Save JSON file"
            tip="Saves a ZIP archive with the sprite and a JSON file listing the position, name and duration (ms) of every frame. The JSON uses the TexturePacker (JSON Hash) format, which PixiJS and many other libraries can load."
            checked={saveJson}
            onChange={(next) => patch({ saveJson: next })}
        />

        <SubHeader>Sprite layout</SubHeader>
        <SelectRow label="Grid" items={GRID_ITEMS} value={gridMode} onChange={(next) => patch({ gridMode: next })} />
        {gridMode !== 'auto' && (
            <NumberRow label={gridMode === 'columns' ? "Columns" : "Rows"} value={count} {...EXPORT_LIMITS.gridCount} onChange={(next) => patch({ count: next })} />
        )}
        <NumberRow label="Padding, px" tip="Empty space around the whole sheet." value={padding} {...EXPORT_LIMITS.gap} onChange={(next) => patch({ padding: next })} />
        <NumberRow label="Spacing, px" tip="Empty space between neighboring frames." value={spacing} {...EXPORT_LIMITS.gap} onChange={(next) => patch({ spacing: next })} />
    </>);
}

const MODE_ITEMS: SelectItems<WebpMode> = [
    ["Animation", 'animation'],
    ["Sprite", 'sprite'],
    ["Separate frames", 'frames'],
];

const STILL_ITEMS: SelectItems<StillFormat> = [
    ["WebP", 'webp'],
    ["PNG", 'png'],
];

const QUALITY_ITEMS: SelectItems<WebpQuality> = [
    ["Lossless", 'lossless'],
    ["High (90)", 90],
    ["Medium (75)", 75],
    ["Low (50)", 50],
];

const GRID_ITEMS: SelectItems<SpriteGridMode> = [
    ["Automatic", 'auto'],
    ["Set columns", 'columns'],
    ["Set rows", 'rows'],
];
