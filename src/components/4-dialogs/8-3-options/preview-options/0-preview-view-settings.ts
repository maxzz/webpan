import { proxy, subscribe } from "valtio";

/** Preview-area view options. Kept under their own localStorage key, separate from appSettings. */

const STORAGE_ID = "webpan__preview-view__v1.0";

export type GuidesSpan = "area" | "image";

export interface PreviewViewSettings {
    darkBackground: boolean; // Solid dark color around the frame instead of the checkerboard
    checkerboard: boolean;   // Checkerboard behind the frame; when off, frameColor is used
    frameColor: string;      // Custom backdrop color behind the frame (#rrggbb)
    showRulers: boolean;     // Rulers along the left and top edges of the preview area
    guideColor: string;      // Color of the ruler guide lines (#rrggbb)
    guidesSpan: GuidesSpan;  // Guide lines cross the whole preview area or only the image
}

export const DEFAULT_PREVIEW_VIEW: PreviewViewSettings = {
    darkBackground: false,
    checkerboard: true,
    frameColor: "#ffffff",
    showRulers: false,
    guideColor: "#00c8ff",
    guidesSpan: "area",
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function loadSettings(): PreviewViewSettings {
    try {
        const stored = localStorage.getItem(STORAGE_ID);
        if (stored) {
            const parsed = JSON.parse(stored) as Partial<PreviewViewSettings>;
            return {
                darkBackground: typeof parsed.darkBackground === "boolean" ? parsed.darkBackground : DEFAULT_PREVIEW_VIEW.darkBackground,
                checkerboard: typeof parsed.checkerboard === "boolean" ? parsed.checkerboard : DEFAULT_PREVIEW_VIEW.checkerboard,
                frameColor: typeof parsed.frameColor === "string" && HEX_COLOR.test(parsed.frameColor) ? parsed.frameColor : DEFAULT_PREVIEW_VIEW.frameColor,
                showRulers: typeof parsed.showRulers === "boolean" ? parsed.showRulers : DEFAULT_PREVIEW_VIEW.showRulers,
                guideColor: typeof parsed.guideColor === "string" && HEX_COLOR.test(parsed.guideColor) ? parsed.guideColor : DEFAULT_PREVIEW_VIEW.guideColor,
                guidesSpan: parsed.guidesSpan === "area" || parsed.guidesSpan === "image" ? parsed.guidesSpan : DEFAULT_PREVIEW_VIEW.guidesSpan,
            };
        }
    } catch (e) {
        console.error("Failed to load preview view settings", e);
    }
    return { ...DEFAULT_PREVIEW_VIEW };
}

export const previewViewSettings = proxy<PreviewViewSettings>(loadSettings());

subscribe(previewViewSettings, () => {
    try {
        localStorage.setItem(STORAGE_ID, JSON.stringify(previewViewSettings));
    } catch (e) {
        console.error("Failed to save preview view settings", e);
    }
});
