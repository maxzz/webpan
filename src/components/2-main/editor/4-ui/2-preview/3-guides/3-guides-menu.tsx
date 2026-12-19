import { type ReactNode } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Eye, EyeOff, Lock, LockOpen, X } from "lucide-react";
import { ContextMenu, ContextMenuCheckboxItem, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/ui/shadcn/context-menu";
import { type GuideAxis } from "../../../0-model/0-types";
import { RULER_SIZE } from "@/components/4-dialogs/8-3-options/preview-options/1-preview-layout";
import { activeGuidesAtom, clearGuidesAtom, deleteGuideAtom, guidePositionEditAtom, setGuideButtonsAtom, setGuidesLockedAtom, setGuidesVisibleAtom } from "./0-guides-atoms";

const GUIDE_BUTTON_CLASS = "shrink-0 text-muted-foreground bg-muted hover:text-foreground border-b border-r flex items-center justify-center";

/** Right-click menu of a guide (`target`) or of a ruler / the ruler corner (`target` null). */
export function GuidesMenuContent({ target }: { target: { axis: GuideAxis; index: number; } | null; }) {
    const guides = useAtomValue(activeGuidesAtom);
    const setLocked = useSetAtom(setGuidesLockedAtom);
    const setVisible = useSetAtom(setGuidesVisibleAtom);
    const deleteGuide = useSetAtom(deleteGuideAtom);
    const clearGuides = useSetAtom(clearGuidesAtom);
    const editPosition = useSetAtom(guidePositionEditAtom);
    const { locked, visible, horizontal, vertical } = guides;

    return (
        <ContextMenuContent>
            <ContextMenuCheckboxItem checked={visible !== false} onCheckedChange={(v) => setVisible(v === true)}>
                Show guides
            </ContextMenuCheckboxItem>
            <ContextMenuCheckboxItem checked={locked} onCheckedChange={(v) => setLocked(v === true)}>
                Lock guides
            </ContextMenuCheckboxItem>

            {target && (
                <>
                    <ContextMenuSeparator />
                    <ContextMenuItem disabled={locked} onSelect={() => editPosition(target)}>
                        Set position…
                    </ContextMenuItem>
                    <ContextMenuItem variant="destructive" disabled={locked} onSelect={() => deleteGuide(target)}>
                        Delete this guide
                    </ContextMenuItem>
                </>
            )}

            <ContextMenuSeparator />
            <ContextMenuItem disabled={locked || horizontal.length === 0} onSelect={() => clearGuides('horizontal')}>
                Clear horizontal guides
            </ContextMenuItem>
            <ContextMenuItem disabled={locked || vertical.length === 0} onSelect={() => clearGuides('vertical')}>
                Clear vertical guides
            </ContextMenuItem>
            <ContextMenuItem variant="destructive" disabled={locked || horizontal.length + vertical.length === 0} onSelect={() => clearGuides()}>
                Clear all guides
            </ContextMenuItem>
        </ContextMenuContent>
    );
}

function GuideChromeButton({ title, ariaLabel, pressed, onClick, children }: { title: string; ariaLabel: string; pressed?: boolean; onClick: () => void; children: ReactNode; }) {
    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <button
                    type="button"
                    className={GUIDE_BUTTON_CLASS}
                    style={{ width: RULER_SIZE, height: RULER_SIZE }}
                    title={title}
                    aria-label={ariaLabel}
                    aria-pressed={pressed}
                    onClick={onClick}
                >
                    {children}
                </button>
            </ContextMenuTrigger>

            <GuidesMenuContent target={null} />
        </ContextMenu>
    );
}

/** Lock toggle in the square where the two rulers meet. */
export function GuidesCornerButton() {
    const { locked } = useAtomValue(activeGuidesAtom);
    const setLocked = useSetAtom(setGuidesLockedAtom);

    return (
        <GuideChromeButton
            title={locked ? "Guides are locked. Click to unlock." : "Lock guides"}
            ariaLabel="Lock guides"
            pressed={locked}
            onClick={() => setLocked(!locked)}
        >
            {locked ? <Lock className="size-2.5" /> : <LockOpen className="size-2.5" />}
        </GuideChromeButton>
    );
}

/** Show or hide the active document's guides. */
export function GuidesVisibilityButton() {
    const { visible } = useAtomValue(activeGuidesAtom);
    const setVisible = useSetAtom(setGuidesVisibleAtom);
    const shown = visible !== false;

    return (
        <GuideChromeButton
            title={shown ? "Hide guides" : "Show guides"}
            ariaLabel="Show guides"
            pressed={shown}
            onClick={() => setVisible(!shown)}
        >
            {shown ? <Eye className="size-2.5" /> : <EyeOff className="size-2.5" />}
        </GuideChromeButton>
    );
}

/** Lock, visibility, and close strip shown above the preview while rulers are off. */
export function GuidesButtonStrip() {
    const setShowButtons = useSetAtom(setGuideButtonsAtom);

    return (
        <div className="bg-muted border-b flex" style={{ height: RULER_SIZE }}>
            <GuidesCornerButton />
            <GuidesVisibilityButton />
            <GuideChromeButton
                title="Hide guide buttons"
                ariaLabel="Hide guide buttons"
                onClick={() => setShowButtons(false)}
            >
                <X className="size-2.5" />
            </GuideChromeButton>
        </div>
    );
}
