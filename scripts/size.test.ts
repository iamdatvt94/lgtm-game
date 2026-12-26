import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { format, measure, passes, type Budgets, type Chunk } from './lib/size.mjs';

/** The real groups and rules. The limits are replaced, so the tests do not depend on today's sizes. */
const real: Budgets = JSON.parse(
  readFileSync(new URL('./size-budgets.json', import.meta.url), 'utf8'),
);
const limits: Record<string, number> = {
  'first-screen': 100,
  puzzles: 30,
  engine: 260,
  world: 200,
};
const budgets: Budgets = {
  ...real,
  groups: real.groups.map((group) => ({ ...group, limit: limits[group.id] ?? 0 })),
};

/** A manifest shaped like the one Vite writes for this project today. */
const entry: Chunk = {
  file: 'assets/index-AAAA.js',
  name: 'index',
  src: 'index.html',
  dynamicImports: ['src/ui/diffEditor.ts'],
  css: ['assets/index-BBBB.css'],
  assets: ['assets/worker-CCCC.js'],
};
const worker: Chunk = {
  file: 'assets/worker-CCCC.js',
  name: 'worker',
  src: 'src/engine/worker.ts',
  dynamicImports: ['_worker_assets/quickjs-EEEE.js'],
};
const manifest: Record<string, Chunk> = {
  'index.html': entry,
  'src/ui/diffEditor.ts': {
    file: 'assets/diffEditor-DDDD.js',
    name: 'diffEditor',
    src: 'src/ui/diffEditor.ts',
  },
  '_worker_assets/worker-CCCC.js': worker,
  '_worker_assets/quickjs-EEEE.js': {
    file: 'assets/quickjs-EEEE.js',
    name: 'quickjs',
    src: 'node_modules/quickjs/dist/quickjs.mjs',
    assets: ['assets/quickjs-FFFF.wasm'],
  },
};

/** Sizes in bytes, as if already compressed. */
const sizes: Record<string, number> = {
  '.vite/manifest.json': 500,
  'index.html': 700,
  'favicon.svg': 200,
  'assets/index-AAAA.js': 60_000,
  'assets/index-BBBB.css': 2_000,
  'assets/diffEditor-DDDD.js': 30_000,
  'assets/worker-CCCC.js': 2_500,
  'assets/quickjs-EEEE.js': 8_000,
  'assets/quickjs-FFFF.wasm': 230_000,
};

const bytesOf = (report: ReturnType<typeof measure>) =>
  Object.fromEntries(report.rows.map((row) => [row.group.id, row.bytes]));

describe('grouping', () => {
  const report = measure({ sizes, manifest, budgets });

  it('puts every file in one group', () => {
    expect(report.problems).toEqual([]);
    expect(bytesOf(report)).toEqual({
      'first-screen': 700 + 200 + 60_000 + 2_000 + 30_000,
      puzzles: 0,
      engine: 2_500 + 8_000 + 230_000,
      world: 0,
    });
    const counted = report.rows.flatMap((row) => row.files.map(({ file }) => file));
    expect([...counted, ...report.notLoaded.map(({ file }) => file)].sort()).toEqual(
      Object.keys(sizes).sort(),
    );
  });

  it('does not count the manifest, which the page never asks for', () => {
    expect(report.notLoaded).toEqual([{ file: '.vite/manifest.json', bytes: 500 }]);
  });

  it('passes a group that is not in the build yet', () => {
    expect(passes(report)).toBe(true);
    expect(report.rows.map((row) => row.over)).toEqual([false, false, false, false]);
    expect(format(report)).toContain('ok, not in the build yet');
  });

  it('gives the world its own group, with the library only it loads', () => {
    const withWorld = measure({
      budgets,
      sizes: { ...sizes, 'assets/index-GGGG.js': 40_000, 'assets/three-HHHH.js': 150_000 },
      manifest: {
        ...manifest,
        'index.html': { ...entry, dynamicImports: ['src/ui/diffEditor.ts', 'src/world/index.ts'] },
        'src/world/index.ts': {
          file: 'assets/index-GGGG.js',
          name: 'index',
          src: 'src/world/index.ts',
          imports: ['_three-HHHH.js'],
        },
        '_three-HHHH.js': { file: 'assets/three-HHHH.js', name: 'three' },
      },
    });
    expect(withWorld.problems).toEqual([]);
    expect(bytesOf(withWorld).world).toBe(190_000);
    expect(bytesOf(withWorld)['first-screen']).toBe(92_900);
  });

  it('gives puzzle content its own group once it is a file of its own', () => {
    const split = measure({
      budgets,
      sizes: { ...sizes, 'assets/index-AAAA.js': 43_000, 'assets/index-IIII.js': 17_000 },
      manifest: {
        ...manifest,
        'index.html': { ...entry, imports: ['src/puzzles/index.ts'] },
        'src/puzzles/index.ts': {
          file: 'assets/index-IIII.js',
          name: 'index',
          src: 'src/puzzles/index.ts',
        },
      },
    });
    expect(split.problems).toEqual([]);
    expect(bytesOf(split).puzzles).toBe(17_000);
    expect(bytesOf(split)['first-screen']).toBe(75_900);
  });
});

describe('limits', () => {
  it('fails when a group is one byte over its limit, and not at the limit', () => {
    const at = { ...sizes, 'assets/index-AAAA.js': 60_000 + 7_100 };
    expect(passes(measure({ sizes: at, manifest, budgets }))).toBe(true);

    const over = { ...sizes, 'assets/index-AAAA.js': 60_000 + 7_101 };
    const report = measure({ sizes: over, manifest, budgets });
    expect(passes(report)).toBe(false);
    expect(report.rows.map((row) => row.over)).toEqual([true, false, false, false]);
    expect(format(report)).toContain('First screen: HTML, JS, CSS is over its limit by 1 byte.');
  });

  it('fails when the engine grows past its limit', () => {
    const over = { ...sizes, 'assets/quickjs-FFFF.wasm': 250_000 };
    const report = measure({ sizes: over, manifest, budgets });
    expect(passes(report)).toBe(false);
    expect(format(report)).toContain('OVER by 500 bytes');
  });

  it('reads the limits as kB of 1000 bytes', () => {
    const tight = {
      ...budgets,
      groups: budgets.groups.map((group) => ({ ...group, limit: 92.9 })),
    };
    expect(measure({ sizes, manifest, budgets: tight }).rows[0]?.over).toBe(false);
    const tighter = {
      ...budgets,
      groups: budgets.groups.map((group) => ({ ...group, limit: 92.8 })),
    };
    expect(measure({ sizes, manifest, budgets: tighter }).rows[0]?.over).toBe(true);
  });

  it('asks for a lower limit when a group has become much smaller', () => {
    const small = { ...sizes, 'assets/diffEditor-DDDD.js': 700 };
    const report = measure({ sizes: small, manifest, budgets });
    expect(passes(report)).toBe(true);
    expect(format(report)).toContain('under its limit. Lower the limit');
  });
});

describe('a file that fits no group', () => {
  it('fails for a file that nothing loads', () => {
    const report = measure({ sizes: { ...sizes, 'robots.txt': 30 }, manifest, budgets });
    expect(passes(report)).toBe(false);
    expect(report.problems).toEqual([
      'robots.txt fits no group. Add a rule for it to scripts/size-budgets.json.',
    ]);
  });

  it('fails for a built file that the manifest lists, but that no group reaches', () => {
    const report = measure({
      budgets,
      sizes: { ...sizes, 'assets/extra-JJJJ.js': 1_000 },
      manifest: {
        ...manifest,
        'src/extra/index.ts': {
          file: 'assets/extra-JJJJ.js',
          name: 'extra',
          src: 'src/extra/index.ts',
        },
      },
    });
    expect(report.problems).toEqual([
      'assets/extra-JJJJ.js fits no group. Add a rule for it to scripts/size-budgets.json.',
    ]);
  });

  it('fails for a file that two groups load', () => {
    const report = measure({
      budgets,
      sizes: { ...sizes, 'assets/shared-KKKK.js': 1_000 },
      manifest: {
        ...manifest,
        'index.html': { ...entry, imports: ['_shared-KKKK.js'] },
        '_worker_assets/worker-CCCC.js': { ...worker, imports: ['_shared-KKKK.js'] },
        '_shared-KKKK.js': { file: 'assets/shared-KKKK.js', name: 'shared' },
      },
    });
    expect(passes(report)).toBe(false);
    expect(report.problems).toEqual([
      'assets/shared-KKKK.js is in more than one group: first-screen, engine. Give it one rule in scripts/size-budgets.json.',
    ]);
  });

  it('lets a rule by chunk name settle a file that two groups load', () => {
    const named = {
      ...budgets,
      groups: budgets.groups.map((group) =>
        group.id === 'first-screen' ? { ...group, chunks: ['shared'] } : group,
      ),
    };
    const report = measure({
      budgets: named,
      sizes: { ...sizes, 'assets/shared-KKKK.js': 1_000 },
      manifest: {
        ...manifest,
        'index.html': { ...entry, imports: ['_shared-KKKK.js'] },
        '_worker_assets/worker-CCCC.js': { ...worker, imports: ['_shared-KKKK.js'] },
        '_shared-KKKK.js': { file: 'assets/shared-KKKK.js', name: 'shared' },
      },
    });
    expect(report.problems).toEqual([]);
    expect(bytesOf(report)['first-screen']).toBe(93_900);
  });

  it('fails when the manifest names a file that dist does not have', () => {
    const rest = Object.fromEntries(
      Object.entries(sizes).filter(([file]) => file !== 'assets/quickjs-FFFF.wasm'),
    );
    const report = measure({ sizes: rest, manifest, budgets });
    expect(report.problems).toEqual([
      'The manifest names assets/quickjs-FFFF.wasm, but dist does not have it. Run `pnpm build`.',
    ]);
  });
});

describe('the table', () => {
  it('shows each group with its size, limit and target', () => {
    const lines = format(measure({ sizes, manifest, budgets })).split('\n');
    expect(lines.slice(2, 7)).toEqual([
      'Group                             Measured      Limit     Target',
      'First screen: HTML, JS, CSS       92.90 kB  100.00 kB   30.00 kB  ok, but above the target',
      'Puzzle content, in its own file          -   30.00 kB   30.00 kB  ok, not in the build yet',
      'Engine                           240.50 kB  260.00 kB  260.00 kB  ok',
      'World code, loaded afterwards            -  200.00 kB  200.00 kB  ok, not in the build yet',
    ]);
  });
});
