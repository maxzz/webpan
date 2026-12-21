import { type RuntimeFrame } from "../../../0-model/0-types";
import { type OnionLayer } from "../../../0-model/6-onion-skin";
import { frameView, type FrameView } from "../../../3-decode/2-frame-thumbs";
import { type OnionSkinSettings } from "./8-onion-skin-local-storage";

/** How strongly a skin is recoloured towards its tint; below 1 so the skin's own detail stays readable. */
const TINT_STRENGTH = 0.6;

let scratch: HTMLCanvasElement | null = null;

/**
 * Paint the current frame view into the preview canvas, with onion skins
 * behind it by default so the current frame stays on top. Skins are centred
 * on the current frame's logical size and, in the raw-patch view, shifted by
 * the GIF patch offsets so they line up with what stepping through the frames shows.
 */
export function paintOnionSkinPreview(
    node: HTMLCanvasElement,
    current: { frame: RuntimeFrame; view: FrameView; composited: boolean; },
    frames: RuntimeFrame[],
    layers: OnionLayer[],
    settings: OnionSkinSettings,
): void {
    const { view } = current;
    if (!view.source) {
        return;
    }
    if (node.width !== view.width || node.height !== view.height) {
        node.width = view.width;
        node.height = view.height;
    }
    const ctx = node.getContext('2d');
    if (!ctx) {
        return;
    }
    
    ctx.clearRect(0, 0, node.width, node.height);

    function paintSkins(ctx: CanvasRenderingContext2D) {
        const skinComposited = current.composited || settings.rawSource === 'composited';
        const currentOrigin = viewOrigin(current.frame, current.composited);
        
        for (const layer of layers) {
            const frame = frames[layer.index];
            if (!frame || frame.fallbackUrl) {
                continue;
            }
            const skinView = frameView(frame, skinComposited);
            if (!skinView.source || skinView.width <= 0 || skinView.height <= 0) {
                continue;
            }

            const origin = viewOrigin(frame, skinComposited);
            const dx = Math.round((current.frame.width - frame.width) / 2) + origin.x - currentOrigin.x;
            const dy = Math.round((current.frame.height - frame.height) / 2) + origin.y - currentOrigin.y;
            const color = layer.side === 'past' ? settings.pastColor : settings.futureColor;

            drawTinted(ctx, skinView, dx, dy, color, layer.opacity);
        }
    }

    if (settings.position === 'behind') {
        paintSkins(ctx);
        ctx.drawImage(view.source, 0, 0);
    } else {
        ctx.drawImage(view.source, 0, 0);
        paintSkins(ctx);
    }
}

/** Top-left of a view in logical-screen pixels: the patch offset in raw view, 0,0 for full frames. */
function viewOrigin(frame: RuntimeFrame, composited: boolean): { x: number; y: number; } {
    return !composited && frame.patchCanvas ? { x: frame.patchX ?? 0, y: frame.patchY ?? 0 } : { x: 0, y: 0 };
}

function drawTinted(ctx: CanvasRenderingContext2D, view: FrameView, dx: number, dy: number, color: string, opacity: number) {
    scratch ??= document.createElement('canvas');
    scratch.width = view.width; // also clears
    scratch.height = view.height;
    const s = scratch.getContext('2d');
    if (!s || !view.source) {
        return;
    }
    s.drawImage(view.source, 0, 0);
    s.globalCompositeOperation = 'source-atop';
    s.globalAlpha = TINT_STRENGTH;
    s.fillStyle = color;
    s.fillRect(0, 0, view.width, view.height);

    ctx.globalAlpha = opacity;
    ctx.drawImage(scratch, dx, dy);
    ctx.globalAlpha = 1;
}
