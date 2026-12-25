import { useAtomValue } from "jotai";
import { exportFrameIndicesAtom } from "./export-state/1-export-derived-atoms";

export function Tab_Png() {
    const count = useAtomValue(exportFrameIndicesAtom).length;
    return (
        <p className="pt-2 text-muted-foreground">
            {count > 1
                ? "The frames are saved as separate PNG images in one ZIP archive, together with a JSON file listing their names and durations."
                : "The frame is saved as a PNG image."}
        </p>
    );
}
