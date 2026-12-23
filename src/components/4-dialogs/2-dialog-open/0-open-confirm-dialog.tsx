import { useAtomValue, useSetAtom } from "jotai";
import { Button } from "@/ui/shadcn/button";
import { Checkbox } from "@/ui/shadcn/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/shadcn/dialog";
import { Input } from "@/ui/shadcn/input";
import { Label } from "@/ui/shadcn/label";
import { RadioGroup, RadioGroupItem } from "@/ui/shadcn/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { type GroupingMode } from "@/components/2-main/editor/0-model/0-types";
import { cancelOpenAtom, confirmOpenAtom, pendingOpenAtom, updatePendingOpenAtom, type StillsInterpretation } from "./a-open-files-atoms";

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
    const confirm = useSetAtom(confirmOpenAtom);
    const cancel = useSetAtom(cancelOpenAtom);

    const isOpen = pending !== null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) cancel(); }}>
            <DialogContent className="p-0! max-w-md! gap-0!">
                <DialogHeader className="px-4 py-3 text-left border-b gap-0">
                    <DialogTitle className="text-sm">
                        Open
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground sr-only">
                        Confirm how the selected file(s) should be opened.
                    </DialogDescription>
                </DialogHeader>

                {pending && (
                    <div className="px-4 py-4 min-h-48 max-h-[70vh] text-xs overflow-y-auto flex flex-col gap-4">
                        <OpenMultipleFiles />
                        <GridConfirm />
                        <GroupingChoice />
                        <PendingSummary />
                    </div>
                )}

                <DialogFooter className="px-4 py-3 border-t flex-row justify-end gap-1">
                    <Button size="sm" title={pending?.needsDestination ? "Close the active tab and open here instead." : undefined} onClick={() => confirm(pending?.needsDestination ? "replace" : undefined)}>
                        {pending?.needsDestination ? "Replace" : "Open"}
                    </Button>
                    {pending?.needsDestination && (
                        <Button variant="outline" size="sm" title="Keep the current document and add tab(s)." onClick={() => confirm("newTab")}>
                            New tab
                        </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => cancel()}>
                        Cancel
                    </Button>
                </DialogFooter>

            </DialogContent>
        </Dialog>
    );
}

/** Same-size stills interpretation. Reads/updates pendingOpenAtom directly, so the parent passes no props. */
function OpenMultipleFiles() {
    const pending = useAtomValue(pendingOpenAtom);
    const update = useSetAtom(updatePendingOpenAtom);
    if (!pending?.needsStillsChoice) {
        return null;
    }
    return (
        <fieldset className="flex-1 flex flex-col gap-2">
            <legend className="text-xs font-semibold">
                Same-size images
            </legend>

            <RadioGroup value={pending.stillsInterpretation} onValueChange={(value) => update({ stillsInterpretation: value as StillsInterpretation })}>
                <ChoiceRow title="One animation sequence" hint="Frames sorted naturally by filename, one tab." value="sequence" id="open-stills-seq" />
                <ChoiceRow title="Each image its own tab" hint="Every still becomes a separate document." value="tabs" id="open-stills-tabs" />
            </RadioGroup>
        </fieldset>
    );
}

/** Sprite-sheet grid confirmation. Reads/updates pendingOpenAtom directly, so the parent passes no props. */
function GridConfirm() {
    const pending = useAtomValue(pendingOpenAtom);
    const update = useSetAtom(updatePendingOpenAtom);
    if (!pending?.needsGridConfirm) {
        return null;
    }
    return (
        <fieldset className="flex-1 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Label className="h-7 flex items-center gap-1.5 cursor-pointer">
                <Checkbox checked={pending.useGrid} onCheckedChange={(checked) => update({ useGrid: checked === true })} />
                Open as grid
            </Label>

            {pending.useGrid && (
                <>
                    <GridLayoutSelect />
                    <div className="flex items-center gap-2">
                        <Label className="font-normal gap-1.5">
                            Cols
                            <Input
                                className="h-7 w-12"
                                type="number"
                                min={1}
                                disabled={!pending.useGrid}
                                value={pending.gridCols}
                                onChange={(e) => update({ gridCols: Number(e.target.value) })}
                            />
                        </Label>
                        <Label className="font-normal gap-1.5">
                            Rows
                            <Input
                                className="h-7 w-12"
                                type="number"
                                min={1}
                                disabled={!pending.useGrid}
                                value={pending.gridRows}
                                onChange={(e) => update({ gridRows: Number(e.target.value) })}
                            />
                        </Label>
                    </div>
                </>
            )}
        </fieldset>
    );
}

function layoutValue(cols: number, rows: number): string {
    return `${cols}x${rows}`;
}

/** Candidate layouts as a shadcn Select. A custom cols/rows pair is listed when it is not among the candidates. */
function GridLayoutSelect() {
    const pending = useAtomValue(pendingOpenAtom);
    const update = useSetAtom(updatePendingOpenAtom);
    if (!pending?.needsGridConfirm) {
        return null;
    }

    const current = layoutValue(pending.gridCols, pending.gridRows);
    const options = [...pending.gridCandidates];
    if (!options.some((g) => layoutValue(g.cols, g.rows) === current) && pending.gridCols >= 1 && pending.gridRows >= 1) {
        options.unshift({ cols: pending.gridCols, rows: pending.gridRows, score: 0 });
    }
    if (options.length === 0) {
        return null;
    }

    return (
        <Select
            value={current}
            onValueChange={(value) => {
                const [cols, rows] = value.split('x').map(Number);
                if (cols && rows) {
                    update({ useGrid: true, gridCols: cols, gridRows: rows });
                }
            }}
        >
            <SelectTrigger size="sm" className="min-w-28" aria-label="Sprite sheet layout">
                <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
                {options.map((g) => {
                    const remembered = pending.rememberedLayout?.cols === g.cols && pending.rememberedLayout?.rows === g.rows;
                    const detected = !remembered && pending.gridSuggestion?.cols === g.cols && pending.gridSuggestion?.rows === g.rows && !pending.rememberedLayout;
                    return (
                        <SelectItem key={layoutValue(g.cols, g.rows)} value={layoutValue(g.cols, g.rows)}>
                            {g.cols}×{g.rows}{remembered ? ' · last used' : detected ? ' · detected' : ''}
                        </SelectItem>
                    );
                })}
            </SelectContent>
        </Select>
    );
}

/** Pixi frame grouping. Reads/updates pendingOpenAtom directly, so the parent passes no props. */
function GroupingChoice() {
    const pending = useAtomValue(pendingOpenAtom);
    const update = useSetAtom(updatePendingOpenAtom);
    if (!pending?.needsGrouping) {
        return null;
    }
    return (
        <fieldset className="flex-1 flex flex-col gap-2">
            <legend className="text-xs font-semibold">
                Pixi frame grouping
            </legend>

            <RadioGroup value={pending.groupingMode} onValueChange={(value) => update({ groupingMode: value as GroupingMode })}>
                <ChoiceRow title="A — Group by prefix"        /**/ hint="walk_00, walk_01, run_00… become separate sequences (one prefix = one sequence)." value="A" id="open-group-a" />
                <ChoiceRow title="B — Single sorted sequence" /**/ hint="All frames in one sequence, natural-sorted by name." value="B" id="open-group-b" />
                <ChoiceRow title="C — JSON order"             /**/ hint="Keep the exact order listed in the JSON file." value="C" id="open-group-c" />
            </RadioGroup>
        </fieldset>
    );
}

/** Summary lines for the pending open. Reads pendingOpenAtom directly, so the parent passes no props. */
function PendingSummary() {
    const pending = useAtomValue(pendingOpenAtom);
    if (!pending) {
        return null;
    }
    return (
        <div className="-mx-4 -mb-4 pt-2 pb-3 px-4 border-t bg-muted flex flex-col gap-1">
            <div className="flex flex-col gap-1">
                Summary:
            </div>

            <ul className="pl-4 text-xs text-muted-foreground flex flex-col gap-1">
                {pending.summary.map(
                    (line, i) => (
                        <li key={i}>{line}</li>
                    )
                )}
            </ul>
        </div>
    );
}

//---------------------------------------------------------------------------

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
