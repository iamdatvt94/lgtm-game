import { loadQuickJS } from './quickjs';
import { judge } from './sandbox';
import type { JudgeRequest, JudgeResult } from './types';

export type WorkerRequest = { id: number; request: JudgeRequest };
/** `running` says whose code is about to run, so that the page knows whom to blame for a hang. */
export type WorkerReply = { id: number } & (
  { running: 'input' | 'puzzle' } | { result: JudgeResult } | { error: string }
);

const reply = (message: WorkerReply) => postMessage(message);

async function handle({ id, request }: WorkerRequest): Promise<void> {
  try {
    const quickjs = await loadQuickJS();
    reply({ id, running: 'input' });
    const result = judge(quickjs, request, () => reply({ id, running: 'puzzle' }));
    reply({ id, result });
  } catch (error) {
    reply({ id, error: error instanceof Error ? error.message : String(error) });
  }
}

let queue = Promise.resolve();
addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  // One at a time, and each request asks for the module itself: the request before it may have
  // broken and discarded the module, and a module that was loaded earlier must not be used again.
  queue = queue.then(() => handle(data));
});
