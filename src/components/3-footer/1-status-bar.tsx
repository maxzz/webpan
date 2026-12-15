import { type HTMLAttributes } from "react";
import { useAtomValue } from "jotai";
import { useSnapshot } from "valtio";
import { Frame } from "lucide-react";
import { classNames } from "@/utils";
import { appSettings } from "@/store/1-ui-settings";
import { Button } from "@/ui/shadcn/button";
import { activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";

/**
 * Status bar at the bottom of the main page — the Welcome page keeps the
 * credits footer (Section3_Footer) instead. The left side is reserved for
 * status messages; the right side holds controls, currently the editor
 * Preview's frame-border toggle (persisted in appSettings, default on).
 */
export function Section3_StatusBar({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
    const { showFrameBorder } = useSnapshot(appSettings);
    const hasFrames = (useAtomValue(activeSequenceAtom)?.frames.length ?? 0) > 0;

    return (
        <div role="status" className={classNames("px-3 h-12 text-xs text-foreground bg-background border-t border-border flex items-center", className)} {...rest}>
            <span className="min-w-0 text-xs text-muted-foreground truncate flex-1" />
            <Button
                variant={showFrameBorder ? "secondary" : "outline"}
                size="icon-sm"
                title="Toggle frame border"
                aria-label="Toggle frame border"
                aria-pressed={showFrameBorder}
                disabled={!hasFrames}
                onClick={() => { appSettings.showFrameBorder = !showFrameBorder; }}
            >
                <Frame />
            </Button>
        </div>
    );
}
