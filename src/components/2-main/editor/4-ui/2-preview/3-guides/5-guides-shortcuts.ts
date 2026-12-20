import { atom, getDefaultStore } from "jotai";
import { guideDragAtom, redoGuidesAtom, undoGuidesAtom } from "./0-guides-atoms";

// Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z for guide changes. Subscribe once from the
// Editor root (same spirit as playerTickerAtom): subscribing mounts the listener.

export const guidesShortcutsAtom = atom(0);
guidesShortcutsAtom.onMount = () => {
    const store = getDefaultStore();
    const controller = new AbortController();

    window.addEventListener(
        'keydown',
        (event) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || isOutsideEditorFocus(event.target)) {
                return;
            }
            const key = event.key.toLowerCase();
            const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
            const isUndo = key === 'z' && !event.shiftKey;
            if ((!isUndo && !isRedo) || store.get(guideDragAtom)) {
                return;
            }
            if (store.set(isUndo ? undoGuidesAtom : redoGuidesAtom)) {
                event.preventDefault();
            }
        },
        { signal: controller.signal },
    );

    return () => controller.abort();
};

/** Text fields and other inputs keep their own undo; dialogs and menus are not the editor. */
export function isOutsideEditorFocus(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
        return false;
    }
    return target.isContentEditable || !!target.closest('input, textarea, select, [role="dialog"], [role="menu"]');
}
