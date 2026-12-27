import { REFUSALS, type JudgeRequest, type JudgeResult } from './types';
import type { WorkerReply, WorkerRequest } from './worker';

/**
 * How long the worker may stay silent. Ordinary infinite loops end inside the sandbox. This is for
 * loops in native code, such as `indexOf` on a huge array-like object, which it cannot interrupt.
 */
const PATIENCE_MS = { loading: 60_000, input: 3_000, puzzle: 15_000 };

export interface Judge {
  /** Rejects only when the engine is broken. Bad player input resolves to `invalid`. */
  judge(request: JudgeRequest): Promise<JudgeResult>;
  dispose(): void;
}

type Pending = {
  request: JudgeRequest;
  resolve(result: JudgeResult): void;
  reject(error: Error): void;
};

export function createJudge(
  spawn: () => Worker = () =>
    new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
): Judge {
  const pending = new Map<number, Pending>();
  let nextId = 0;
  let worker: Worker | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;

  const watch = (ms: number, onSilence: () => void) => {
    clearTimeout(watchdog);
    watchdog = setTimeout(onSilence, ms);
  };
  const watchLoading = () =>
    watch(PATIENCE_MS.loading, () => fail(new Error('The sandbox did not load.')));

  const stop = () => {
    clearTimeout(watchdog);
    worker?.terminate();
    worker = undefined;
  };

  const fail = (error: Error) => {
    stop();
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  };

  const send = (id: number, request: JudgeRequest) => {
    worker ??= start();
    worker.postMessage({ id, request } satisfies WorkerRequest);
  };

  /** Drops a worker that hangs or is broken. The other requests start again in a new one. */
  const replaceWorker = () => {
    stop();
    if (pending.size > 0) watchLoading();
    for (const [id, { request }] of pending) send(id, request);
  };

  const start = () => {
    const created = spawn();
    created.addEventListener('message', ({ data }: MessageEvent<WorkerReply>) => {
      const current = pending.get(data.id);
      // Events that were already queued still arrive after a worker is terminated.
      if (created !== worker || !current) return;
      if ('running' in data) {
        watch(PATIENCE_MS[data.running], () => {
          pending.delete(data.id);
          if (data.running === 'input')
            current.resolve({ kind: 'invalid', reason: REFUSALS.tooSlow });
          else current.reject(new Error('The sandbox stopped responding.'));
          replaceWorker();
        });
        return;
      }
      pending.delete(data.id);
      if ('error' in data) {
        current.reject(new Error(data.error));
        replaceWorker();
      } else {
        current.resolve(data.result);
        if (pending.size > 0) watchLoading();
        else clearTimeout(watchdog);
      }
    });
    created.addEventListener('error', () => {
      if (created === worker) fail(new Error('The sandbox failed to start.'));
    });
    return created;
  };

  return {
    judge: (request) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        send(id, request);
        if (pending.size === 0) watchLoading();
        pending.set(id, { request, resolve, reject });
      }),
    dispose: () => fail(new Error('The sandbox was closed.')),
  };
}
