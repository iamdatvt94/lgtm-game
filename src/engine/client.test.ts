import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createJudge } from './client';
import type { JudgeRequest, JudgeResult } from './types';
import type { WorkerReply } from './worker';

class FakeWorker extends EventTarget {
  received: number[] = [];
  terminated = false;
  postMessage({ id }: { id: number }) {
    this.received.push(id);
  }
  terminate() {
    this.terminated = true;
  }
  reply(data: WorkerReply) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
}

const request: JudgeRequest = { fn: 'f', reference: '', after: '', accepts: '', input: '' };
const result: JudgeResult = { kind: 'invalid', reason: 'a result' };

let workers: FakeWorker[];
const create = () =>
  createJudge(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker as unknown as Worker;
  });

beforeEach(() => {
  workers = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('waits for a slow load, then stops input that hangs and keeps the other requests', async () => {
  const engine = create();
  const hanging = engine.judge(request);
  const waiting = engine.judge(request);
  vi.advanceTimersByTime(50_000);
  expect(workers).toHaveLength(1);

  workers[0]!.reply({ id: 0, running: 'input' });
  vi.advanceTimersByTime(3_000);
  expect(await hanging).toEqual({
    kind: 'invalid',
    reason: 'That input takes too long to build.',
  });
  expect(workers[0]!.terminated).toBe(true);
  expect(workers[1]!.received).toEqual([1]);
  workers[1]!.reply({ id: 1, result });
  expect(await waiting).toBe(result);
  expect(vi.getTimerCount()).toBe(0);
});

it('reports a hang in puzzle code as a failure', async () => {
  const hanging = create().judge(request);
  workers[0]!.reply({ id: 0, running: 'input' });
  workers[0]!.reply({ id: 0, running: 'puzzle' });
  vi.advanceTimersByTime(15_000);
  await expect(hanging).rejects.toThrow('stopped responding');
});

it('does not take a verdict that arrives after a request was stopped', async () => {
  const engine = create();
  const verdict: JudgeResult = {
    kind: 'different',
    input: '1',
    expected: { type: 'timeout' },
    actual: { type: 'throw', message: '' },
  };
  const input = engine.judge(request);
  workers[0]!.reply({ id: 0, running: 'input' });
  vi.advanceTimersByTime(3_000);
  workers[0]!.reply({ id: 0, result: verdict });
  expect((await input).kind).toBe('invalid');

  const puzzle = engine.judge(request);
  workers[1]!.reply({ id: 1, running: 'puzzle' });
  vi.advanceTimersByTime(15_000);
  workers[1]!.reply({ id: 1, result: verdict });
  await expect(puzzle).rejects.toThrow('stopped responding');
});

it('replaces a worker that reports an error', async () => {
  const engine = create();
  const failing = engine.judge(request);
  workers[0]!.reply({ id: 0, error: 'broken' });
  await expect(failing).rejects.toThrow('broken');

  const next = engine.judge(request);
  expect(workers).toHaveLength(2);
  workers[1]!.reply({ id: 1, result });
  expect(await next).toBe(result);
});

it('ignores late events of a replaced worker', async () => {
  const engine = create();
  const failing = engine.judge(request);
  workers[0]!.dispatchEvent(new Event('error'));
  await expect(failing).rejects.toThrow('failed to start');

  const next = engine.judge(request);
  workers[0]!.dispatchEvent(new Event('error'));
  workers[0]!.reply({ id: 1, error: 'late' });
  workers[1]!.reply({ id: 1, result });
  expect(await next).toBe(result);
});
