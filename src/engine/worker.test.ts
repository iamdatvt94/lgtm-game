import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { JudgeRequest } from './types';
import type { WorkerReply, WorkerRequest } from './worker';

// The module that loads first breaks on first use, as when the browser's stack runs out.
vi.mock('./quickjs', async (importOriginal) => {
  const real = await importOriginal<typeof import('./quickjs')>();
  const broken = {
    newRuntime() {
      throw new RangeError('Maximum call stack size exceeded');
    },
  };
  let current: Promise<unknown> = Promise.resolve(broken);
  return {
    loadQuickJS: () => current,
    discardQuickJS: () => {
      current = real.loadQuickJS();
    },
  };
});

const code = 'function f(x) { return x; }';
const request: JudgeRequest = {
  fn: 'f',
  reference: code,
  after: code,
  accepts: 'function accepts() { return true; }',
  input: '1',
};

let send: (data: WorkerRequest) => void;
const replies: WorkerReply[] = [];

beforeAll(async () => {
  vi.stubGlobal('postMessage', (reply: WorkerReply) => replies.push(reply));
  vi.stubGlobal('addEventListener', (_type: 'message', listener: (event: object) => void) => {
    send = (data) => listener({ data });
  });
  await import('./worker');
});
afterAll(() => {
  vi.unstubAllGlobals();
});

it('gives requests sent together a new module after one breaks it, and answers in order', async () => {
  for (const id of [0, 1, 2]) send({ id, request });
  await vi.waitFor(() => expect(replies.filter((reply) => 'result' in reply)).toHaveLength(3));

  expect(replies).toMatchObject([
    { id: 0, running: 'input' },
    { id: 0, result: { kind: 'invalid', reason: 'That input is too complex to run.' } },
    { id: 1, running: 'input' },
    { id: 1, running: 'puzzle' },
    { id: 1, result: { kind: 'same' } },
    { id: 2, running: 'input' },
    { id: 2, running: 'puzzle' },
    { id: 2, result: { kind: 'same' } },
  ]);
});
