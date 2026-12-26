import type { JudgeRequest, JudgeResult } from './types';
import type { WorkerReply } from './worker';

/** Last resort when the worker itself hangs. Normal infinite loops end inside the sandbox. */
const WATCHDOG_MS = 15_000;

export interface Judge {
  /** Rejects only when the engine is broken. Bad player input resolves to `invalid`. */
  judge(request: JudgeRequest): Promise<JudgeResult>;
  dispose(): void;
}

type Pending = { resolve(result: JudgeResult): void; reject(error: Error): void; timer: number };

export function createJudge(
  spawn: () => Worker = () =>
    new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
): Judge {
  const pending = new Map<number, Pending>();
  let nextId = 0;
  let worker: Worker | undefined;

  const reset = (error: Error) => {
    worker?.terminate();
    worker = undefined;
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  };

  const start = () => {
    const created = spawn();
    created.addEventListener('message', ({ data }: MessageEvent<WorkerReply>) => {
      const request = pending.get(data.id);
      if (!request) return;
      pending.delete(data.id);
      clearTimeout(request.timer);
      if ('result' in data) request.resolve(data.result);
      else request.reject(new Error(data.error));
    });
    created.addEventListener('error', () => reset(new Error('The sandbox failed to start.')));
    return created;
  };

  return {
    judge: (request) =>
      new Promise((resolve, reject) => {
        worker ??= start();
        const id = nextId++;
        const timer = setTimeout(
          () => reset(new Error('The sandbox stopped responding.')),
          WATCHDOG_MS,
        ) as unknown as number;
        pending.set(id, { resolve, reject, timer });
        worker.postMessage({ id, request });
      }),
    dispose: () => reset(new Error('The sandbox was closed.')),
  };
}
