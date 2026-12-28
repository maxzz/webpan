/**
 * Leading text shared by all frame names, without the frame number and extension:
 * `walk_00.png`, `walk_01.png` -> `walk_`; `walk_00.png`, `run_00.png` -> `` (nothing shared).
 */
export function commonFramePrefix(names: readonly string[]): string {
    if (names.length === 0) {
        return '';
    }
    // The extension must start with a letter, so that "hero v1.2_0000" is not cut at the dot.
    const bases = names.map((name) => name.replace(/\.[a-z][a-z0-9]{1,4}$/i, ''));
    let common = bases[0]!;
    for (const base of bases) {
        let length = 0;
        while (length < common.length && common[length] === base[length]) {
            length++;
        }
        common = common.slice(0, length);
    }
    return common.replace(/\d+$/, '');
}

/** Replace the shared prefix. Distinct names stay distinct, because only the text they share changes. */
export function replaceFramePrefix(name: string, currentPrefix: string, nextPrefix: string): string {
    return nextPrefix + name.slice(currentPrefix.length);
}

/** A prefix of only digits and separators would make every frame its own group when grouping by prefix. */
export function isValidFramePrefix(prefix: string): boolean {
    return /[^\d\s_-]/.test(prefix);
}
