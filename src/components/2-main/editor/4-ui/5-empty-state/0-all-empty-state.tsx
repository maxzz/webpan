import { Upload } from "lucide-react";
import { OpenFileButton } from "../1-tabs-bar/0-all-tabs-bar";

export function EmptyState() {
    return (
        <div className="p-6 min-h-0 flex-1 grid place-items-center">
            <div className="max-w-md text-center flex flex-col items-center gap-3">
                <div className="size-14 bg-muted rounded-full grid place-items-center">
                    <Upload className="size-6 text-muted-foreground" />
                </div>
                <h2 className="text-base font-semibold">Drop an animation file</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                    Drop a GIF, animated WebP, a sprite sheet with its PixiJS JSON,
                    plain sprite-sheet images, or a set of same-size frames — anywhere in the window.
                </p>
                <OpenFileButton label="Open files…" size="default" variant="default" />
            </div>
        </div>
    );
}
