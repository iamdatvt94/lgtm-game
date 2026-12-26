import { loadQuickJS } from './quickjs';
import { judge } from './sandbox';
import type { JudgeRequest, JudgeResult } from './types';

export type WorkerRequest = { id: number; request: JudgeRequest };
/** `running` says whose code is about to run, so that the page knows whom to blame for a hang. */
export type WorkerReply = { id: number } & (
  { running: 'input' | 'puzzle' } | { result: JudgeResult } | { error: string }
);

const reply = (message: WorkerReply) => postMessage(message);

addEventListener('message', async ({ data }: MessageEvent<WorkerRequest>) => {
  const { id, request } = data;
  try {
    const quickjs = await loadQuickJS();
    reply({ id, running: 'input' });
    const result = judge(quickjs, request, () => reply({ id, running: 'puzzle' }));
    reply({ id, result });
  } catch (error) {
    reply({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
