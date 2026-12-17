import { type CSSProperties } from "react";
import { type PreviewViewSettings } from "./0-preview-view-settings";

export const CHECKER_STYLE = {
    backgroundImage: 'repeating-conic-gradient(rgba(128,128,128,0.25) 0% 25%, transparent 0% 50%)',
    backgroundSize: '16px 16px',
} as const satisfies CSSProperties;

export const DARK_BACKGROUND_COLOR = "#1c1c1f";

/** Style of the preview cell around the frame: dark solid color, or the default checkerboard. */
export function previewAreaStyle({ darkBackground }: PreviewViewSettings): CSSProperties {
    return darkBackground ? { backgroundColor: DARK_BACKGROUND_COLOR } : CHECKER_STYLE;
}

/** Backdrop directly behind the frame image: checkerboard, or the custom color. */
export function frameBackdropStyle({ checkerboard, frameColor }: PreviewViewSettings): CSSProperties {
    return checkerboard ? CHECKER_STYLE : { backgroundColor: frameColor };
}
