import { useAtomValue, useSetAtom } from "jotai";
import { Download, FileArchive, Folder, FolderOpen, SlidersHorizontal } from "lucide-react";
import {
    Menubar,
    MenubarContent,
    MenubarItem,
    MenubarMenu,
    MenubarSeparator,
    MenubarTrigger,
} from "@/ui/shadcn/menubar";
import { doSetFilesFromPickerAtom, doSetFolderFromPickerAtom } from "@/components/4-dialogs/2-dialog-open/a-open-files-atoms";
import { isOpenOptionsDialogAtom } from "@/components/4-dialogs/8-3-options/9-types-options";
import { activeDocumentAtom, activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { exportAllFramesAtom, exportCurrentFrameAtom } from "@/components/2-main/editor/1-store/3-export-atoms";

/** Application menu bar: open, save, and options commands. */
export function AppMenu() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const openFiles = useSetAtom(doSetFilesFromPickerAtom);
    const openFolder = useSetAtom(doSetFolderFromPickerAtom);
    const exportCurrent = useSetAtom(exportCurrentFrameAtom);
    const exportAll = useSetAtom(exportAllFramesAtom);
    const setOptionsOpen = useSetAtom(isOpenOptionsDialogAtom);

    const frameCount = sequence?.frames.length ?? 0;
    const saveDisabled = !!doc?.fallbackUrl || frameCount === 0;

    return (
        <div className="shrink-0 px-2 py-0.5 bg-background border-b border-border">
            <Menubar className="p-0 h-7 bg-transparent border-0 rounded-none">
                <MenubarMenu>
                    <MenubarTrigger>File</MenubarTrigger>
                    <MenubarContent>
                        <MenubarItem onSelect={() => void openFiles()}>
                            <FolderOpen />
                            Open files…
                        </MenubarItem>
                        <MenubarItem onSelect={() => void openFolder()}>
                            <Folder />
                            Open folder…
                        </MenubarItem>
                        <MenubarSeparator />
                        <MenubarItem disabled={saveDisabled} onSelect={() => void exportCurrent()}>
                            <Download />
                            Save as PNG…
                        </MenubarItem>
                        <MenubarItem disabled={saveDisabled} onSelect={() => void exportAll()}>
                            <FileArchive />
                            Save frames as ZIP…
                        </MenubarItem>
                        <MenubarSeparator />
                        <MenubarItem onSelect={() => setOptionsOpen(true)}>
                            <SlidersHorizontal />
                            Options…
                        </MenubarItem>
                    </MenubarContent>
                </MenubarMenu>
            </Menubar>
        </div>
    );
}
