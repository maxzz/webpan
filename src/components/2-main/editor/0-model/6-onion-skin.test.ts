import { describe, expect, it } from "vitest";
import { nextOnionSkinMode, onionSkinLayers, type OnionRange } from "./6-onion-skin";

const range: OnionRange = { backwardCount: 3, backwardAll: false, forwardCount: 2, forwardAll: false, maxOpacity: 0.6 };

describe('onionSkinLayers', () => {
    it('returns nothing when off or for a single frame', () => {
        expect(onionSkinLayers(5, 10, 'off', range)).toEqual([]);
        expect(onionSkinLayers(0, 1, 'both', range)).toEqual([]);
    });

    it('fades backward skins with the nearest frame strongest and painted last', () => {
        const layers = onionSkinLayers(5, 10, 'backward', range);
        expect(layers.map((l) => l.index)).toEqual([2, 3, 4]);
        expect(layers.every((l) => l.side === 'past')).toBe(true);
        expect(layers.map((l) => l.opacity)).toEqual([0.2, 0.4, 0.6].map((v) => expect.closeTo(v)));
    });

    it('stops at the sequence edges without wrapping', () => {
        expect(onionSkinLayers(1, 10, 'backward', range).map((l) => l.index)).toEqual([0]);
        expect(onionSkinLayers(0, 10, 'backward', range)).toEqual([]);
        expect(onionSkinLayers(9, 10, 'forward', range)).toEqual([]);
        expect(onionSkinLayers(8, 10, 'forward', range).map((l) => l.index)).toEqual([9]);
    });

    it('reaches the first and last frames with the All choices', () => {
        const all = { ...range, backwardAll: true, forwardAll: true };
        const layers = onionSkinLayers(3, 6, 'both', all);
        expect(layers.filter((l) => l.side === 'past').map((l) => l.index)).toEqual([0, 1, 2]);
        expect(layers.filter((l) => l.side === 'future').map((l) => l.index)).toEqual([5, 4]);
    });

    it('cycles modes for the shortcut', () => {
        expect(nextOnionSkinMode('off')).toBe('backward');
        expect(nextOnionSkinMode('backward')).toBe('forward');
        expect(nextOnionSkinMode('forward')).toBe('both');
        expect(nextOnionSkinMode('both')).toBe('off');
    });
});
