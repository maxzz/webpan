import { atom, getDefaultStore } from "jotai";
import { isOutsideEditorFocus } from "../3-guides/5-guides-shortcuts";
import { cycleOnionModeAtom, onionSkinAvailableAtom } from "./a-0-onion-skin-atoms";

// O cycles the active document's onion skin mode. Subscribe once from the
// Editor root (like guidesShortcutsAtom): subscribing mounts the listener.

export const onionSkinShortcutsAtom = atom(0);

onionSkinShortcutsAtom.onMount = () => {
    const store = getDefaultStore();
    const controller = new AbortController();

    window.addEventListener(
        'keydown',
        (event) => {
            if (event.key.toLowerCase() !== 'o' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat) {
                return;
            }
            if (isOutsideEditorFocus(event.target) || !store.get(onionSkinAvailableAtom)) {
                return;
            }
            event.preventDefault();
            store.set(cycleOnionModeAtom);
        },
        { signal: controller.signal },
    );

    return () => controller.abort();
};
