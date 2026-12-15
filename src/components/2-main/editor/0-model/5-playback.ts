import { type PlaybackState } from "./0-types";

export interface PlaybackFrameTiming {
    durationMs: number;
}

/**
 * Pure playback advance: accumulate `dtMs`, step frames while the accumulated
 * time covers the current frame duration (scaled by speed). Pass counting:
 * the sequence "passes" once per wrap from the last frame to the first.
 * Effective total passes: loop off = 1; loop on with loopCount 0/undefined =
 * infinite; loop on with loopCount N = N passes. When the allowed passes are
 * exhausted, playback stops paused on the last frame.
 */
export function advancePlayback(state: PlaybackState, frames: readonly PlaybackFrameTiming[], dtMs: number): PlaybackState {
    if (!state.isPlaying || frames.length === 0 || dtMs <= 0) {
        return state;
    }
    const speed = state.speed > 0 ? state.speed : 1;
    const finitePasses = state.loop ? (state.loopCount ?? 0) : 1;
    let accMs = state.accMs + dtMs * speed;
    let index = state.frameIndex;
    let completedPasses = state.completedPasses ?? 0;

    // Guard against pathological dt (tab was hidden) turning into a huge loop.
    let guard = frames.length * 4 + 8;
    while (guard-- > 0) {
        const duration = Math.max(1, frames[index]?.durationMs ?? 100);
        if (accMs < duration) {
            break;
        }
        accMs -= duration;
        if (index + 1 >= frames.length) {
            completedPasses++;
            if (finitePasses > 0 && completedPasses >= finitePasses) {
                return { ...state, frameIndex: frames.length - 1, isPlaying: false, accMs: 0, completedPasses };
            }
            index = 0;
        } else {
            index++;
        }
    }

    if (index === state.frameIndex && accMs === state.accMs && completedPasses === (state.completedPasses ?? 0)) {
        return state;
    }
    return { ...state, frameIndex: index, accMs, completedPasses };
}

export function clampFrameIndex(index: number, frameCount: number): number {
    if (frameCount <= 0) {
        return 0;
    }
    return Math.min(Math.max(0, index), frameCount - 1);
}
