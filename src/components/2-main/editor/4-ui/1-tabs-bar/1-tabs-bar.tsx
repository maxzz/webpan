import { useRef } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { FolderOpen, X } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { classNames } from "@/utils";
import { activeDocumentIdAtom, closeDocumentAtom, documentsAtom, setActiveDocumentAtom } from "../../1-store/0-documents-atoms";
import { discardPlayback } from "../../1-store/1-player-atoms";
import { doSetFilesFromPickerAtom } from "@/components/4-dialogs/2-dialog-open/a-open-files-atoms";

/** Hidden file input + button that feeds the shared open pipeline. */
export function OpenFileButton({ label = "Open", size = "sm", variant = "outline" }: { label?: string; size?: "sm" | "default" | "lg"; variant?: "outline" | "default" | "secondary" | "ghost"; }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const openFiles = useSetAtom(doSetFilesFromPickerAtom);

    return (
        <>
            <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                accept=".gif,.webp,.png,.jpg,.jpeg,.avif,.bmp,.json,image/gif,image/webp,image/png,image/jpeg,image/avif,image/bmp,application/json"
                onChange={(e) => {
                    const files = e.target.files ? Array.from(e.target.files) : [];
                    e.target.value = '';
                    if (files.length > 0) {
                        void openFiles(files);
                    }
                }}
            />
            <Button
                variant={variant}
                size={size === "lg" ? "lg" : size === "default" ? "default" : "sm"}
                onClick={() => inputRef.current?.click()}
            >
                <FolderOpen />
                {label}
            </Button>
        </>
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
            <div className="shrink-0 ml-1" title="Open more files">
                <OpenFileButton label="" size="sm" variant="ghost" />
            </div>
        </div>
    );
}
