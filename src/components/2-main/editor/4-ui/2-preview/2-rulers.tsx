import { useLayoutEffect, useRef, useState } from "react";
import { classNames } from "@/utils";
import { RULER_SIZE, type RulerLayout, type RulerTick } from "../../../../4-dialogs/8-3-options/preview-options/1-preview-layout";
import { ContextMenu, ContextMenuTrigger } from "@/ui/shadcn/context-menu";
import { useGuideDragHandlers } from "./3-guides/1-guides-drag";
import { GuidesMenuContent } from "./3-guides/3-guides-menu";

const MINOR_TICK = 3; // px, ordinary smaller tick from the inner edge
const MID_TICK = 6;   // px, midpoint tick from the inner edge

interface LabelPlace {
    hidden: boolean;
    shift: number; // px along the ruler, applied after centering
}

/** Horizontal ruler along the top edge of the preview cell (same column as the image area). Drag down to add a horizontal guide. */
export function PreviewRulerX({ layout }: { layout: RulerLayout; }) {
    const handlers = useGuideDragHandlers('horizontal', null, layout);
    const { rulerRef, places } = useRulerLabels(layout, 'x');

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div ref={rulerRef} className="relative select-none h-full text-[9px] leading-none text-muted-foreground bg-muted border-b overflow-hidden" {...handlers}>
                    {layout.ticksX.map((tick) => (
                        <RulerTickX key={`${tick.kind}-${tick.value}`} tick={tick} layout={layout} />
                    ))}
                    {layout.ticksX.filter((tick) => tick.kind === 'major').map((tick) => (
                        <RulerLabelX key={`label-${tick.value}`} tick={tick} layout={layout} place={places[tick.value]} />
                    ))}
                </div>
            </ContextMenuTrigger>

            <GuidesMenuContent target={null} />
        </ContextMenu>
    );
}

/** Vertical ruler along the left edge of the preview cell (same row as the image area). Drag right to add a vertical guide. */
export function PreviewRulerY({ layout }: { layout: RulerLayout; }) {
    const handlers = useGuideDragHandlers('vertical', null, layout);
    const { rulerRef, places } = useRulerLabels(layout, 'y');

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>
                <div ref={rulerRef} className="relative select-none w-full text-[9px] leading-none text-muted-foreground bg-muted border-r overflow-hidden" {...handlers}>
                    {layout.ticksY.map((tick) => (
                        <RulerTickY key={`${tick.kind}-${tick.value}`} tick={tick} layout={layout} />
                    ))}
                    {layout.ticksY.filter((tick) => tick.kind === 'major').map((tick) => (
                        <RulerLabelY key={`label-${tick.value}`} tick={tick} layout={layout} place={places[tick.value]} />
                    ))}
                </div>
            </ContextMenuTrigger>

            <GuidesMenuContent target={null} />
        </ContextMenu>
    );
}

function RulerTickX({ tick, layout }: { tick: RulerTick; layout: RulerLayout; }) {
    const length = tickLength(tick.kind);
    const major = tick.kind === 'major';
    return (
        <div
            className={classNames("absolute w-px bg-muted-foreground/40", major ? "top-0" : "bottom-0")}
            style={{ left: layout.originX + tick.value * layout.scale, height: length }}
        />
    );
}

function RulerTickY({ tick, layout }: { tick: RulerTick; layout: RulerLayout; }) {
    const length = tickLength(tick.kind);
    const major = tick.kind === 'major';
    return (
        <div
            className={classNames("absolute h-px bg-muted-foreground/40", major ? "left-0" : "right-0")}
            style={{ top: layout.originY + tick.value * layout.scale, width: length }}
        />
    );
}

function RulerLabelX({ tick, layout, place }: { tick: RulerTick; layout: RulerLayout; place?: LabelPlace; }) {
    const shift = place?.shift ?? 0;
    return (
        <div
            data-ruler-label={tick.value}
            className={classNames("absolute top-0 h-full flex items-center", place?.hidden && "invisible")}
            style={{ left: layout.originX + tick.value * layout.scale + shift, transform: 'translateX(-50%)' }}
        >
            <span className="px-px bg-muted">{tick.value}</span>
        </div>
    );
}

function RulerLabelY({ tick, layout, place }: { tick: RulerTick; layout: RulerLayout; place?: LabelPlace; }) {
    const shift = place?.shift ?? 0;
    return (
        <div
            data-ruler-label={tick.value}
            className={classNames("absolute left-0 w-full flex justify-center", place?.hidden && "invisible")}
            style={{ top: layout.originY + tick.value * layout.scale + shift, transform: 'translateY(-50%)' }}
        >
            <span className="py-px bg-muted [writing-mode:sideways-lr]">{tick.value}</span>
        </div>
    );
}

function tickLength(kind: RulerTick['kind']): number | string {
    if (kind === 'major') {
        return '100%';
    }
    return kind === 'mid' ? MID_TICK : MINOR_TICK;
}

function useRulerLabels(layout: RulerLayout, axis: 'x' | 'y') {
    const rulerRef = useRef<HTMLDivElement>(null);
    const [places, setPlaces] = useState<Record<number, LabelPlace>>({});
    const ticks = axis === 'x' ? layout.ticksX : layout.ticksY;
    const origin = axis === 'x' ? layout.originX : layout.originY;
    const viewSize = axis === 'x' ? layout.viewWidth : layout.viewHeight;
    const minStart = axis === 'x' ? RULER_SIZE : 0;

    useLayoutEffect(() => {
        const ruler = rulerRef.current;
        if (!ruler) {
            return;
        }
        setPlaces(placeLabels(ruler, ticks, origin, layout.scale, viewSize, minStart, axis));
    }, [axis, layout.scale, minStart, origin, ticks, viewSize]);

    return { rulerRef, places };
}

function placeLabels(
    ruler: HTMLDivElement,
    ticks: RulerTick[],
    origin: number,
    scale: number,
    viewSize: number,
    minStart: number,
    axis: 'x' | 'y',
): Record<number, LabelPlace> {
    const majors = ticks.filter((tick) => tick.kind === 'major');
    const places: Record<number, LabelPlace> = {};
    const boxes: { value: number; start: number; end: number; }[] = [];

    for (let i = 0; i < majors.length; i++) {
        const value = majors[i]!.value;
        const label = ruler.querySelector(`[data-ruler-label="${value}"]`);
        const size = labelSize(label, axis);
        const center = origin + value * scale;
        let start = center - size / 2;
        if (i === 0 && start < minStart) {
            start = minStart;
        }
        if (i === majors.length - 1 && start + size > viewSize) {
            start = viewSize - size;
        }
        const shift = start - (center - size / 2);
        places[value] = { hidden: false, shift };
        boxes.push({ value, start, end: start + size });
    }

    if (boxes.length >= 2) {
        const prev = boxes[boxes.length - 2]!;
        const last = boxes[boxes.length - 1]!;
        if (prev.end > last.start) {
            places[prev.value] = { hidden: true, shift: 0 };
        }
    }

    return places;
}

function labelSize(label: Element | null, axis: 'x' | 'y'): number {
    if (!label) {
        return 0;
    }
    const rect = label.getBoundingClientRect();
    return axis === 'x' ? rect.width : rect.height;
}
