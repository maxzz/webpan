import { useId } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { useSnapshot } from "valtio";
import { Switch } from "@/ui/shadcn/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { OptionLabel } from "@/components/4-dialogs/8-3-options/8-option-label";
import { previewViewSettings, type GuidesSpan } from "@/components/4-dialogs/8-3-options/preview-options/0-preview-view-settings";
import { activeDocumentAtom } from "../../../1-store/0-documents-atoms";
import { activeGuidesAtom, setGuideButtonsAtom, setGuidesLockedAtom, setGuidesVisibleAtom } from "./0-guides-atoms";

/** Lock is per document: acts on the active document, disabled when none is open. */
export function LockGuidesSwitch() {
    const hasDocument = !!useAtomValue(activeDocumentAtom);
    const { locked } = useAtomValue(activeGuidesAtom);
    const setLocked = useSetAtom(setGuidesLockedAtom);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Lock the guide lines of the active document so they can't be moved or removed. New guides can still be dragged out of the rulers. Also toggled by the lock icon where the rulers meet.">
                Lock guides
            </OptionLabel>
            <Switch id={id} checked={locked} disabled={!hasDocument} onCheckedChange={(v) => setLocked(v)} />
        </div>
    );
}

/** Show/hide is per document and independent of whether the rulers are visible. */
export function ShowGuidesSwitch() {
    const hasDocument = !!useAtomValue(activeDocumentAtom);
    const { visible } = useAtomValue(activeGuidesAtom);
    const setVisible = useSetAtom(setGuidesVisibleAtom);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Show the guide lines of the active document. This is independent of whether the rulers are visible. Also toggled by the eye button beside the lock.">
                Show guides
            </OptionLabel>
            <Switch id={id} checked={visible !== false} disabled={!hasDocument} onCheckedChange={(v) => setVisible(v)} />
        </div>
    );
}

/** Rulers-off strip is per document; unused while rulers are on, when lock and eye always show. */
export function ShowGuideButtonsSwitch() {
    const hasDocument = !!useAtomValue(activeDocumentAtom);
    const { showButtons } = useAtomValue(activeGuidesAtom);
    const setShowButtons = useSetAtom(setGuideButtonsAtom);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="When rulers are hidden, show a strip with the lock, show/hide, and close buttons above the preview. Close hides the strip until this option is turned back on.">
                Show guide buttons
            </OptionLabel>
            <Switch id={id} checked={!!showButtons} disabled={!hasDocument} onCheckedChange={(v) => setShowButtons(v)} />
        </div>
    );
}

export function GuideColorRow() {
    const { guideColor } = useSnapshot(previewViewSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Color of the guide lines dragged out of the rulers.">
                Guide color
            </OptionLabel>
            <input
                id={id}
                type="color"
                value={guideColor}
                onChange={(e) => { previewViewSettings.guideColor = e.target.value; }}
                className="p-0.5 h-7 w-12 bg-transparent border rounded cursor-pointer"
            />
        </div>
    );
}

export function GuidesSpanRow() {
    const { guidesSpan } = useSnapshot(previewViewSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel htmlFor={id} tip="Draw guide lines across the whole preview area, or only across the image.">
                Guides span
            </OptionLabel>
            <Select value={guidesSpan} onValueChange={(value) => { previewViewSettings.guidesSpan = value as GuidesSpan; }}>
                <SelectTrigger id={id} size="sm" className="min-w-36">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                    <SelectItem value="area">Whole preview area</SelectItem>
                    <SelectItem value="image">Image only</SelectItem>
                </SelectContent>
            </Select>
        </div>
    );
}
