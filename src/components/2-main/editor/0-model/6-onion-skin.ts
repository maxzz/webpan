import { type OnionSkinMode } from "./0-types";

export type OnionSide = 'past' | 'future';

export interface OnionLayer {
    index: number;
    side: OnionSide;
    opacity: number; // 0..1
}

/** Frames per direction; `all` reaches the first/last frame regardless of `count`. */
export interface OnionRange {
    backwardCount: number;
    backwardAll: boolean;
    forwardCount: number;
    forwardAll: boolean;
    maxOpacity: number; // 0..1
}

/**
 * Onion skin layers around `frameIndex`, in paint order: furthest first, so the
 * nearest skins end up on top. The nearest frame gets `maxOpacity` and the
 * opacity falls linearly towards zero at the furthest shown frame. No wrap-around.
 */
export function onionSkinLayers(frameIndex: number, frameCount: number, mode: OnionSkinMode, range: OnionRange): OnionLayer[] {
    if (mode === 'off' || frameCount <= 1) {
        return [];
    }

    const layers: OnionLayer[] = [];
    if (mode === 'backward' || mode === 'both') {
        const span = Math.min(frameIndex, range.backwardAll ? frameIndex : range.backwardCount);
        pushSide(layers, 'past', span, range.maxOpacity, (distance) => frameIndex - distance);
    }
    if (mode === 'forward' || mode === 'both') {
        const available = frameCount - 1 - frameIndex;
        const span = Math.min(available, range.forwardAll ? available : range.forwardCount);
        pushSide(layers, 'future', span, range.maxOpacity, (distance) => frameIndex + distance);
    }
    return layers;
}

function pushSide(layers: OnionLayer[], side: OnionSide, span: number, maxOpacity: number, indexAt: (distance: number) => number) {
    for (let distance = span; distance >= 1; distance--) {
        layers.push({ index: indexAt(distance), side, opacity: maxOpacity * (span - distance + 1) / span });
    }
}

/** Next mode for the O shortcut. */
export function nextOnionSkinMode(mode: OnionSkinMode): OnionSkinMode {
    return mode === 'off' ? 'backward' : mode === 'backward' ? 'forward' : mode === 'forward' ? 'both' : 'off';
}
