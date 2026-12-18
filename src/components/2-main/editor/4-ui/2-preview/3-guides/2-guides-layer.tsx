import { type CSSProperties } from "react";
import { useAtomValue } from "jotai";
import { useSnapshot } from "valtio";
import { classNames } from "@/utils";
import { ContextMenu, ContextMenuTrigger } from "@/ui/shadcn/context-menu";
import { type GuideAxis } from "../../../0-model/0-types";
import { type RulerLayout } from "@/components/4-dialogs/8-3-options/preview-options/1-preview-layout";
import { previewViewSettings, type GuidesSpan } from "@/components/4-dialogs/8-3-options/preview-options/0-preview-view-settings";
import { activeGuidesAtom, guideDragAtom, type GuideDrag } from "./0-guides-atoms";
import { guideScreenPos, useGuideDragHandlers } from "./1-guides-drag";
import { GuidesMenuContent } from "./3-guides-menu";

const AXES: readonly GuideAxis[] = ['horizontal', 'vertical'];

const HIT_SIZE = 7; // px, grab area across the 1px line

/** Guide lines over the preview cell. Must be placed inside the (relative) preview cell. */
export function GuidesLayer({ layout }: { layout: RulerLayout; }) {
    const guides = useAtomValue(activeGuidesAtom);
    const drag = useAtomValue(guideDragAtom);
    const { guideColor, guidesSpan } = useSnapshot(previewViewSettings);

    return (
        <div className="absolute inset-0 pointer-events-none" style={{ color: guideColor }}>
            {AXES.map(
                (axis) => guides[axis].map(
                    (pos, index) => {
                        const dragged = drag?.axis === axis && drag.index === index ? drag : null;
                        return (
                            <GuideLine
                                key={`${axis}-${index}`}
                                axis={axis}
                                index={index}
                                pos={dragged?.pos ?? pos}
                                removing={!!dragged?.removing}
                                locked={guides.locked}
                                span={guidesSpan}
                                layout={layout}
                            />
                        );
                    }
                )
            )}

            {drag && drag.index === null && !drag.removing && (
                <div className="absolute" style={lineBoxStyle(drag.axis, drag.pos, guidesSpan, layout)}>
                    <Line axis={drag.axis} />
                </div>
            )}

            {drag && <DragLabel drag={drag} />}
        </div>
    );
}

function GuideLine({ axis, index, pos, removing, locked, span, layout }: { axis: GuideAxis; index: number; pos: number; removing: boolean; locked: boolean; span: GuidesSpan; layout: RulerLayout; }) {
    const handlers = useGuideDragHandlers(axis, index, layout);

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div
                    className={classNames(
                        "absolute group pointer-events-auto",
                        removing && "opacity-40",
                        locked ? "cursor-default" : axis === 'horizontal' ? "cursor-row-resize" : "cursor-col-resize",
                    )}
                    style={lineBoxStyle(axis, pos, span, layout)}
                    {...(locked ? {} : handlers)}
                >
                    <Line axis={axis} />
                </div>
            </ContextMenuTrigger>

            <GuidesMenuContent target={{ axis, index }} />
        </ContextMenu>
    );
}

function Line({ axis }: { axis: GuideAxis; }) {
    return (
        <div
            className={classNames(
                "absolute bg-current group-hover:shadow-[0_0_0_1px_currentColor]",
                axis === 'horizontal' ? "inset-x-0 h-px" : "inset-y-0 w-px",
            )}
            style={axis === 'horizontal' ? { top: (HIT_SIZE - 1) / 2 } : { left: (HIT_SIZE - 1) / 2 }}
        />
    );
}

/** Box of the grab area: centered on the guide, spanning the whole cell or only the image. */
function lineBoxStyle(axis: GuideAxis, pos: number, span: GuidesSpan, layout: RulerLayout): CSSProperties {
    const start = guideScreenPos(axis, pos, layout) - (HIT_SIZE - 1) / 2;
    if (axis === 'horizontal') {
        return span === 'image'
            ? { top: start, height: HIT_SIZE, left: layout.originX, width: layout.displayWidth }
            : { top: start, height: HIT_SIZE, left: 0, right: 0 };
    }
    return span === 'image'
        ? { left: start, width: HIT_SIZE, top: layout.originY, height: layout.displayHeight }
        : { left: start, width: HIT_SIZE, top: 0, bottom: 0 };
}

function DragLabel({ drag }: { drag: GuideDrag; }) {
    if (drag.removing && drag.index === null) {
        return null;
    }
    return (
        <div
            className="absolute px-1 py-0.5 text-[10px] leading-none whitespace-nowrap text-popover-foreground bg-popover border rounded-sm shadow-sm"
            style={{ left: Math.max(0, drag.cursorX) + 12, top: Math.max(0, drag.cursorY) + 12 }}
        >
            {drag.removing ? "Delete" : `${drag.axis === 'horizontal' ? 'y' : 'x'} ${drag.pos}`}
        </div>
    );
}
