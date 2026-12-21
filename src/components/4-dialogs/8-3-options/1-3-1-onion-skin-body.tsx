import { useId } from "react";
import { useSnapshot } from "valtio";
import { Checkbox } from "@/ui/shadcn/checkbox";
import { Input } from "@/ui/shadcn/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { Slider } from "@/ui/shadcn/slider";
import { OptionLabel } from "@/components/4-dialogs/8-3-options/8-option-label";
import { clampOnionCount, MAX_ONION_COUNT, onionSkinSettings, type OnionRawSource, type OnionSkinPosition } from "../../2-main/editor/4-ui/2-preview/4-onion-skin/8-onion-skin-local-storage";

export function BackwardCountRow() {
    const { backwardCount, backwardAll } = useSnapshot(onionSkinSettings);
    return (
        <CountRow
            label="Frames before"
            tip="How many earlier frames are shown by the previous-frames and both-directions buttons. All reaches back to the first frame."
            allLabel="All, to start"
            count={backwardCount}
            all={backwardAll}
            onCount={(v) => { onionSkinSettings.backwardCount = v; }}
            onAll={(v) => { onionSkinSettings.backwardAll = v; }}
        />
    );
}

export function ForwardCountRow() {
    const { forwardCount, forwardAll } = useSnapshot(onionSkinSettings);
    return (
        <CountRow
            label="Frames after"
            tip="How many later frames are shown by the next-frames and both-directions buttons. All reaches forward to the last frame."
            allLabel="All, to end"
            count={forwardCount}
            all={forwardAll}
            onCount={(v) => { onionSkinSettings.forwardCount = v; }}
            onAll={(v) => { onionSkinSettings.forwardAll = v; }}
        />
    );
}

function CountRow({ label, tip, allLabel, count, all, onCount, onAll }: {
    label: string; tip: string; allLabel: string; count: number; all: boolean; onCount: (value: number) => void; onAll: (value: boolean) => void;
}) {
    const id = useId();
    const allId = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip={tip}>
                {label}
            </OptionLabel>

            <div className="flex items-center gap-3">
                <Input
                    id={id}
                    type="number"
                    min={1}
                    max={MAX_ONION_COUNT}
                    step={1}
                    value={count}
                    disabled={all}
                    onChange={(e) => onCount(clampOnionCount(e.target.valueAsNumber))}
                    className="w-16 h-7"
                />
                <label htmlFor={allId} className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox id={allId} checked={all} onCheckedChange={(v) => onAll(v === true)} />
                    <span>{allLabel}</span>
                </label>
            </div>
        </div>
    );
}

export function MaxOpacityRow() {
    const { maxOpacity } = useSnapshot(onionSkinSettings);
    const id = useId();
    const percent = Math.round(maxOpacity * 100);

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Opacity of the skin nearest to the current frame. Further skins fade evenly towards transparent.">
                Nearest skin opacity
            </OptionLabel>

            <div className="w-48 flex items-center gap-3">
                <Slider
                    id={id}
                    value={[percent]}
                    min={5}
                    max={100}
                    step={5}
                    onValueChange={(values) => { onionSkinSettings.maxOpacity = (values[0] ?? 50) / 100; }}
                />
                <span className="w-9 text-right tabular-nums">{percent}%</span>
            </div>
        </div>
    );
}

export function PastColorRow() {
    const { pastColor } = useSnapshot(onionSkinSettings);
    return <ColorRow label="Earlier frames tint" tip="Color that earlier (previous) frames are tinted with." value={pastColor} onChange={(v) => { onionSkinSettings.pastColor = v; }} />;
}

export function FutureColorRow() {
    const { futureColor } = useSnapshot(onionSkinSettings);
    return <ColorRow label="Later frames tint" tip="Color that later (next) frames are tinted with." value={futureColor} onChange={(v) => { onionSkinSettings.futureColor = v; }} />;
}

function ColorRow({ label, tip, value, onChange }: { label: string; tip: string; value: string; onChange: (value: string) => void; }) {
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip={tip}>
                {label}
            </OptionLabel>
            <input
                id={id}
                type="color"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="p-0.5 h-7 w-12 bg-transparent border rounded cursor-pointer"
            />
        </div>
    );
}

export function SkinPositionRow() {
    const { position } = useSnapshot(onionSkinSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Draw the current frame on top of the skins, or let the skins cover it. Composited GIF frames are usually opaque, so skins behind them are only visible through transparent areas.">
                Skins position
            </OptionLabel>
            <Select value={position} onValueChange={(value) => { onionSkinSettings.position = value as OnionSkinPosition; }}>
                <SelectTrigger id={id} size="sm" className="min-w-44">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                    <SelectItem value="behind">Behind current frame</SelectItem>
                    <SelectItem value="front">In front of current frame</SelectItem>
                </SelectContent>
            </Select>
        </div>
    );
}

export function RawSourceRow() {
    const { rawSource } = useSnapshot(onionSkinSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="When the Frames panel shows raw GIF patches (Composited unchecked): draw skins from the full composited frames, or from the raw patches placed at their GIF offsets.">
                Skins in raw-patch view
            </OptionLabel>
            <Select value={rawSource} onValueChange={(value) => { onionSkinSettings.rawSource = value as OnionRawSource; }}>
                <SelectTrigger id={id} size="sm" className="min-w-44">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                    <SelectItem value="composited">Composited frames</SelectItem>
                    <SelectItem value="raw">Raw patches</SelectItem>
                </SelectContent>
            </Select>
        </div>
    );
}
