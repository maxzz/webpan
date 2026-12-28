import { describe, expect, it } from "vitest";
import { parsePixiSheet } from "./1-pixi-json";
import { buildSequences, framePrefix } from "./2-grouping";
import { detectGrid, detectGridCandidates, gridRects } from "./3-grid-detect";
import { baseNameNoExt, classifyFiles, matchAtlasImage, matchSeparateFrames } from "./4-classify";
import { advancePlayback } from "./5-playback";
import { commonFramePrefix, isValidFramePrefix, replaceFramePrefix } from "./8-frame-names";
import { renameDocumentFrames } from "../3-decode/3-build-document";
import { type RawFrameSpec, type StoredDocument } from "./0-types";

function spec(name: string): RawFrameSpec {
    return { id: name, name, durationMs: 100, width: 8, height: 8, blobKey: 'k' };
}

describe('parsePixiSheet', () => {
    it('parses a TexturePacker/Pixi sheet with defaults', () => {
        const sheet = parsePixiSheet({
            frames: {
                'walk_00.png': { frame: { x: 0, y: 0, w: 16, h: 20 }, rotated: false, trimmed: false },
                'walk_01.png': { frame: { x: 20, y: 0, w: 10, h: 12 }, rotated: true, trimmed: true, spriteSourceSize: { x: 2, y: 3, w: 10, h: 12 }, sourceSize: { w: 16, h: 20 } },
            },
            meta: { image: 'sheet.png', size: { w: 64, h: 32 }, scale: '1' },
        });
        expect(sheet.metaImage).toBe('sheet.png');
        expect(sheet.frames).toHaveLength(2);
        expect(sheet.frames[0]).toMatchObject({ name: 'walk_00.png', rotated: false, sourceSize: { w: 16, h: 20 } });
        expect(sheet.frames[1]).toMatchObject({ name: 'walk_01.png', rotated: true, trimmed: true, spriteSourceSize: { x: 2, y: 3, w: 10, h: 12 } });
    });

    it('reads frame durations and ignores missing or invalid ones', () => {
        const frame = { x: 0, y: 0, w: 4, h: 4 };
        const sheet = parsePixiSheet({ frames: { a: { frame, duration: 250 }, b: { frame }, c: { frame, duration: 0 }, d: { frame, duration: '90' } } });
        expect(sheet.frames.map((f) => f.durationMs)).toEqual([250, undefined, undefined, undefined]);
    });

    it('rejects invalid sheets', () => {
        expect(() => parsePixiSheet({})).toThrow();
        expect(() => parsePixiSheet({ frames: {} })).toThrow();
        expect(() => parsePixiSheet({ frames: { 'a.png': { frame: { x: 0, y: 0, w: 0, h: 4 } } } })).toThrow();
    });
});

describe('grouping', () => {
    it('framePrefix strips extension and trailing number', () => {
        expect(framePrefix('walk_02.png')).toBe('walk');
        expect(framePrefix('run-3')).toBe('run');
        expect(framePrefix('idle')).toBe('idle');
        expect(framePrefix('1.png')).toBe('1');
    });

    it('A groups by prefix and natural-sorts', () => {
        const seqs = buildSequences([spec('run_10.png'), spec('walk_02.png'), spec('run_2.png'), spec('walk_01.png')], 'A');
        expect(seqs.map((s) => s.name)).toEqual(['run', 'walk']);
        expect(seqs[0]?.frames.map((f) => f.name)).toEqual(['run_2.png', 'run_10.png']);
    });

    it('A with a single prefix degenerates to B', () => {
        const seqs = buildSequences([spec('walk_10.png'), spec('walk_2.png')], 'A');
        expect(seqs).toHaveLength(1);
        expect(seqs[0]?.frames.map((f) => f.name)).toEqual(['walk_2.png', 'walk_10.png']);
    });

    it('B natural-sorts all, C keeps order', () => {
        const frames = [spec('b10.png'), spec('a2.png')];
        expect(buildSequences(frames, 'B')[0]?.frames.map((f) => f.name)).toEqual(['a2.png', 'b10.png']);
        expect(buildSequences(frames, 'C')[0]?.frames.map((f) => f.name)).toEqual(['b10.png', 'a2.png']);
    });
});

describe('detectGrid', () => {
    function rasterWithGutters(width: number, height: number, cols: number, rows: number): Uint8ClampedArray {
        const data = new Uint8ClampedArray(width * height * 4);
        const cellW = width / cols;
        const cellH = height / rows;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const onVBoundary = cols > 1 && x % cellW === 0;
                const onHBoundary = rows > 1 && y % cellH === 0;
                const alpha = (onVBoundary || onHBoundary) ? 0 : 255;
                const i = (y * width + x) * 4;
                data[i] = 200; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = alpha;
            }
        }
        return data;
    }

    it('detects a 3x2 grid with transparent gutters', () => {
        const got = detectGrid({ width: 48, height: 32, data: rasterWithGutters(48, 32, 3, 2) });
        expect(got?.cols).toBe(3);
        expect(got?.rows).toBe(2);
    });

    it('a few stray opaque pixels in the gutters do not collapse a 4x4 grid to 1x4', () => {
        const width = 64, height = 64, cols = 4, rows = 4;
        const data = rasterWithGutters(width, height, cols, rows);
        // Stray sprite pixels spilling into the internal vertical gutters (x=32, x=48).
        for (let y = 0; y < height; y += 33) {
            data[(y * width + 32) * 4 + 3] = 255;
            data[(y * width + 48) * 4 + 3] = 255;
        }
        const raster = { width, height, data };
        const got = detectGrid(raster);
        expect(got).toMatchObject({ cols: 4, rows: 4 });
        expect(detectGridCandidates(raster).map((g) => `${g.cols}x${g.rows}`)).toContain('1x4');
    });

    it('ranks 2D grids above 1xN strips and lists all plausible layouts', () => {
        const candidates = detectGridCandidates({ width: 48, height: 32, data: rasterWithGutters(48, 32, 3, 2) });
        expect(candidates[0]).toMatchObject({ cols: 3, rows: 2 });
        expect(candidates.some((g) => g.cols === 1 || g.rows === 1)).toBe(true);
        expect(candidates.findIndex((g) => g.cols === 1 || g.rows === 1)).toBeGreaterThan(0);
    });

    it('returns null for a fully opaque image', () => {
        const data = new Uint8ClampedArray(16 * 16 * 4).fill(255);
        expect(detectGrid({ width: 16, height: 16, data })).toBeNull();
    });

    it('gridRects tiles row-major', () => {
        expect(gridRects(10, 6, 2, 2)).toEqual([
            { x: 0, y: 0, w: 5, h: 3 }, { x: 5, y: 0, w: 5, h: 3 },
            { x: 0, y: 3, w: 5, h: 3 }, { x: 5, y: 3, w: 5, h: 3 },
        ]);
    });
});

describe('classify/pairing', () => {
    it('classifies by kind', () => {
        const gif = new File(['x'], 'a.gif', { type: 'image/gif' });
        const png = new File(['x'], 'b.png', { type: 'image/png' });
        const json = new File(['{}'], 'c.json', { type: 'application/json' });
        const txt = new File(['x'], 'd.txt', { type: 'text/plain' });
        const got = classifyFiles([gif, png, json, txt]);
        expect(got.animated.map((f) => f.name)).toEqual(['a.gif']);
        expect(got.stills.map((f) => f.name)).toEqual(['b.png']);
        expect(got.jsons.map((f) => f.name)).toEqual(['c.json']);
        expect(got.others.map((f) => f.name)).toEqual(['d.txt']);
        expect(baseNameNoExt('Sheet.PNG')).toBe('sheet');
    });

    it('matches atlas image by meta.image and separate frames by frame keys', () => {
        const sheet = parsePixiSheet({
            frames: { 'f1.png': { frame: { x: 0, y: 0, w: 4, h: 4 } }, 'f2.png': { frame: { x: 4, y: 0, w: 4, h: 4 } } },
            meta: { image: 'atlas.png' },
        });
        const stills = classifyFiles([new File([''], 'atlas.png'), new File([''], 'f1.png'), new File([''], 'f2.png')]).stills;
        expect(matchAtlasImage(sheet, stills)?.name).toBe('atlas.png');
        expect(matchSeparateFrames(sheet, stills)?.map((f) => f.name)).toEqual(['f1.png', 'f2.png']);
    });
});

describe('separate frames manifest', () => {
    it('pairs frames by "file" and keeps the saved names and durations', () => {
        const sheet = parsePixiSheet({
            title: 'hero.gif',
            frames: [
                { file: 'frame_0000.png', name: 'hero_0000.gif', durationMs: 40, width: 4, height: 6 },
                { file: 'frame_0001.png', name: 'hero_0001.gif', durationMs: 90, width: 4, height: 6 },
            ],
        });
        expect(sheet.title).toBe('hero.gif');
        expect(sheet.frames.map((f) => [f.name, f.durationMs])).toEqual([['hero_0000.gif', 40], ['hero_0001.gif', 90]]);

        const { stills } = classifyFiles([new File([''], 'frame_0001.png'), new File([''], 'frame_0000.png')]);
        expect(matchSeparateFrames(sheet, stills)?.map((f) => f.name)).toEqual(['frame_0000.png', 'frame_0001.png']);
        expect(matchAtlasImage(sheet, stills.slice(0, 1))).toBeNull();
    });

    it('rejects arrays that do not name image files', () => {
        expect(() => parsePixiSheet({ frames: [] })).toThrow();
        expect(() => parsePixiSheet({ frames: [{ name: 'a' }] })).toThrow();
    });
});

describe('frame prefix', () => {
    it('finds the shared text without the number and extension', () => {
        expect(commonFramePrefix(['walk_00.png', 'walk_01.png'])).toBe('walk_');
        expect(commonFramePrefix(['hero v1.2_0000', 'hero v1.2_0001'])).toBe('hero v1.2_');
        expect(commonFramePrefix(['a.png', 'a.png'])).toBe('a');
        expect(commonFramePrefix(['walk_00.png', 'run_00.png'])).toBe('');
        expect(commonFramePrefix(['1.png', '2.png'])).toBe('');
        expect(commonFramePrefix([])).toBe('');
    });

    it('replaces a shared prefix and adds one when nothing is shared', () => {
        expect(replaceFramePrefix('walk_01.png', 'walk_', 'run-')).toBe('run-01.png');
        expect(replaceFramePrefix('walk_01.png', '', 'hero_')).toBe('hero_walk_01.png');
    });

    it('rejects prefixes that would break grouping by prefix', () => {
        expect(['', '12', '_', ' - '].some(isValidFramePrefix)).toBe(false);
        expect(['a', 'hero_', '2x', 'герой'].every(isValidFramePrefix)).toBe(true);
    });

    it('renames stored and runtime frames, and the sequences built from them', () => {
        const rawFrames = [spec('walk_00'), spec('run_00'), spec('walk_01')];
        const stored: StoredDocument = {
            id: 'd', title: 'd', kind: 'sprite-json', groupingMode: 'A', activeSequenceId: 'seq-1',
            order: 0, createdAt: 0, blobs: [], rawFrames, fallback: false,
        };
        const sequences = buildSequences(rawFrames, 'A').map((seq) => ({
            ...seq,
            frames: seq.frames.map((f) => ({ ...f, canvas: null, bitmap: null, fallbackUrl: null })),
        }));
        const doc = { id: 'd', title: 'd', kind: stored.kind, groupingMode: stored.groupingMode, stored, sequences, activeSequenceId: 'seq-1', fallbackUrl: null };

        const renamed = renameDocumentFrames(doc, (name) => replaceFramePrefix(name, '', 'hero_'));
        expect(renamed.stored.rawFrames.map((f) => f.name)).toEqual(['hero_walk_00', 'hero_run_00', 'hero_walk_01']);
        expect(renamed.sequences.map((s) => [s.name, s.frames.map((f) => f.name)])).toEqual([
            ['hero_run', ['hero_run_00']],
            ['hero_walk', ['hero_walk_00', 'hero_walk_01']],
        ]);
        expect(renamed.activeSequenceId).toBe('seq-1');
    });
});

describe('advancePlayback', () => {
    const frames = [{ durationMs: 100 }, { durationMs: 100 }, { durationMs: 200 }];
    const base = { frameIndex: 0, isPlaying: true, speed: 1, loop: true, sequenceId: 's', accMs: 0 };

    it('advances by accumulated time and loops', () => {
        expect(advancePlayback(base, frames, 150).frameIndex).toBe(1);
        expect(advancePlayback(base, frames, 400).frameIndex).toBe(0);
    });

    it('stops at the end when loop is off and respects speed', () => {
        const stopped = advancePlayback({ ...base, loop: false }, frames, 1000);
        expect(stopped.frameIndex).toBe(2);
        expect(stopped.isPlaying).toBe(false);
        expect(advancePlayback({ ...base, speed: 2 }, frames, 60).frameIndex).toBe(1);
    });

    it('plays exactly N passes when loopCount is finite, then stops on the last frame', () => {
        const twice = { ...base, loop: true, loopCount: 2, completedPasses: 0 };
        const afterOne = advancePlayback(twice, frames, 400); // one full pass (100+100+200)
        expect(afterOne.frameIndex).toBe(0);
        expect(afterOne.isPlaying).toBe(true);
        expect(afterOne.completedPasses).toBe(1);
        const afterTwo = advancePlayback(afterOne, frames, 400);
        expect(afterTwo.frameIndex).toBe(2);
        expect(afterTwo.isPlaying).toBe(false);
        expect(afterTwo.completedPasses).toBe(2);
    });

    it('loopCount 1 plays once even with loop on; loopCount 0 loops forever', () => {
        const once = advancePlayback({ ...base, loop: true, loopCount: 1, completedPasses: 0 }, frames, 1000);
        expect(once.frameIndex).toBe(2);
        expect(once.isPlaying).toBe(false);

        const forever = advancePlayback({ ...base, loop: true, loopCount: 0, completedPasses: 0 }, frames, 1000);
        expect(forever.isPlaying).toBe(true);
    });

    it('loop off overrides a finite/infinite loopCount (single pass)', () => {
        const stopped = advancePlayback({ ...base, loop: false, loopCount: 0, completedPasses: 0 }, frames, 1000);
        expect(stopped.frameIndex).toBe(2);
        expect(stopped.isPlaying).toBe(false);
    });
});
