// wasm-webp has no loop count option and writes a wrong duration for the last
// frame (the average of the others). Both are plain header fields, fixed here.

/**
 * Set the loop count (0 = forever, N = N plays) and the last frame's duration in place.
 * The last duration is derived from the total because libwebp merges identical neighbours.
 * Files without animation chunks are left as is.
 */
export function fixWebpAnimation(bytes: Uint8Array, loopCount: number, totalMs: number): void {
    let precedingMs = 0;
    let lastDurationAt = -1;

    // RIFF header is 12 bytes; then chunks: fourcc, uint32 size, payload padded to an even size.
    for (let at = 12; at + 8 <= bytes.length;) {
        const id = String.fromCharCode(...bytes.subarray(at, at + 4));
        const size = readUint(bytes, at + 4, 4);
        if (id === 'ANIM') {
            writeUint(bytes, at + 8 + 4, 2, Math.min(65535, loopCount)); // After the background color
        } else if (id === 'ANMF') {
            if (lastDurationAt >= 0) {
                precedingMs += readUint(bytes, lastDurationAt, 3);
            }
            lastDurationAt = at + 8 + 12; // After x, y, width, height (3 bytes each)
        }
        at += 8 + size + (size & 1);
    }

    if (lastDurationAt >= 0) {
        writeUint(bytes, lastDurationAt, 3, Math.min(0xffffff, Math.max(0, totalMs - precedingMs)));
    }
}

function readUint(bytes: Uint8Array, at: number, length: number): number {
    let value = 0;
    for (let i = length - 1; i >= 0; i--) {
        value = value * 256 + bytes[at + i]!;
    }
    return value;
}

function writeUint(bytes: Uint8Array, at: number, length: number, value: number): void {
    for (let i = 0; i < length; i++) {
        bytes[at + i] = Math.floor(value / 256 ** i) & 0xff;
    }
}
