import { type PointerEvent } from "react";
import { useSetAtom } from "jotai";
import { type GuideAxis } from "../../../0-model/0-types";
import { type RulerLayout } from "@/components/4-dialogs/8-3-options/preview-options/1-preview-layout";
import { endGuideDragAtom, guideDragAtom, setGuidesVisibleAtom, type GuideDrag } from "./0-guides-atoms";

/** Marks the preview grid (corner, rulers, cell); pointer positions are measured from it. */
export const GUIDES_ROOT_ATTR = "data-guides-root";

/** Marks the preview cell; guide pointer positions are measured from this, with or without rulers. */
export const GUIDES_CELL_ATTR = "data-guides-cell";

/** On-screen offset of a guide inside the preview cell, in px. */
export function guideScreenPos(axis: GuideAxis, pos: number, layout: RulerLayout): number {
    const origin = axis === 'horizontal' ? layout.originY : layout.originX;
    return Math.round(origin + pos * layout.scale);
}

/**
 * Snap a local CSS offset to the nearest device pixel. `layerScreenOrigin` is
 * the guides layer's viewport left (vertical) or top (horizontal). Needed
 * because a 1 CSS px line is 1.5 device px at 150% scale, and landing on a
 * half device pixel makes some lines look thicker than others.
 */
export function snapLocalToDevicePixel(localCss: number, layerScreenOrigin: number, dpr: number): number {
    const ratio = dpr > 0 ? dpr : 1;
    return Math.round((layerScreenOrigin + localCss) * ratio) / ratio - layerScreenOrigin;
}

/** CSS size of a 1-device-pixel hairline. */
export function hairlineCssSize(dpr: number): number {
    return 1 / (dpr > 0 ? dpr : 1);
}

function dragFromPointer(event: PointerEvent<Element>, axis: GuideAxis, layout: RulerLayout): Omit<GuideDrag, 'axis' | 'index'> | null {
    const root = event.currentTarget.closest(`[${GUIDES_ROOT_ATTR}]`);
    if (!root) {
        return null;
    }
    const cell = root.querySelector(`[${GUIDES_CELL_ATTR}]`);
    if (!cell) {
        return null;
    }
    const rect = cell.getBoundingClientRect();
    const cursorX = event.clientX - rect.left;
    const cursorY = event.clientY - rect.top;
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
    const setVisible = useSetAtom(setGuidesVisibleAtom);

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
            if (index === null) {
                setVisible(true);
            }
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
