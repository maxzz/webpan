import { useId } from "react";
import { useAtom, useAtomValue } from "jotai";
import { Input } from "@/ui/shadcn/input";
import { Label } from "@/ui/shadcn/label";
import { exportCustomNameAtom, exportScopeAtom } from "./export-state/0-export-atoms";
import { exportAutoNameAtom, exportExtensionAtom } from "./export-state/1-export-derived-atoms";
import { type ExportScope } from "./9-types-export";
import { type SelectItems, SelectRow } from "./8-export-controls";
import { FrameSelection } from "./1-2-frame-selection";

/** Settings shared by all formats: which frames to export and the resulting file name. */
export function CommonSection() {
    const [scope, setScope] = useAtom(exportScopeAtom);

    return (
        <div className="flex flex-col gap-2">
            <FileNameRow />

            <SelectRow label="Frames" items={SCOPE_ITEMS} value={scope} onChange={setScope} />
            {scope === 'selected' && <FrameSelection />}
        </div>
    );
}

/** Only the name is editable: the extension follows from the settings. An empty field means the automatic name. */
function FileNameRow() {
    const [customName, setCustomName] = useAtom(exportCustomNameAtom);
    const autoName = useAtomValue(exportAutoNameAtom);
    const extension = useAtomValue(exportExtensionAtom);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <Label className="shrink-0" htmlFor={id}>File name</Label>
            <div className="min-w-0 max-w-72 flex-1 flex items-center gap-1">
                <Input
                    id={id}
                    className="h-7"
                    value={customName ?? autoName}
                    placeholder={autoName}
                    onChange={(e) => setCustomName(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                />
                <span className="shrink-0 w-9 text-muted-foreground">{extension}</span>
            </div>
        </div>
    );
}

const SCOPE_ITEMS: SelectItems<ExportScope> = [
    ["All frames", 'all'],
    ["Current frame", 'current'],
    ["Selected frames", 'selected'],
];
