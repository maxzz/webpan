import { type RulerLayout } from "../../../../4-dialogs/8-3-options/preview-options/1-preview-layout";

/** Horizontal ruler along the top edge of the preview cell (same column as the image area). */
export function PreviewRulerX({ layout }: { layout: RulerLayout; }) {
    return (
        <div className="relative h-full overflow-hidden bg-muted border-b text-[9px] leading-none text-muted-foreground select-none">
            {layout.ticksX.map((v) => (
                <div key={v} className="absolute top-0 h-full pl-0.5 pt-0.5 border-l border-muted-foreground/40" style={{ left: layout.originX + v * layout.scale }}>
                    {v}
                </div>
            ))}
        </div>
    );
}

/** Vertical ruler along the left edge of the preview cell (same row as the image area). */
export function PreviewRulerY({ layout }: { layout: RulerLayout; }) {
    return (
        <div className="relative w-full overflow-hidden bg-muted border-r text-[9px] leading-none text-muted-foreground select-none">
            {layout.ticksY.map((v) => (
                <div key={v} className="absolute left-0 w-full pl-0.5 border-t border-muted-foreground/40" style={{ top: layout.originY + v * layout.scale }}>
                    {v}
                </div>
            ))}
        </div>
    );
}
