import { type RulerLayout } from "../../../../4-dialogs/8-3-options/preview-options/1-preview-layout";
import { ContextMenu, ContextMenuTrigger } from "@/ui/shadcn/context-menu";
import { useGuideDragHandlers } from "./3-guides/1-guides-drag";
import { GuidesMenuContent } from "./3-guides/3-guides-menu";

/** Horizontal ruler along the top edge of the preview cell (same column as the image area). Drag down to add a horizontal guide. */
export function PreviewRulerX({ layout }: { layout: RulerLayout; }) {
    const handlers = useGuideDragHandlers('horizontal', null, layout);

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div className="relative h-full overflow-hidden bg-muted border-b text-[9px] leading-none text-muted-foreground select-none" {...handlers}>
                    {layout.ticksX.map(
                        (v) => (
                            <div key={v} className="absolute top-0 h-full pl-0.5 pt-0.5 border-l border-muted-foreground/40" style={{ left: layout.originX + v * layout.scale }}>
                                {v}
                            </div>
                        )
                    )}
                </div>
            </ContextMenuTrigger>

            <GuidesMenuContent target={null} />
        </ContextMenu>
    );
}

/** Vertical ruler along the left edge of the preview cell (same row as the image area). Drag right to add a vertical guide. */
export function PreviewRulerY({ layout }: { layout: RulerLayout; }) {
    const handlers = useGuideDragHandlers('vertical', null, layout);

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div className="relative w-full overflow-hidden bg-muted border-r text-[9px] leading-none text-muted-foreground select-none" {...handlers}>
                    {layout.ticksY.map(
                        (v) => (
                            <div key={v} className="absolute left-0 w-full border-t border-muted-foreground/40" style={{ top: layout.originY + v * layout.scale }}>
                                <span className="block pt-0.5 pl-0.5 whitespace-nowrap [writing-mode:vertical-rl]">
                                    {v}
                                </span>
                            </div>
                        )
                    )}
                </div>
            </ContextMenuTrigger>

            <GuidesMenuContent target={null} />
        </ContextMenu>
    );
}
