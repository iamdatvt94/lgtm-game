import { loadQuickJS } from './quickjs';
import { judge } from './sandbox';
import type { JudgeRequest, JudgeResult } from './types';

export type WorkerReply = { id: number } & ({ result: JudgeResult } | { error: string });

addEventListener('message', async (event: MessageEvent<{ id: number; request: JudgeRequest }>) => {
  const { id, request } = event.data;
  let reply: WorkerReply;
  try {
    reply = { id, result: judge(await loadQuickJS(), request) };
  } catch (error) {
    reply = { id, error: error instanceof Error ? error.message : String(error) };
  }
  postMessage(reply);
});
