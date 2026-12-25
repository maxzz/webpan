import { atom } from "jotai";

export const isOpenExportDialogAtom = atom(false);

//---------------------------------------------------------------------------

export type ExportFormat = 'png' | 'gif' | 'webp';
export type ExportScope = 'current' | 'all' | 'selected';
export type StillFormat = 'png' | 'webp';

export type GifLoopMode = 'forever' | 'once' | 'count';
export type GifDither = 'none' | 'floyd-steinberg' | 'ordered';

export interface GifOptions {
    loopMode: GifLoopMode;
    loopCount: number;       // Used when loopMode is 'count'
    overrideDelay: boolean;  // Off = per-frame durations from the document
    delayMs: number;
    colors: number;          // Palette size per frame, including the transparent entry
    dither: GifDither;
    scale: number;
    transparent: boolean;
    matteColor: string;      // Fills transparent areas when `transparent` is off
}

export type WebpMode = 'animation' | 'sprite' | 'frames';

/** 'lossless' or a lossy quality 0..100. */
export type WebpQuality = 'lossless' | number;

export interface WebpOptions {
    mode: WebpMode;
    stillFormat: StillFormat; // Sprite and separate frames can be saved as PNG too
    quality: WebpQuality;
}

export type SpriteGridMode = 'auto' | 'columns' | 'rows';

export interface SpriteOptions {
    gridMode: SpriteGridMode;
    count: number;   // Number of columns or rows, depending on gridMode
    padding: number; // Around the whole sheet, px
    spacing: number; // Between cells, px
    saveJson: boolean; // Save a ZIP with the sheet and its PixiJS-compatible JSON
}
