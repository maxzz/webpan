import { useId, type ReactNode } from "react";
import { useSnapshot } from "valtio";
import { appSettings } from "@/store/1-ui-settings";
import { Switch } from "@/ui/shadcn/switch";
import { OptionLabel } from "./8-option-label";
import { CheckerboardSwitch, DarkBackgroundSwitch, FrameColorRow, ShowRulersSwitch } from "./preview-options/4-option-controls";
import { GuideColorRow, GuidesSpanRow, LockGuidesSwitch, ShowGuideButtonsSwitch, ShowGuidesSwitch } from "@/components/2-main/editor/4-ui/2-preview/3-guides/6-guide-option-controls";

export function Tab_Preview() {
    return (
        <div className="flex flex-col gap-2">
            <SubHeader>Canvas frame</SubHeader>
            <ShowFrameBorderSwitch />

            <SubHeader>Background</SubHeader>
            <DarkBackgroundSwitch />

            <SubHeader>Frame backdrop</SubHeader>
            <CheckerboardSwitch />
            <FrameColorRow />

            <SubHeader>Rulers</SubHeader>
            <ShowRulersSwitch />

            <SubHeader>Guides</SubHeader>
            <ShowGuidesSwitch />
            <ShowGuideButtonsSwitch />
            <LockGuidesSwitch />
            <GuideColorRow />
            <GuidesSpanRow />
        </div>
    );
}

function SubHeader({ children }: { children: ReactNode; }) {
    return (
        <div className="pt-2 text-muted-foreground border-b">
            {children}
        </div>
    );
}

//---------------------------------------------------------------------------

function ShowFrameBorderSwitch() {
    const { showFrameBorder } = useSnapshot(appSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel
                htmlFor={id}
                tip="Outline the displayed frame in Preview with a dotted border that hugs the logical frame, including transparent margins. The same setting is toggled by the Frame button in the status bar."
            >
                Show frame border
            </OptionLabel>

            <Switch id={id} checked={showFrameBorder} onCheckedChange={(v) => { appSettings.showFrameBorder = v; }} />
        </div>
    );
}
