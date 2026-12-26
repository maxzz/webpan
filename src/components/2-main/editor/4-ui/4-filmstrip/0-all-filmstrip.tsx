import { useAtomValue, useSetAtom } from "jotai";
import { Checkbox } from "@/ui/shadcn/checkbox";
import { ScrollArea } from "@/ui/shadcn/scroll-area";
import { activeSequenceAtom } from "../../1-store/0-documents-atoms";
import { compositedFramesAtom } from "../../1-store/1-player-atoms";
import { FilmstripThumb } from "./1-filmstrip-thumb";

export function Panel_Filmstrip() {
    const sequence = useAtomValue(activeSequenceAtom);

    if (!sequence || sequence.frames.length === 0) {
        return (
            <div className="size-full text-xs text-muted-foreground grid place-items-center">
                No frames
            </div>
        );
    }

    return (
        <div className="size-full min-h-0 flex flex-col">
            <div className="shrink-0 px-3 py-2 border-b flex items-center gap-3">
                <span className="text-xs font-semibold">
                    Frames
                </span>
                <CompositedToggle />
                <span className="ml-auto text-xs text-muted-foreground">
                    {sequence.name} · {sequence.frames.length}
                </span>
            </div>

            <ScrollArea className="min-h-0 flex-1">
                <div className="p-2 grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5">
                    {sequence.frames.map(
                        (frame, index) => (
                            <FilmstripThumb
                                key={frame.id}
                                frame={frame}
                                index={index}
                            />
                        )
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}

/** GIF-only: switch filmstrip/preview between composited frames and raw stored patches. */
function CompositedToggle() {
    const sequence = useAtomValue(activeSequenceAtom);
    const composited = useAtomValue(compositedFramesAtom);
    const setComposited = useSetAtom(compositedFramesAtom);

    const hasPatches = sequence?.frames.some((f) => f.patchCanvas) ?? false;
    if (!hasPatches) {
        return null;
    }

    return (
        <label
            className="text-xs flex items-center gap-1.5 cursor-pointer"
            title="Composited: full frames with GIF disposal/transparency applied. Uncheck: raw stored GIF patches (sub-rects)."
        >
            <Checkbox checked={composited} onCheckedChange={(value) => setComposited(value === true)} />
            <span>
                Composited
            </span>
        </label>
    );
}
