import { useAtomValue, useSetAtom } from "jotai";
import { Lock, LockOpen } from "lucide-react";
import { ContextMenu, ContextMenuCheckboxItem, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/ui/shadcn/context-menu";
import { type GuideAxis } from "../../../0-model/0-types";
import { activeGuidesAtom, clearGuidesAtom, deleteGuideAtom, guidePositionEditAtom, setGuidesLockedAtom } from "./0-guides-atoms";

/** Right-click menu of a guide (`target`) or of a ruler / the ruler corner (`target` null). */
export function GuidesMenuContent({ target }: { target: { axis: GuideAxis; index: number; } | null; }) {
    const guides = useAtomValue(activeGuidesAtom);
    const setLocked = useSetAtom(setGuidesLockedAtom);
    const deleteGuide = useSetAtom(deleteGuideAtom);
    const clearGuides = useSetAtom(clearGuidesAtom);
    const editPosition = useSetAtom(guidePositionEditAtom);
    const { locked, horizontal, vertical } = guides;

    return (
        <ContextMenuContent>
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

/** Lock toggle in the square where the two rulers meet. */
export function GuidesCornerButton() {
    const { locked } = useAtomValue(activeGuidesAtom);
    const setLocked = useSetAtom(setGuidesLockedAtom);

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <button
                    type="button"
                    className="text-muted-foreground bg-muted hover:text-foreground border-b border-r flex items-center justify-center"
                    title={locked ? "Guides are locked. Click to unlock." : "Lock guides"}
                    aria-label="Lock guides"
                    aria-pressed={locked}
                    onClick={() => setLocked(!locked)}
                >
                    {locked ? <Lock className="size-2.5" /> : <LockOpen className="size-2.5" />}
                </button>
            </ContextMenuTrigger>

            <GuidesMenuContent target={null} />
        </ContextMenu>
    );
}
