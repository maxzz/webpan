import { useAtomValue, useSetAtom } from "jotai";
import { Folder, FolderOpen, X } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { classNames } from "@/utils";
import { activeDocumentIdAtom, closeDocumentAtom, documentsAtom, setActiveDocumentAtom } from "../../1-store/0-documents-atoms";
import { discardPlayback } from "../../1-store/1-player-atoms";
import { doSetFilesFromPickerAtom, doSetFolderFromPickerAtom } from "@/components/4-dialogs/2-dialog-open/a-open-files-atoms";

type OpenButtonProps = { label?: string; size?: "sm" | "default" | "lg"; variant?: "outline" | "default" | "secondary" | "ghost"; };

/** File-picker button that feeds the shared open pipeline through browser-fs-access. */
export function OpenFileButton({ label = "Open", size = "sm", variant = "outline" }: OpenButtonProps) {
    const openFiles = useSetAtom(doSetFilesFromPickerAtom);

    return (
        <Button
            variant={variant}
            size={size === "lg" ? "lg" : size === "default" ? "default" : "sm"}
            onClick={() => void openFiles()}
        >
            <FolderOpen />
            {label}
        </Button>
    );
}

/** Folder-picker button that opens every nested file through browser-fs-access. */
export function OpenFolderButton({ label = "Open folder", size = "sm", variant = "outline" }: OpenButtonProps) {
    const openFolder = useSetAtom(doSetFolderFromPickerAtom);

    return (
        <Button
            variant={variant}
            size={size === "lg" ? "lg" : size === "default" ? "default" : "sm"}
            onClick={() => void openFolder()}
        >
            <Folder />
            {label}
        </Button>
    );
}

export function TabsBar() {
    const documents = useAtomValue(documentsAtom);
    const activeId = useAtomValue(activeDocumentIdAtom);
    const setActive = useSetAtom(setActiveDocumentAtom);
    const closeDocument = useSetAtom(closeDocumentAtom);

    if (documents.length === 0) {
        return null;
    }

    return (
        <div className="shrink-0 px-2 py-1.5 bg-muted/30 border-b overflow-x-auto flex items-center gap-1">
            {documents.map((doc) => {
                const isActive = doc.id === activeId;
                return (
                    <div
                        key={doc.id}
                        className={classNames(
                            "relative group shrink-0 select-none px-2.5 h-7 max-w-56 text-xs border rounded-md flex items-center gap-1.5 cursor-pointer",
                            isActive ? "bg-background border-border shadow-xs font-medium" : "border-transparent text-muted-foreground hover:bg-muted",
                        )}
                        title={doc.title}
                        onClick={() => setActive(doc.id)}
                    >
                        <span className="truncate">{doc.title}</span>
                        <button
                            type="button"
                            aria-label={`Close ${doc.title}`}
                            className="shrink-0 size-4 hover:bg-destructive/15 hover:text-destructive rounded-sm grid place-items-center"
                            onClick={(e) => {
                                e.stopPropagation();
                                closeDocument(doc.id);
                                discardPlayback(doc.id);
                            }}
                        >
                            <X className="size-3" />
                        </button>
                    </div>
                );
            })}
            <div className="shrink-0 ml-1 flex items-center" title="Open more files">
                <OpenFileButton label="" size="sm" variant="ghost" />
                <OpenFolderButton label="" size="sm" variant="ghost" />
            </div>
        </div>
    );
}
