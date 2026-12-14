export interface RgbaRaster {
    width: number;
    height: number;
    data: Uint8ClampedArray | Uint8Array;
}

export interface GridSuggestion {
    cols: number;
    rows: number;
    score: number;
}

const MAX_CELLS_PER_AXIS = 32;

/**
 * Auto-detect a uniform NxM sprite grid by looking for fully transparent
 * gutters on the candidate cell boundaries. Returns the densest divisor pair
 * whose internal boundaries all land on transparent lines, or null when no
 * convincing grid exists (the caller then asks the user for cols/rows).
 *
 * This is a pure function over an RGBA raster so it can be unit-tested
 * without a canvas. The caller always confirms the result with the user.
 */
export function detectGrid(raster: RgbaRaster): GridSuggestion | null {
    const { width, height, data } = raster;
    if (width < 2 || height < 2 || data.length < width * height * 4) {
        return null;
    }

    const colZero = columnTransparency(width, height, data);
    const rowZero = rowTransparency(width, height, data);

    let best: GridSuggestion | null = null;
    for (let cols = 1; cols <= MAX_CELLS_PER_AXIS; cols++) {
        if (width % cols !== 0) continue;
        const colScore = boundaryScore(colZero, width, cols);
        if (colScore < 0.99) continue;
        const cellW = width / cols;
        if (cellW < 1) continue;
        for (let rows = 1; rows <= MAX_CELLS_PER_AXIS; rows++) {
            if (height % rows !== 0) continue;
            if (cols === 1 && rows === 1) continue;
            const rowScore = boundaryScore(rowZero, height, rows);
            if (rowScore < 0.99) continue;
            const score = Math.min(colScore, rowScore);
            const cells = cols * rows;
            if (!best || cells > best.cols * best.rows || (cells === best.cols * best.rows && score > best.score)) {
                best = { cols, rows, score };
            }
        }
    }
    // A 1xN / Nx1 strip is a legitimate suggestion only if the other axis
    // boundaries are perfect gutters too -- boundaryScore(1 cell) === 1, so
    // require at least one real split on some axis (already guaranteed by
    // skipping 1x1). Prefer a real 2D grid when one exists.
    return best;
}

/** Fraction of transparent pixels per column (alpha === 0). */
function columnTransparency(width: number, height: number, data: Uint8ClampedArray | Uint8Array): Float32Array {
    const counts = new Float32Array(width);
    for (let y = 0; y < height; y++) {
        const rowOffset = y * width * 4 + 3;
        for (let x = 0; x < width; x++) {
            if (data[rowOffset + x * 4] === 0) {
                counts[x] = counts[x]! + 1;
            }
        }
    }
    for (let x = 0; x < width; x++) {
        counts[x] = counts[x]! / height;
    }
    return counts;
}

function rowTransparency(width: number, height: number, data: Uint8ClampedArray | Uint8Array): Float32Array {
    const counts = new Float32Array(height);
    for (let y = 0; y < height; y++) {
        const rowOffset = y * width * 4 + 3;
        let transparent = 0;
        for (let x = 0; x < width; x++) {
            if (data[rowOffset + x * 4] === 0) {
                transparent++;
            }
        }
        counts[y] = transparent / width;
    }
    return counts;
}

/**
 * Mean transparency at internal cell boundaries. A boundary counts as "on a
 * gutter" when any sampling line within +-2 px of it is fully transparent,
 * which tolerates gutters of a few px placed either side of the exact split.
 */
function boundaryScore(transparency: Float32Array, length: number, cells: number): number {
    if (cells <= 1) {
        return 1;
    }
    const cell = length / cells;
    let sum = 0;
    let count = 0;
    for (let i = 1; i < cells; i++) {
        const boundary = Math.round(i * cell);
        let bestAtBoundary = 0;
        for (let d = -2; d <= 2; d++) {
            const pos = boundary + d;
            if (pos >= 0 && pos < length) {
                bestAtBoundary = Math.max(bestAtBoundary, transparency[pos]!);
            }
        }
        sum += bestAtBoundary;
        count++;
    }
    return count > 0 ? sum / count : 1;
}

/** Uniform grid rects for `cols x rows` over a `width x height` sheet, row-major. */
export function gridRects(width: number, height: number, cols: number, rows: number): { x: number; y: number; w: number; h: number }[] {
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    const cellW = Math.floor(width / cols);
    const cellH = Math.floor(height / rows);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = c * cellW;
            const y = r * cellH;
            const w = c === cols - 1 ? width - x : cellW;
            const h = r === rows - 1 ? height - y : cellH;
            rects.push({ x, y, w, h });
        }
    }
    return rects;
}
