import { type GroupingMode, type RawFrameSpec } from "./0-types";

export interface SequenceSpec {
    id: string;
    name: string;
    frames: RawFrameSpec[];
}

const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function naturalCompare(a: string, b: string): number {
    return naturalCollator.compare(a, b);
}

export function naturalSortNames<T>(items: T[], getName: (item: T) => string): T[] {
    return [...items].sort((a, b) => naturalCompare(getName(a), getName(b)));
}

/** `walk_02.png` -> `walk`, `run-3` -> `run`, `idle` -> `idle`, `1.png` -> `1`. */
export function framePrefix(name: string): string {
    const base = name.split(/[\\/]/).pop() ?? name;
    const noExt = base.replace(/\.[^.]*$/, '');
    const stripped = noExt.replace(/[_-]?\d+$/, '');
    return stripped.length > 0 ? stripped : noExt;
}

/**
 * Build sequences from raw frame specs according to the grouping mode:
 * - `A`: group by filename prefix, natural-sort within a group; one group degenerates to `B`.
 * - `B`: a single natural-sorted sequence.
 * - `C`: a single sequence in the given (JSON) order.
 */
export function buildSequences(rawFrames: RawFrameSpec[], mode: GroupingMode): SequenceSpec[] {
    if (rawFrames.length === 0) {
        return [];
    }
    if (mode === 'C') {
        return [{ id: 'seq-0', name: 'Sequence', frames: [...rawFrames] }];
    }
    if (mode === 'B') {
        return [{ id: 'seq-0', name: 'Sequence', frames: naturalSortNames(rawFrames, (f) => f.name) }];
    }

    const groups = new Map<string, RawFrameSpec[]>();
    for (const frame of rawFrames) {
        const prefix = framePrefix(frame.name);
        const list = groups.get(prefix);
        if (list) {
            list.push(frame);
        } else {
            groups.set(prefix, [frame]);
        }
    }
    if (groups.size <= 1) {
        return [{ id: 'seq-0', name: 'Sequence', frames: naturalSortNames(rawFrames, (f) => f.name) }];
    }
    return [...groups.entries()]
        .sort(([a], [b]) => naturalCompare(a, b))
        .map(([name, frames], index) => ({
            id: `seq-${index}`,
            name,
            frames: naturalSortNames(frames, (f) => f.name),
        }));
}
