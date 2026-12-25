import { memo } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Check } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { classNames } from "@/utils";
import { type RuntimeFrame } from "@/components/2-main/editor/0-model/0-types";
import { activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { paintFrameThumbnail } from "@/components/2-main/editor/3-decode/2-frame-thumbs";
import { exportSelectedFramesAtom, selectAllExportFramesAtom, toggleExportFrameAtom } from "./export-state/0-export-atoms";

/** Filmstrip where a click on a frame adds it to the export or removes it. */
export function FrameSelection() {
    const frames = useAtomValue(activeSequenceAtom)?.frames ?? [];
    const selected = useAtomValue(exportSelectedFramesAtom);
    const toggle = useSetAtom(toggleExportFrameAtom);
    const selectAll = useSetAtom(selectAllExportFramesAtom);

    return (
        <div className="border rounded-md">
            <div className="px-2 py-1 border-b flex items-center gap-1">
                <span className="mr-auto text-muted-foreground">
                    {selected.size} of {frames.length} selected
                </span>
                <Button variant="ghost" size="xs" onClick={() => selectAll(true)}>All</Button>
                <Button variant="ghost" size="xs" onClick={() => selectAll(false)}>None</Button>
            </div>

            <div className="p-1.5 max-h-40 overflow-y-auto grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-1.5" role="group" aria-label="Frames to export">
                {frames.map(
                    (frame, index) => (
                        <SelectableFrame key={frame.id} frame={frame} index={index} checked={selected.has(index)} onToggle={toggle} />
                    )
                )}
            </div>
        </div>
    );
}

// Memoized: a toggle would otherwise repaint every thumbnail canvas.
const SelectableFrame = memo(function SelectableFrame({ frame, index, checked, onToggle }: { frame: RuntimeFrame; index: number; checked: boolean; onToggle: (index: number) => void; }) {
    return (
        <button
            className={classNames(
                "relative p-1 border rounded-md flex flex-col gap-0.5 cursor-pointer",
                checked ? "bg-primary/10 border-primary" : "hover:bg-muted border-border",
            )}
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-label={`Frame ${index + 1}`}
            title={`${frame.name} (${frame.durationMs} ms)`}
            onClick={() => onToggle(index)}
        >
            <span
                className={classNames(
                    "absolute top-1 right-1 size-3.5 border rounded-sm grid place-items-center",
                    checked ? "text-primary-foreground bg-primary border-primary" : "bg-background border-input",
                )}
            >
                {checked && <Check className="size-3" />}
            </span>

            <canvas
                ref={(node) => { if (node) paintFrameThumbnail(node, frame); }}
                className="w-full h-10 object-contain"
                width={128}
                height={80}
            />
            <span className="w-full text-[10px] text-center text-muted-foreground">
                {index + 1}
            </span>
        </button>
    );
});
