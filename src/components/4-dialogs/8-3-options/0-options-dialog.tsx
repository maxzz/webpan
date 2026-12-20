import { type ComponentType, useState } from "react";
import { useAtom } from "jotai";
import { TabSelect } from "@/ui/local-ui/5-tab-select";
import { TooltipProvider } from "@/ui/shadcn/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/shadcn/dialog";
import { isOpenOptionsDialogAtom } from "./9-types-options";
import { Tab_General } from "./1-1-tab-general";
import { Tab_Preview } from "./1-2-tab-preview";
import { Tab_OnionSkin } from "./1-3-0-tab-onion-skin";

export function OptionsDialog() {
    const [isOpen, setIsOpen] = useAtom(isOpenOptionsDialogAtom);
    const [tabId, setTabId] = useState<OptionsTabId>(optionsTabs[0].id);

    const activeTab = optionsTabs.find((item) => item.id === tabId) ?? optionsTabs[0];
    const Panel = activeTab.Panel;

    return (
        <TooltipProvider>
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogContent className="p-0! max-w-none! w-[min(40rem,calc(100vw-2rem))]! h-[min(28rem,calc(100vh-4rem))] text-xs overflow-hidden flex flex-col gap-0">
                    <DialogHeader className="px-4 py-3 text-left border-b gap-0">
                        <DialogTitle className="text-sm">
                            Options
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            Application settings
                        </DialogDescription>
                    </DialogHeader>

                    <div className="min-h-0 flex flex-1 gap-0 overflow-hidden">
                        <TabSelect<OptionsTabId>
                            className="shrink-0 min-h-0 w-44 bg-muted/30 border-r overflow-y-auto"
                            items={optionsTabs.map((item) => ({ value: item.id, label: item.label }))}
                            orientation="vertical"
                            value={activeTab.id}
                            onValueChange={setTabId}
                            aria-label="Options"
                        />

                        <div className="min-w-0 min-h-0 flex-1 overflow-y-auto px-4 py-3">
                            <Panel />
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </TooltipProvider>
    );
}

type OptionsTabId = 'general' | 'preview' | 'onion';

const optionsTabs: { id: OptionsTabId; label: string; Panel: ComponentType; }[] = [
    { id: 'general', label: 'General', /*   */ Panel: Tab_General },
    { id: 'preview', label: 'Preview', /*   */ Panel: Tab_Preview },
    { id: 'onion', label: 'Onion skin', /**/ Panel: Tab_OnionSkin },
];
