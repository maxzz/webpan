import { useAtomValue, useSetAtom } from "jotai";
import { Button } from "@/ui/shadcn/button";
import { Checkbox } from "@/ui/shadcn/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/shadcn/dialog";
import { Input } from "@/ui/shadcn/input";
import { Label } from "@/ui/shadcn/label";
import { RadioGroup, RadioGroupItem } from "@/ui/shadcn/radio-group";
import { type GroupingMode } from "../0-model/0-types";
import { cancelOpenAtom, confirmOpenAtom, pendingOpenAtom, updatePendingOpenAtom, type StillsInterpretation } from "../1-store/2-open-files-atoms";

/**
 * Atom-driven open confirmation: shown whenever buildPendingOpen found a
 * decision to make (sequence vs tabs, sprite-grid confirmation, Pixi
 * grouping). New-tab vs replace is not a field here — it is chosen by the
 * footer buttons ("Open" replaces, "Open in a new tab" adds tabs), the
 * latter only shown when a document is already open. All other choices
 * live in pendingOpenAtom.
 */
export function OpenConfirmDialog() {
    const pending = useAtomValue(pendingOpenAtom);
    const update = useSetAtom(updatePendingOpenAtom);
    const confirm = useSetAtom(confirmOpenAtom);
    const cancel = useSetAtom(cancelOpenAtom);

    const isOpen = pending !== null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) cancel(); }}>
            <DialogContent className="p-0! max-w-md! gap-0!">
                <DialogHeader className="px-4 py-3 text-left border-b gap-0">
                    <DialogTitle className="text-sm">Open file(s)</DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                        Confirm how the selected file(s) should be opened.
                    </DialogDescription>
                </DialogHeader>

                {pending && (
                    <div className="px-4 py-4 max-h-[70vh] overflow-y-auto flex flex-col gap-4">
                        <PendingSummary />

                        {pending.needsDestination && (
                            <p className="text-xs text-muted-foreground">
                                A document is already open — “Open” will replace the current document, or use “Open in a new tab” to keep it.
                            </p>
                        )}

                        {pending.needsStillsChoice && (
                            <fieldset className="flex flex-col gap-2">
                                <legend className="text-xs font-semibold">Same-size images</legend>
                                <RadioGroup
                                    value={pending.stillsInterpretation}
                                    onValueChange={(value) => update({ stillsInterpretation: value as StillsInterpretation })}
                                >
                                    <ChoiceRow id="open-stills-seq" value="sequence" title="One animation sequence" hint="Frames sorted naturally by filename, one tab." />
                                    <ChoiceRow id="open-stills-tabs" value="tabs" title="Each image its own tab" hint="Every still becomes a separate document." />
                                </RadioGroup>
                            </fieldset>
                        )}

                        {pending.needsGridConfirm && (
                            <fieldset className="flex flex-col gap-2">
                                <legend className="text-xs font-semibold">Sprite sheet grid</legend>
                                <label className="text-xs flex items-center gap-2 cursor-pointer" htmlFor="open-use-grid">
                                    <Checkbox
                                        id="open-use-grid"
                                        checked={pending.useGrid}
                                        onCheckedChange={(checked) => update({ useGrid: checked === true })}
                                    />
                                    Slice this image into a uniform grid
                                </label>
                                {pending.gridSuggestion && (
                                    <p className="text-xs text-muted-foreground">
                                        Auto-detected {pending.gridSuggestion.cols}×{pending.gridRows} grid — adjust if needed.
                                    </p>
                                )}
                                <div className="flex items-center gap-2">
                                    <Label className="text-xs" htmlFor="open-grid-cols">Columns</Label>
                                    <Input
                                        id="open-grid-cols"
                                        type="number"
                                        min={1}
                                        className="w-20"
                                        disabled={!pending.useGrid}
                                        value={pending.gridCols}
                                        onChange={(e) => update({ gridCols: Number(e.target.value) })}
                                    />
                                    <Label className="text-xs" htmlFor="open-grid-rows">Rows</Label>
                                    <Input
                                        id="open-grid-rows"
                                        type="number"
                                        min={1}
                                        className="w-20"
                                        disabled={!pending.useGrid}
                                        value={pending.gridRows}
                                        onChange={(e) => update({ gridRows: Number(e.target.value) })}
                                    />
                                </div>
                            </fieldset>
                        )}

                        {pending.needsGrouping && (
                            <fieldset className="flex flex-col gap-2">
                                <legend className="text-xs font-semibold">Pixi frame grouping</legend>
                                <RadioGroup
                                    value={pending.groupingMode}
                                    onValueChange={(value) => update({ groupingMode: value as GroupingMode })}
                                >
                                    <ChoiceRow id="open-group-a" value="A" title="A — Group by prefix" hint="walk_00, walk_01, run_00… become separate sequences (one prefix = one sequence)." />
                                    <ChoiceRow id="open-group-b" value="B" title="B — Single sorted sequence" hint="All frames in one sequence, natural-sorted by name." />
                                    <ChoiceRow id="open-group-c" value="C" title="C — JSON order" hint="Keep the exact order listed in the JSON file." />
                                </RadioGroup>
                            </fieldset>
                        )}
                    </div>
                )}

                <DialogFooter className="px-4 py-3 border-t flex-row justify-end gap-1">
                    <Button size="sm" title={pending?.needsDestination ? "Close the active tab and open here instead." : undefined} onClick={() => confirm(pending?.needsDestination ? "replace" : undefined)}>Open</Button>
                    {pending?.needsDestination && (
                        <Button variant="outline" size="sm" title="Keep the current document and add tab(s)." onClick={() => confirm("newTab")}>Open in a new tab</Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => cancel()}>Cancel</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** Summary lines for the pending open. Reads pendingOpenAtom directly, so the parent passes no props. */
function PendingSummary() {
    const pending = useAtomValue(pendingOpenAtom);
    if (!pending) {
        return null;
    }
    return (
        <ul className="pl-4 text-xs text-muted-foreground flex flex-col gap-1 list-disc">
            {pending.summary.map((line, i) => (
                <li key={i}>{line}</li>
            ))}
        </ul>
    );
}

function ChoiceRow({ id, value, title, hint }: { id: string; value: string; title: string; hint: string; }) {
    return (
        <div className="flex items-start gap-2">
            <RadioGroupItem value={value} id={id} className="mt-0.5" />
            <Label htmlFor={id} className="flex flex-col gap-0.5 cursor-pointer">
                <span className="text-xs font-medium">{title}</span>
                <span className="text-xs font-normal text-muted-foreground">{hint}</span>
            </Label>
        </div>
    );
}
