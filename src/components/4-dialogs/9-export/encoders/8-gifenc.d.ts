// gifenc ships without types. Only the parts used here are declared.
declare module "gifenc" {
    export interface GifFrameOptions {
        palette?: number[][];
        transparent?: boolean;
        transparentIndex?: number;
        delay?: number;   // ms
        repeat?: number;  // First frame only: -1 = once, 0 = forever, N = stored loop count
        dispose?: number;
    }

    export interface GifStream {
        writeFrame(index: Uint8Array, width: number, height: number, options?: GifFrameOptions): void;
        finish(): void;
        bytes(): Uint8Array<ArrayBuffer>;
    }

    export function GIFEncoder(options?: { initialCapacity?: number; auto?: boolean; }): GifStream;
    export function quantize(rgba: Uint8Array, maxColors: number, options?: { format?: 'rgb565' | 'rgb444' | 'rgba4444'; }): number[][];
}
