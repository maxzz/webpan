import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useSnapshot } from "valtio";
import { classNames } from "@/utils";
import { ContextMenu, ContextMenuTrigger } from "@/ui/shadcn/context-menu";
import { type GuideAxis } from "../../../0-model/0-types";
import { type RulerLayout } from "@/components/4-dialogs/8-3-options/preview-options/1-preview-layout";
import { previewViewSettings, type GuidesSpan } from "@/components/4-dialogs/8-3-options/preview-options/0-preview-view-settings";
import { activeGuidesAtom, guideDragAtom, type GuideDrag } from "./0-guides-atoms";
import { guideScreenPos, hairlineCssSize, snapLocalToDevicePixel, useGuideDragHandlers } from "./1-guides-drag";
import { GuidesMenuContent } from "./3-guides-menu";

const AXES: readonly GuideAxis[] = ['horizontal', 'vertical'];

const HIT_SIZE = 7; // px, grab area across the 1px line

interface HairlineSnap {
    dpr: number;
    originX: number;
    originY: number;
}

/** Guide lines over the preview cell. Must be placed inside the (relative) preview cell. */
export function GuidesLayer({ layout }: { layout: RulerLayout; }) {
    const guides = useAtomValue(activeGuidesAtom);
    const drag = useAtomValue(guideDragAtom);
    const { guideColor, guidesSpan } = useSnapshot(previewViewSettings);
    const layerRef = useRef<HTMLDivElement>(null);
    const hairline = useHairlineSnap(layerRef);
    const showLines = guides.visible !== false;

    return (
        <div ref={layerRef} className="absolute inset-0 pointer-events-none" style={{ color: guideColor }}>
            {showLines && AXES.map(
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
                                hairline={hairline}
                            />
                        );
                    }
                )
            )}

            {drag && drag.index === null && !drag.removing && (
                <div className="absolute" style={lineBoxStyle(drag.axis, drag.pos, guidesSpan, layout)}>
                    <Line axis={drag.axis} pos={drag.pos} layout={layout} hairline={hairline} />
                </div>
            )}

            {drag && <DragLabel drag={drag} />}
        </div>
    );
}

function GuideLine({ axis, index, pos, removing, locked, span, layout, hairline }: { axis: GuideAxis; index: number; pos: number; removing: boolean; locked: boolean; span: GuidesSpan; layout: RulerLayout; hairline: HairlineSnap; }) {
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
                    <Line axis={axis} pos={pos} layout={layout} hairline={hairline} locked={locked} />
                </div>
            </ContextMenuTrigger>

            <GuidesMenuContent target={{ axis, index }} />
        </ContextMenu>
    );
}

function Line({ axis, pos, layout, hairline, locked }: { axis: GuideAxis; pos: number; layout: RulerLayout; hairline: HairlineSnap; locked?: boolean; }) {
    const cssPos = guideScreenPos(axis, pos, layout);
    const origin = axis === 'horizontal' ? hairline.originY : hairline.originX;
    const snapped = snapLocalToDevicePixel(cssPos, origin, hairline.dpr);
    const start = cssPos - (HIT_SIZE - 1) / 2;
    const thickness = hairlineCssSize(hairline.dpr);
    const offset = snapped - start;

    return (
        <div
            className={classNames(
                "absolute bg-current",
                !locked && "group-hover:shadow-[0_0_0_1px_currentColor]",
                axis === 'horizontal' ? "inset-x-0" : "inset-y-0",
            )}
            style={axis === 'horizontal' ? { top: offset, height: thickness } : { left: offset, width: thickness }}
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

function readHairlineSnap(el: HTMLElement | null): HairlineSnap {
    const dpr = window.devicePixelRatio || 1;
    if (!el) {
        return { dpr, originX: 0, originY: 0 };
    }
    const rect = el.getBoundingClientRect();
    return { dpr, originX: rect.left, originY: rect.top };
}

function useHairlineSnap(layerRef: { current: HTMLDivElement | null; }): HairlineSnap {
    const [snap, setSnap] = useState<HairlineSnap>(() => readHairlineSnap(null));

    useLayoutEffect(() => {
        const update = () => {
            const next = readHairlineSnap(layerRef.current);
            setSnap((prev) => (
                prev.dpr === next.dpr && prev.originX === next.originX && prev.originY === next.originY ? prev : next
            ));
        };

        update();

        let media: MediaQueryList | null = null;
        const bindMedia = () => {
            media?.removeEventListener('change', onMedia);
            media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
            media.addEventListener('change', onMedia);
        };
        const onMedia = () => {
            update();
            bindMedia();
        };

        bindMedia();
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        const observer = new ResizeObserver(update);
        if (layerRef.current) {
            observer.observe(layerRef.current);
        }

        return () => {
            media?.removeEventListener('change', onMedia);
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
            observer.disconnect();
        };
    });

    return snap;
}
