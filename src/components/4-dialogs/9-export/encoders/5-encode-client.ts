import { type EncodeRequest, type EncodeResponse } from "./4-encode-worker";

export type SendToEncoder = (request: EncodeRequest) => Promise<Uint8Array<ArrayBuffer> | undefined>;

/**
 * Run `job` with its own encoding worker, started on the first request.
 * The worker is stopped when the job ends or `signal` aborts.
 */
export async function withEncoder<T>(signal: AbortSignal, job: (send: SendToEncoder) => Promise<T>): Promise<T> {
    let started: Worker | null = null;

    const send: SendToEncoder = (request) => new Promise(
        (resolve, reject) => {
            if (signal.aborted) {
                reject(signal.reason);
                return;
            }
            const worker = started ??= new Worker(new URL('./4-encode-worker.ts', import.meta.url), { type: 'module' });
            const onAbort = () => reject(signal.reason);
            signal.addEventListener('abort', onAbort, { once: true });

            worker.onmessage = ({ data }: MessageEvent<EncodeResponse>) => {
                signal.removeEventListener('abort', onAbort);
                if (data.error !== undefined) {
                    reject(new Error(data.error));
                } else {
                    resolve(data.bytes);
                }
            };
            worker.onerror = (event) => {
                signal.removeEventListener('abort', onAbort);
                reject(new Error(event.message || 'The encoder failed to start.'));
            };
            worker.postMessage(request, 'rgba' in request ? [request.rgba.buffer] : []);
        }
    );

    try {
        return await job(send);
    } finally {
        (started as Worker | null)?.terminate();
    }
}
