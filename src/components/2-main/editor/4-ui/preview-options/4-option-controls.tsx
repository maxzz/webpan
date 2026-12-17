import { useId } from "react";
import { useSnapshot } from "valtio";
import { OptionLabel } from "@/components/4-dialogs/8-3-options/8-option-label";
import { Switch } from "@/ui/shadcn/switch";
import { previewViewSettings } from "./0-preview-view-settings";

export function DarkBackgroundSwitch() {
    const { darkBackground } = useSnapshot(previewViewSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Fill the area around the frame in Preview with a solid dark color instead of the checkerboard.">
                Dark background
            </OptionLabel>
            <Switch id={id} checked={darkBackground} onCheckedChange={(v) => { previewViewSettings.darkBackground = v; }} />
        </div>
    );
}

export function CheckerboardSwitch() {
    const { checkerboard } = useSnapshot(previewViewSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Show a checkerboard behind the frame. When off, the custom frame color below is used.">
                Checkerboard behind frame
            </OptionLabel>
            <Switch id={id} checked={checkerboard} onCheckedChange={(v) => { previewViewSettings.checkerboard = v; }} />
        </div>
    );
}

export function FrameColorRow() {
    const { frameColor } = useSnapshot(previewViewSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Background color behind the frame, used when the checkerboard is off.">
                Custom frame color
            </OptionLabel>
            <input
                id={id}
                type="color"
                value={frameColor}
                onChange={(e) => { previewViewSettings.frameColor = e.target.value; }}
                className="h-7 w-12 p-0.5 rounded border bg-transparent cursor-pointer"
            />
        </div>
    );
}

export function ShowRulersSwitch() {
    const { showRulers } = useSnapshot(previewViewSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Show rulers along the left and top edges of the preview area, in image pixels.">
                Show rulers
            </OptionLabel>
            <Switch id={id} checked={showRulers} onCheckedChange={(v) => { previewViewSettings.showRulers = v; }} />
        </div>
    );
}
