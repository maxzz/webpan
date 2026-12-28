import { useDeferredValue, useId, useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Button } from "@/ui/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/shadcn/dialog";
import { Input } from "@/ui/shadcn/input";
import { Label } from "@/ui/shadcn/label";
import { isValidFramePrefix, replaceFramePrefix } from "@/components/2-main/editor/0-model/8-frame-names";
import { activeDocumentAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { framesInfoAtom, framesPrefixAtom, isOpenFramesInfoDialogAtom, setFramesPrefixAtom } from "./1-frames-info-atoms";

export function FramesInfoDialog() {
    const [isOpen, setIsOpen] = useAtom(isOpenFramesInfoDialogAtom);

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent className="p-0! max-w-none! w-[min(40rem,calc(100vw-2rem))]! h-[min(34rem,calc(100vh-4rem))] text-xs overflow-hidden flex flex-col gap-0">
                <DialogHeader className="px-4 py-3 text-left border-b gap-0">
                    <DialogTitle className="text-sm">
                        Frames
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        Names, sizes and durations of the frames in the open file
                    </DialogDescription>
                </DialogHeader>

                <FramesInfoBody />
            </DialogContent>
        </Dialog>
    );
}

/** Mounted only while the dialog is open, so an unapplied prefix is dropped on close. */
function FramesInfoBody() {
    const prefix = useAtomValue(framesPrefixAtom);
    const applyPrefix = useSetAtom(setFramesPrefixAtom);
    const setIsOpen = useSetAtom(isOpenFramesInfoDialogAtom);
    const [draft, setDraft] = useState<string | null>(null); // null = not edited
    const inputId = useId();

    const nextPrefix = draft ?? prefix;
    const isChanged = nextPrefix !== prefix;
    const isValid = isValidFramePrefix(nextPrefix);

    return (<>
        <form
            className="px-4 py-3 border-b flex items-center gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                if (isChanged && isValid) {
                    applyPrefix(nextPrefix);
                    setDraft(null);
                }
            }}
        >
            <Label className="text-xs" htmlFor={inputId}>
                Prefix for all frames
            </Label>
            <Input
                id={inputId}
                className="h-7 flex-1"
                value={nextPrefix}
                placeholder="The names share no prefix; type one to add it"
                aria-invalid={isChanged && !isValid}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setDraft(e.target.value)}
            />
            <Button size="sm" type="submit" disabled={!isChanged || !isValid}>Rename</Button>
        </form>

        <FramesTable prefix={prefix} nextPrefix={isValid ? nextPrefix : prefix} />

        <div className="px-4 py-3 border-t flex items-center gap-2">
            <span className="mr-auto min-w-0 text-muted-foreground" role="status">
                {isChanged && !isValid
                    ? "The prefix must contain at least one letter."
                    : "Exports that include a JSON file save these names and durations in it."}
            </span>
            <Button variant="outline" size="sm" type="button" onClick={() => setIsOpen(false)}>Close</Button>
        </div>
    </>);
}

/** Shows the names as they will be after the rename. */
function FramesTable({ prefix, nextPrefix }: { prefix: string; nextPrefix: string; }) {
    const doc = useAtomValue(activeDocumentAtom);
    const frames = useAtomValue(framesInfoAtom);
    const shownPrefix = useDeferredValue(nextPrefix); // Files can have thousands of frames
    const hasRects = frames.some((frame) => frame.rect);
    const totalMs = frames.reduce((sum, frame) => sum + frame.durationMs, 0);

    return (
        <div className="min-h-0 overflow-y-auto flex-1">
            <div className="px-4 py-2 text-muted-foreground truncate" title={doc?.title}>
                {doc?.title} · {frames.length} frames · {Math.round(totalMs)} ms
            </div>

            <table className="w-full text-left tabular-nums">
                <thead className="sticky top-0 text-muted-foreground bg-background">
                    <tr>
                        <th className="pl-4 pr-2 py-1 font-normal">#</th>
                        <th className="px-2 py-1 w-full font-normal">Name</th>
                        {hasRects && <th className="px-2 py-1 font-normal">Position</th>}
                        <th className="px-2 py-1 font-normal">Size</th>
                        <th className="pl-2 pr-4 py-1 font-normal">Duration</th>
                    </tr>
                </thead>
                <tbody>
                    {frames.map(
                        ({ id, name, width, height, durationMs, rect }, i) => (
                            <tr className="whitespace-nowrap border-t" key={id}>
                                <td className="pl-4 pr-2 py-1 text-muted-foreground">{i + 1}</td>
                                <td className="whitespace-normal px-2 py-1 break-all">{replaceFramePrefix(name, prefix, shownPrefix)}</td>
                                {hasRects && <td className="px-2 py-1">{rect && `${rect.x}, ${rect.y}`}</td>}
                                <td className="px-2 py-1">{width} × {height}</td>
                                <td className="pl-2 pr-4 py-1">{Math.round(durationMs)} ms</td>
                            </tr>
                        )
                    )}
                </tbody>
            </table>
        </div>
    );
}
