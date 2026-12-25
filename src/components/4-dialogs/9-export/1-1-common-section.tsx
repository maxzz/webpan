import { useAtom, useAtomValue } from "jotai";
import { exportScopeAtom } from "./export-state/0-export-atoms";
import { exportFileNameAtom } from "./export-state/1-export-derived-atoms";
import { type ExportScope } from "./9-types-export";
import { type SelectItems, SelectRow } from "./8-export-controls";
import { FrameSelection } from "./1-2-frame-selection";

/** Settings shared by all formats: which frames to export and the resulting file name. */
export function CommonSection() {
    const [scope, setScope] = useAtom(exportScopeAtom);
    const fileName = useAtomValue(exportFileNameAtom);

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4">
                <span className="shrink-0 font-medium">File name</span>
                <span className="min-w-0 text-muted-foreground truncate" title={fileName}>{fileName}</span>
            </div>

            <SelectRow label="Frames" items={SCOPE_ITEMS} value={scope} onChange={setScope} />
            {scope === 'selected' && <FrameSelection />}
        </div>
    );
}

const SCOPE_ITEMS: SelectItems<ExportScope> = [
    ["All frames", 'all'],
    ["Current frame", 'current'],
    ["Selected frames", 'selected'],
];
