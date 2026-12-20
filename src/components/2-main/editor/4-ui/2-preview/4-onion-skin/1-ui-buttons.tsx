import { useAtomValue, useSetAtom } from "jotai";
import { Button } from "@/ui/shadcn/button";
import { type OnionSkinMode } from "../../../0-model/0-types";
import { activeOnionModeAtom, onionSkinAvailableAtom, toggleOnionModeAtom } from "./a-0-onion-skin-atoms";

type OnionButtonMode = Exclude<OnionSkinMode, 'off'>;

/** Backward / Forward / Both toggles; hidden when the document has no animation frames. */
export function OnionSkinButtons() {
    const available = useAtomValue(onionSkinAvailableAtom);
    const mode = useAtomValue(activeOnionModeAtom);
    const toggle = useSetAtom(toggleOnionModeAtom);

    if (!available) {
        return null;
    }

    return (
        <div className="flex items-center gap-1.5" role="group" aria-label="Onion skin">
            {BUTTONS.map(
                ({ mode: buttonMode, title }) => {
                    const active = mode === buttonMode;
                    return (
                        <Button
                            variant={active ? 'secondary' : 'outline'}
                            size="icon-sm"
                            onClick={() => toggle(buttonMode)}
                            title={`${title} (O cycles modes)`}
                            aria-pressed={active}
                            key={buttonMode}
                        >
                            <OnionIcon mode={buttonMode} />
                        </Button>
                    );
                }
            )}
        </div>
    );
}

const BUTTONS: { mode: OnionButtonMode; title: string; }[] = [
    { mode: 'backward', title: 'Onion skin: previous frames' },
    { mode: 'both', title: 'Onion skin: previous and next frames' },
    { mode: 'forward', title: 'Onion skin: next frames' },
];

//---------------------------------------------------------------------------

/** Solid card for the current frame with faded cards trailing on the onion side(s). */
function OnionIcon({ mode }: { mode: OnionButtonMode; }) {
    return (
        <svg viewBox="0 0 24 24" fill="darkslategray" aria-hidden="true">
            {mode === 'backward' && (
                <>
                    <rect x="2" y="7" width="8" height="10" rx="1.5" opacity="0.3" />
                    <rect x="6" y="6" width="9" height="12" rx="1.5" opacity="0.55" />
                    <rect x="11" y="5" width="11" height="14" rx="1.5" />
                </>
            )}

            {mode === 'forward' && (
                <>
                    <rect x="14" y="7" width="8" height="10" rx="1.5" opacity="0.3" />
                    <rect x="9" y="6" width="9" height="12" rx="1.5" opacity="0.55" />
                    <rect x="2" y="5" width="11" height="14" rx="1.5" />
                </>
            )}

            {mode === 'both' && (
                <>
                    <rect x="1" y="7" width="8" height="10" rx="1.5" opacity="0.4" />
                    <rect x="15" y="7" width="8" height="10" rx="1.5" opacity="0.4" />
                    <rect x="6.5" y="5" width="11" height="14" rx="1.5" />
                </>
            )}
        </svg>
    );
}
