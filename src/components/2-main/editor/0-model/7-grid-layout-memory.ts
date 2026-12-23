/** Last confirmed sprite-grid layout, keyed by sheet size (`1024x1024`). */

export interface GridLayout {
    cols: number;
    rows: number;
}

export type GridLayoutMap = Record<string, GridLayout>;

const STORAGE_ID = "webpan__grid-layout-by-size__v1";

export function gridSizeKey(width: number, height: number): string {
    return `${width}x${height}`;
}

/** True when `cols x rows` can tile a `width x height` sheet into more than one cell. */
export function layoutFitsSize(width: number, height: number, cols: number, rows: number): boolean {
    return Number.isInteger(width) && Number.isInteger(height)
        && Number.isInteger(cols) && Number.isInteger(rows)
        && width > 0 && height > 0
        && cols >= 1 && rows >= 1
        && cols <= width && rows <= height
        && cols * rows >= 2
        && width % cols === 0 && height % rows === 0;
}

export function parseGridLayoutMap(raw: unknown): GridLayoutMap {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return {};
    }
    const out: GridLayoutMap = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        if (!/^\d+x\d+$/.test(key) || !value || typeof value !== "object") {
            continue;
        }
        const cols = (value as GridLayout).cols;
        const rows = (value as GridLayout).rows;
        const [w, h] = key.split("x").map(Number);
        if (layoutFitsSize(w!, h!, cols, rows)) {
            out[key] = { cols, rows };
        }
    }
    return out;
}

/**
 * Put a remembered layout first. Detection candidates stay available after it.
 * When the remembered layout is already among the candidates, it is moved to
 * the front; otherwise it is inserted as its own entry.
 */
export function preferRememberedLayout<T extends GridLayout>(
    candidates: readonly T[],
    remembered: GridLayout | null,
    makeRemembered: (layout: GridLayout) => T,
): T[] {
    if (!remembered) {
        return [...candidates];
    }
    const rest = candidates.filter((g) => g.cols !== remembered.cols || g.rows !== remembered.rows);
    const hit = candidates.find((g) => g.cols === remembered.cols && g.rows === remembered.rows);
    return [hit ?? makeRemembered(remembered), ...rest];
}

function readMap(): GridLayoutMap {
    try {
        const raw = localStorage.getItem(STORAGE_ID);
        return raw ? parseGridLayoutMap(JSON.parse(raw) as unknown) : {};
    } catch {
        return {};
    }
}

export function recalledGridLayout(width: number, height: number): GridLayout | null {
    if (typeof localStorage === "undefined") {
        return null;
    }
    const layout = readMap()[gridSizeKey(width, height)];
    return layout && layoutFitsSize(width, height, layout.cols, layout.rows) ? layout : null;
}

export function rememberGridLayout(width: number, height: number, cols: number, rows: number): void {
    if (typeof localStorage === "undefined" || !layoutFitsSize(width, height, cols, rows)) {
        return;
    }
    try {
        const map = readMap();
        map[gridSizeKey(width, height)] = { cols, rows };
        localStorage.setItem(STORAGE_ID, JSON.stringify(map));
    } catch {
        // Quota or private mode: the next open simply falls back to detection.
    }
}
