import { useAtomValue, useSetAtom } from "jotai";
import { Download, FileArchive } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { activeDocumentAtom, activeSequenceAtom } from "../2-main/editor/1-store/0-documents-atoms";
import { exportAllFramesAtom, exportCurrentFrameAtom } from "../2-main/editor/1-store/3-export-atoms";

export function ExportButtons() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const exportCurrent = useSetAtom(exportCurrentFrameAtom);
    const exportAll = useSetAtom(exportAllFramesAtom);

    const frameCount = sequence?.frames.length ?? 0;
    const disabled = !!doc?.fallbackUrl || frameCount === 0;

    return (
        <div className="ml-auto flex items-center gap-1.5">
            <Button variant="outline" size="sm" title="Export current frame as PNG" disabled={disabled} onClick={() => void exportCurrent()}>
                <Download /> PNG
            </Button>
            <Button variant="outline" size="sm" title="Export all frames as ZIP" disabled={disabled} onClick={() => void exportAll()}>
                <FileArchive /> ZIP frames
            </Button>
        </div>
    );
}
