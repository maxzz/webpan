import { useAtomValue } from "jotai";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/ui/shadcn/resizable";
import { hasDocumentsAtom } from "../../1-store/0-documents-atoms";
import { playerTickerAtom } from "../../1-store/1-player-atoms";
import { restoreDocumentsAtom } from "../../1-store/5-restore";
import { OpenConfirmDialog } from "@/components/4-dialogs/2-dialog-open/0-open-confirm-dialog";
import { TabsBar } from "../1-tabs-bar/0-all-tabs-bar";
import { Panel_Preview } from "../2-preview/0-view/0-all-preview";
import { guidesShortcutsAtom } from "../2-preview/3-guides/5-guides-shortcuts";
import { onionSkinShortcutsAtom } from "../2-preview/4-onion-skin/a-1-onion-skin-shortcuts";
import { Panel_Navigation } from "../3-navigation/0-all-transport";
import { Panel_Filmstrip } from "../4-filmstrip/0-all-filmstrip";
import { EmptyState } from "../5-empty-state/0-all-empty-state";

/**
 * Editor root: the core of the application's UI.
 * Subscribing to restoreDocumentsAtom/playerTickerAtom/guidesShortcutsAtom/onionSkinShortcutsAtom mounts the
 * IndexedDB restore, the rAF playback ticker, the guide undo keys and the onion skin O key (all atom onMounts).
 */
export function Editor() {
    useAtomValue(restoreDocumentsAtom);
    useAtomValue(playerTickerAtom);
    useAtomValue(guidesShortcutsAtom);
    useAtomValue(onionSkinShortcutsAtom);
    const hasDocuments = useAtomValue(hasDocumentsAtom);

    return (
        <div className="size-full min-h-0 text-xs bg-background flex flex-col">
            <TabsBar />

            {hasDocuments
                ? (
                    <ResizablePanelGroup orientation="horizontal" defaultLayout={{ preview: 68, filmstrip: 32 }} className="min-h-0 flex-1">

                        <ResizablePanel id="preview" minSize={35}>
                            <div className="size-full min-h-0 flex flex-col">
                                <div className="min-h-0 flex-1">
                                    <Panel_Preview />
                                </div>

                                <Panel_Navigation />
                            </div>
                        </ResizablePanel>

                        <ResizableHandle withHandle />

                        <ResizablePanel id="filmstrip" minSize={18}>
                            <Panel_Filmstrip />
                        </ResizablePanel>

                    </ResizablePanelGroup>
                ) : (
                    <EmptyState />
                )
            }

            <OpenConfirmDialog />
        </div>
    );
}
