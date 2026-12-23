import { Upload } from "lucide-react";

import { OpenFileButton, OpenFolderButton } from "../1-tabs-bar/0-all-tabs-bar";

export function EmptyState() {
    return (
        <div className="p-6 min-h-0 flex-1 grid place-items-center">
            <div className="max-w-md text-center flex flex-col items-center gap-3">

                <div className="size-14 bg-muted rounded-full grid place-items-center">
                    <Upload className="size-6 text-muted-foreground" />
                </div>

                <h2 className="text-base font-semibold">
                    Drop an animation file
                    </h2>

                <p className="text-xs text-muted-foreground leading-relaxed">
                    Drop a GIF, animated WebP, a sprite sheet with its PixiJS JSON,
                    a folder of frames, plain sprite-sheet images, or a set of same-size frames — anywhere in the window.
                </p>

                <div className="flex items-center gap-2">
                    <OpenFileButton label="Open files…" size="default" variant="default" />
                    <OpenFolderButton label="Open folder…" size="default" variant="outline" />
                </div>
                
            </div>
        </div>
    );
}
