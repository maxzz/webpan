import { type PointerEvent } from "react";
import { useSetAtom } from "jotai";
import { type GuideAxis } from "../../../0-model/0-types";
import { RULER_SIZE, type RulerLayout } from "@/components/4-dialogs/8-3-options/preview-options/1-preview-layout";
import { endGuideDragAtom, guideDragAtom, type GuideDrag } from "./0-guides-atoms";

/** Marks the preview grid (corner, rulers, cell); pointer positions are measured from it. */
export const GUIDES_ROOT_ATTR = "data-guides-root";

/** On-screen offset of a guide inside the preview cell, in px. */
export function guideScreenPos(axis: GuideAxis, pos: number, layout: RulerLayout): number {
    const origin = axis === 'horizontal' ? layout.originY : layout.originX;
    return Math.round(origin + pos * layout.scale);
}

function dragFromPointer(event: PointerEvent<Element>, axis: GuideAxis, layout: RulerLayout): Omit<GuideDrag, 'axis' | 'index'> | null {
    const root = event.currentTarget.closest(`[${GUIDES_ROOT_ATTR}]`);
    if (!root) {
        return null;
    }
    const rect = root.getBoundingClientRect();
    const cursorX = event.clientX - rect.left - RULER_SIZE;
    const cursorY = event.clientY - rect.top - RULER_SIZE;
    const along = axis === 'horizontal' ? cursorY : cursorX;
    const origin = axis === 'horizontal' ? layout.originY : layout.originX;
    return {
        pos: Math.round((along - origin) / layout.scale),
        removing: along < 0,
        cursorX,
        cursorY,
    };
}

/**
 * Pointer handlers that drag a guide: an existing one (`index`), or a new one
 * pulled out of a ruler (`index` null). The pressed element captures the pointer.
 */
export function useGuideDragHandlers(axis: GuideAxis, index: number | null, layout: RulerLayout) {
    const setDrag = useSetAtom(guideDragAtom);
    const endDrag = useSetAtom(endGuideDragAtom);

    return {
        onPointerDown(event: PointerEvent<HTMLElement>) {
            if (event.button !== 0) {
                return;
            }
            const drag = dragFromPointer(event, axis, layout);
            if (!drag) {
                return;
            }
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setDrag({ axis, index, ...drag });
        },
        onPointerMove(event: PointerEvent<HTMLElement>) {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
                return;
            }
            const drag = dragFromPointer(event, axis, layout);
            if (drag) {
                // Over the ruler the guide stays at its last in-cell position so the faded line remains visible.
                setDrag((prev) => ({ axis, index, ...drag, pos: drag.removing && prev ? prev.pos : drag.pos }));
            }
        },
        onPointerUp(event: PointerEvent<HTMLElement>) {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                endDrag();
            }
        },
        onPointerCancel() {
            setDrag(null);
        },
    };
}
