import { proxy, subscribe } from "valtio";

/** App-wide onion skin options. The on/off mode itself is per document (StoredDocument.onionSkin). */

const STORAGE_ID = "webpan__onion-skin__v1.1";
const LEGACY_STORAGE_ID = "webpan__onion-skin__v1.0";

export type OnionSkinPosition = "front" | "behind";
export type OnionRawSource = "composited" | "raw";

export interface OnionSkinSettings {
    backwardCount: number;          // Frames shown before the current one
    backwardAll: boolean;           // Reach back to the first frame, ignoring backwardCount
    forwardCount: number;           // Frames shown after the current one
    forwardAll: boolean;            // Reach forward to the last frame, ignoring forwardCount
    maxOpacity: number;             // Opacity of the nearest skin, 0..1
    pastColor: string;              // Tint of earlier frames (#rrggbb)
    futureColor: string;            // Tint of later frames (#rrggbb)
    position: OnionSkinPosition;    // Skins over or under the current frame
    rawSource: OnionRawSource;      // In the raw-patch view: composited frames or raw patches at their GIF offsets
}

export const MAX_ONION_COUNT = 50;

export const DEFAULT_ONION_SKIN: OnionSkinSettings = {
    backwardCount: 3,
    backwardAll: false,
    forwardCount: 3,
    forwardAll: false,
    maxOpacity: 0.5,
    pastColor: "#ff3b30",
    futureColor: "#22c55e",
    position: "behind",
    rawSource: "composited",
};

//---------------------------------------------------------------------------

function loadSettings(): OnionSkinSettings {
    try {
        const stored = localStorage.getItem(STORAGE_ID);
        const legacy = stored ? null : localStorage.getItem(LEGACY_STORAGE_ID);
        const raw = stored ?? legacy;
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<OnionSkinSettings>;
            const d = DEFAULT_ONION_SKIN;
            return {
                backwardCount: typeof parsed.backwardCount === "number" ? clampOnionCount(parsed.backwardCount) : d.backwardCount,
                backwardAll: typeof parsed.backwardAll === "boolean" ? parsed.backwardAll : d.backwardAll,
                forwardCount: typeof parsed.forwardCount === "number" ? clampOnionCount(parsed.forwardCount) : d.forwardCount,
                forwardAll: typeof parsed.forwardAll === "boolean" ? parsed.forwardAll : d.forwardAll,
                maxOpacity: typeof parsed.maxOpacity === "number" && parsed.maxOpacity > 0 && parsed.maxOpacity <= 1 ? parsed.maxOpacity : d.maxOpacity,
                pastColor: typeof parsed.pastColor === "string" && HEX_COLOR.test(parsed.pastColor) ? parsed.pastColor : d.pastColor,
                futureColor: typeof parsed.futureColor === "string" && HEX_COLOR.test(parsed.futureColor) ? parsed.futureColor : d.futureColor,
                // v1.0 defaulted to skins in front; the current frame now sits on top unless the user picks otherwise later.
                position: legacy ? d.position : (parsed.position === "front" || parsed.position === "behind" ? parsed.position : d.position),
                rawSource: parsed.rawSource === "composited" || parsed.rawSource === "raw" ? parsed.rawSource : d.rawSource,
            };
        }
    } catch (e) {
        console.error("Failed to load onion skin settings", e);
    }
    return { ...DEFAULT_ONION_SKIN };
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function clampOnionCount(value: number): number {
    return Number.isFinite(value) ? Math.min(MAX_ONION_COUNT, Math.max(1, Math.round(value))) : 1;
}

//---------------------------------------------------------------------------

export const onionSkinSettings = proxy<OnionSkinSettings>(loadSettings());

function saveSettings() {
    try {
        localStorage.setItem(STORAGE_ID, JSON.stringify(onionSkinSettings));
    } catch (e) {
        console.error("Failed to save onion skin settings", e);
    }
}

saveSettings();
subscribe(onionSkinSettings, saveSettings);

//---------------------------------------------------------------------------
