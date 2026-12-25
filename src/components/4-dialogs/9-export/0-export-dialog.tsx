import { type ComponentType } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { TabSelect } from "@/ui/local-ui/5-tab-select";
import { Button } from "@/ui/shadcn/button";
import { TooltipProvider } from "@/ui/shadcn/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/shadcn/dialog";
import { type ExportFormat, isOpenExportDialogAtom } from "./9-types-export";
import { exportFormatAtom } from "./export-state/0-export-atoms";
import { exportCanEmitAtom, exportProblemAtom, exportProgressAtom, exportSummaryAtom } from "./export-state/1-export-derived-atoms";
import { closeExportDialogAtom, runExportAtom } from "./export-state/2-export-run-atom";
import { CommonSection } from "./1-1-common-section";
import { Tab_Png } from "./2-1-tab-png";
import { Tab_Gif } from "./2-2-tab-gif";
import { Tab_Webp } from "./2-3-tab-webp";

export function ExportDialog() {
    const isOpen = useAtomValue(isOpenExportDialogAtom);
    const close = useSetAtom(closeExportDialogAtom);

    return (
        <TooltipProvider>
            <Dialog open={isOpen} onOpenChange={(open) => { if (!open) close(); }}>
                <DialogContent className="p-0! max-w-none! w-[min(40rem,calc(100vw-2rem))]! h-[min(34rem,calc(100vh-4rem))] text-xs overflow-hidden flex flex-col gap-0">
                    <DialogHeader className="px-4 py-3 text-left border-b gap-0">
                        <DialogTitle className="text-sm">
                            Export
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            Choose what to export from the open file and in which format
                        </DialogDescription>
                    </DialogHeader>

                    <ExportBody />
                    <ExportFooter />
                </DialogContent>
            </Dialog>
        </TooltipProvider>
    );
}

function ExportBody() {
    const [format, setFormat] = useAtom(exportFormatAtom);
    const isRunning = useAtomValue(exportProgressAtom) !== null;
    const { Panel } = formatTabs.find((item) => item.id === format) ?? formatTabs[0]!;

    return (
        <div className="min-h-0 overflow-hidden flex-1 flex" inert={isRunning}>
            <TabSelect<ExportFormat>
                className="shrink-0 min-h-0 w-32 bg-muted/30 border-r overflow-y-auto"
                items={formatTabs.map((item) => ({ value: item.id, label: item.label }))}
                orientation="vertical"
                value={format}
                onValueChange={setFormat}
                transition={tabTransition}
                aria-label="Export format"
            />

            <div className="min-w-0 min-h-0 flex-1 flex flex-col">
                <div className="px-4 py-3 min-h-0 overflow-y-auto flex-1">
                    <CommonSection />
                    <Panel />
                </div>
                <TabActions />
            </div>
        </div>
    );
}

/** Export without closing. Lives in each tab, under its settings. */
function TabActions() {
    const canEmit = useAtomValue(exportCanEmitAtom);
    const runExport = useSetAtom(runExportAtom);

    return (
        <div className="px-4 py-3 border-t flex justify-end">
            <Button variant="outline" size="sm" disabled={!canEmit} onClick={() => void runExport({ closeAfter: false })}>Export</Button>
        </div>
    );
}

function ExportFooter() {
    const problem = useAtomValue(exportProblemAtom);
    const summary = useAtomValue(exportSummaryAtom);
    const progress = useAtomValue(exportProgressAtom);
    const canEmit = useAtomValue(exportCanEmitAtom);
    const runExport = useSetAtom(runExportAtom);
    const close = useSetAtom(closeExportDialogAtom);

    return (
        <div className="px-4 py-3 border-t flex items-center gap-2">
            <span className="mr-auto min-w-0 text-muted-foreground" role="status">
                {progress !== null ? `Exporting… ${Math.round(progress * 100)}%` : problem ?? summary}
            </span>
            <Button variant="outline" size="sm" onClick={close}>Cancel</Button>
            <Button size="sm" disabled={!canEmit} onClick={() => void runExport({ closeAfter: true })}>Export and Close</Button>
        </div>
    );
}

// The options switch instantly; with the default, slower highlight the switch looks delayed.
const tabTransition = { duration: 0.1, ease: "easeOut" } as const;

const formatTabs: { id: ExportFormat; label: string; Panel: ComponentType; }[] = [
    { id: 'png', label: 'PNG', /*  */ Panel: Tab_Png },
    { id: 'gif', label: 'GIF', /*  */ Panel: Tab_Gif },
    { id: 'webp', label: 'WebP', /**/ Panel: Tab_Webp },
];
