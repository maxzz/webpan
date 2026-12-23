export interface RgbaRaster {
    width: number;
    height: number;
    data: Uint8ClampedArray | Uint8Array;
}

export interface GridSuggestion {
    cols: number;
    rows: number;
    /** Quality in 0..1: the weaker of the two axes' mean gutter transparency. */
    score: number;
}

const MAX_CELLS_PER_AXIS = 32;

/**
 * Minimum mean gutter transparency per axis. Kept lenient on purpose: a few
 * stray opaque pixels (sword tips, cape edges, antialiasing) that spill into a
 * gutter must not disqualify the real layout.
 */
const MIN_AXIS_SCORE = 0.9;

/**
 * Every uniform NxM layout whose internal boundaries land on (near-)transparent
 * gutters, best first. 2D grids rank above 1xN / Nx1 strips, then by score, then
 * by cell count. Empty when no convincing grid exists.
 *
 * This is a pure function over an RGBA raster so it can be unit-tested
 * without a canvas. The caller always confirms the result with the user and can
 * pick any of the returned candidates.
 */
export function detectGridCandidates(raster: RgbaRaster): GridSuggestion[] {
    const { width, height, data } = raster;
    if (width < 2 || height < 2 || data.length < width * height * 4) {
        return [];
    }

    const colZero = columnTransparency(width, height, data);
    const rowZero = rowTransparency(width, height, data);

    const colScores = divisorScores(colZero, width);
    const rowScores = divisorScores(rowZero, height);

    const out: GridSuggestion[] = [];
    for (const [cols, colScore] of colScores) {
        for (const [rows, rowScore] of rowScores) {
            if (cols === 1 && rows === 1) continue;
            const score = Math.min(colScore, rowScore);
            if (score < MIN_AXIS_SCORE) continue;
            out.push({ cols, rows, score });
        }
    }

    const isStrip = (g: GridSuggestion) => g.cols === 1 || g.rows === 1;
    out.sort((a, b) =>
        (Number(isStrip(a)) - Number(isStrip(b))) ||
        (b.score - a.score) ||
        (b.cols * b.rows - a.cols * a.rows)
    );
    return out;
}

/** Best single suggestion, or null when no convincing grid exists. */
export function detectGrid(raster: RgbaRaster): GridSuggestion | null {
    return detectGridCandidates(raster)[0] ?? null;
}

/** Boundary score for every cell count along one axis that divides `length` evenly. */
function divisorScores(transparency: Float32Array, length: number): Map<number, number> {
    const scores = new Map<number, number>();
    for (let cells = 1; cells <= MAX_CELLS_PER_AXIS && cells <= length; cells++) {
        if (length % cells !== 0) continue;
        scores.set(cells, boundaryScore(transparency, length, cells));
    }
    return scores;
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
