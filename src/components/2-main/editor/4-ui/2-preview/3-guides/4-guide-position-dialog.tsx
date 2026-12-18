import { useId } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Button } from "@/ui/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/shadcn/dialog";
import { Input } from "@/ui/shadcn/input";
import { Label } from "@/ui/shadcn/label";
import { activeGuidesAtom, guidePositionEditAtom, moveGuideAtom } from "./0-guides-atoms";

/** "Set position…" from the guide menu: type an exact position in image pixels. */
export function GuidePositionDialog() {
    const target = useAtomValue(guidePositionEditAtom);
    const setTarget = useSetAtom(guidePositionEditAtom);
    const guides = useAtomValue(activeGuidesAtom);
    const moveGuide = useSetAtom(moveGuideAtom);
    const id = useId();

    const current = target ? guides[target.axis][target.index] : undefined;
    const isOpen = !!target && current !== undefined;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) setTarget(null); }}>
            <DialogContent className="p-0! max-w-xs! gap-0!">
                <DialogHeader className="px-4 py-3 text-left border-b gap-0">
                    <DialogTitle className="text-sm">
                        Guide position
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        Position of the guide in image pixels.
                    </DialogDescription>
                </DialogHeader>

                {isOpen && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const raw = String(new FormData(e.currentTarget).get("pos") ?? "").trim();
                            const value = Number(raw);
                            if (raw !== "" && Number.isFinite(value)) {
                                moveGuide({ ...target, pos: Math.round(value) });
                            }
                            setTarget(null);
                        }}
                    >
                        <div className="px-4 py-4 text-xs flex items-center gap-2">
                            <Label htmlFor={id} className="font-normal">
                                {target.axis === 'horizontal' ? "Y (image px)" : "X (image px)"}
                            </Label>
                            <Input id={id} name="pos" type="number" step={1} defaultValue={current} autoFocus className="h-7 w-24" />
                        </div>

                        <DialogFooter className="px-4 py-3 border-t flex-row justify-end gap-1">
                            <Button size="sm" type="submit">
                                OK
                            </Button>
                            <Button variant="outline" size="sm" type="button" onClick={() => setTarget(null)}>
                                Cancel
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
