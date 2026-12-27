import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  RulesMistake,
  checkImports,
  createParser,
  listProject,
  type Rules,
} from './lib/imports.mjs';

/** The real rules, so that these tests fail when a rule is loosened by mistake. */
const rules: Rules = JSON.parse(
  readFileSync(new URL('./import-rules.json', import.meta.url), 'utf8'),
);

/** What package.json names, for these made-up projects. */
const packages = [
  '@jitl/quickjs-wasmfile-release-sync',
  '@playwright/test',
  'fast-check',
  'preact',
  'three',
  'typescript',
  'vitest',
];

let parser: ReturnType<typeof createParser>;
beforeAll(() => {
  parser = createParser();
});
afterAll(() => {
  parser.close();
});

/** Checks a project made of the given files, and returns each problem as `file:line`. */
function problemsIn(tree: Record<string, string>, withRules = rules, links: string[] = []) {
  const { problems } = checkImports({
    paths: Object.keys(tree),
    read: (path) => tree[path] ?? '',
    rules: withRules,
    parse: parser.parse,
    packages,
    links,
  });
  return problems.map(({ file, line }) => (line ? `${file}:${line}` : file));
}

/** A small project that follows every rule. It has each kind of import the rules allow. */
const clean: Record<string, string> = {
  'src/main.tsx': `import { render } from 'preact';\nimport { App } from './ui/App';\nimport './ui/styles.css';\n`,
  'src/engine/types.ts': `export type Run = { puzzle: import('../puzzles/types').Puzzle };\nexport const KINDS = ['a'];\n`,
  'src/engine/quickjs.ts': `import variant from '@jitl/quickjs-wasmfile-release-sync';\nimport type { Puzzle } from '../puzzles/types';\nexport { variant };\nexport type P = Puzzle;\n`,
  'src/engine/client.ts': `export const worker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });\n`,
  'src/engine/worker.ts': `import { variant } from './quickjs';\nexport default variant;\n`,
  'src/engine/sandbox.test.ts': `import { it } from 'vitest';\nimport * as fc from 'fast-check';\nimport { puzzles } from '../puzzles';\n`,
  'src/puzzles/types.ts': `export interface Puzzle { id: string }\nexport const LEVELS = [1];\n`,
  'src/puzzles/index.ts': `import { first } from './first';\nexport const puzzles = [first];\n`,
  'src/puzzles/first/index.ts': `import type { Puzzle } from '../types';\nexport const first: Puzzle = { id: 'first' };\n`,
  'src/puzzles/first/drawing.ts': `import { spans, type Drawing } from '../../drawings';\nexport const drawing: Drawing = { input: spans };\n`,
  'src/puzzles/first/drawing.test.ts': `import { expect } from 'vitest';\nimport { drawing } from './drawing';\n`,
  'src/puzzles/puzzles.test.ts': `import { readdirSync } from 'node:fs';\nimport { variant } from '../engine/quickjs';\nimport { compile } from './test-support/native';\nreaddirSync(new URL('.', import.meta.url));\n`,
  'src/puzzles/test-support/native.ts': `import { runInContext } from 'node:vm';\nimport { variant } from '../../engine/quickjs';\n`,
  'src/game/queue.ts': `import { puzzles } from '../puzzles';\nimport type { Puzzle } from '../puzzles/types';\nimport type { Run } from '../engine/types';\n`,
  'src/game/queue.test.ts': `import { expect } from 'vitest';\nimport { variant } from '../engine/quickjs';\nimport { queue } from './queue';\n`,
  'src/ui/App.tsx': `import { useState } from 'preact/hooks';\nimport { puzzles } from '../puzzles';\nimport { queue } from '../game/queue';\nimport { worker } from '../engine/client';\nimport type { World } from '../world';\nimport { companyName } from '../world/name';\nimport { beep } from '../sound/beep';\nexport const loadWorld = () => import('../world');\nexport type W = typeof import('../world');\nexport const drawings = import.meta.glob('../puzzles/*/drawing.ts');\n`,
  'src/ui/styles.css': `body { margin: 0 }\n`,
  'src/world/index.ts': `import { Scene } from 'three';\nimport { OrbitControls } from 'three/addons/controls/OrbitControls.js';\nimport type { World } from './types';\nimport './preview/preview.css';\n`,
  'src/world/name.ts': `export const companyName = (seed: number) => String(seed);\n`,
  'src/world/types.ts': `export interface World { seed: number }\n`,
  'src/world/preview/preview.css': `canvas { display: block }\n`,
  'src/world/plan.test.ts': `import { test } from 'vitest';\nimport { Scene } from 'three';\n`,
  'src/drawings/index.ts': `import type { Drawing } from './types';\nexport type { Drawing };\nexport const spans = () => null;\n`,
  'src/drawings/types.ts': `export interface Drawing { input?: () => null }\n`,
  'src/sound/beep.ts': `export const beep = () => {};\n`,
  'tests/e2e/helpers.ts': `import { test } from '@playwright/test';\nimport { puzzles } from '../../src/puzzles';\nimport { cases } from '../../src/puzzles/test-support/native';\nimport { variant } from '../../src/engine/quickjs';\n`,
  'tests/engine/index.html': `<script type="module" src="./page.ts"></script>\n`,
  'scripts/check.mjs': `import { readFileSync } from 'node:fs';\nimport { API } from 'typescript/sync';\nimport { puzzles } from '../src/puzzles/index.ts';\n`,
  'vite.config.ts': `import { defineConfig } from 'vitest/config';\n`,
  'README.md': `# A file that is not code needs no rule outside src.\n`,
};

/** The clean project with one file added or replaced. */
const withFile = (path: string, text: string) => problemsIn({ ...clean, [path]: text });

/** The clean project with several files added or replaced. */
const withFiles = (files: Record<string, string>) => problemsIn({ ...clean, ...files });

describe('a project that follows the rules', () => {
  it('passes', () => {
    expect(problemsIn(clean)).toEqual([]);
  });

  it('passes without the folders that do not exist yet', () => {
    const early = Object.fromEntries(
      Object.entries(clean).filter(
        ([path]) => !/^src\/(world|drawings|sound)\/|drawing/.test(path),
      ),
    );
    early['src/ui/App.tsx'] = `import { puzzles } from '../puzzles';\n`;
    expect(problemsIn(early)).toEqual([]);
  });

  it('counts the files and the imports it read', () => {
    const { files, imports } = checkImports({
      paths: ['src/game/a.ts', 'src/game/b.ts', 'src/game/notes.md'],
      read: (path) =>
        path.endsWith('a.ts') ? `import './b';\nimport type { B } from './b';\n` : '',
      rules,
      parse: parser.parse,
      packages,
    });
    expect({ files, imports }).toEqual({ files: 2, imports: 2 });
  });
});

describe('src/engine', () => {
  it('may not use a package of the interface', () => {
    expect(withFile('src/engine/sandbox.ts', `import { useState } from 'preact/hooks';\n`)).toEqual(
      ['src/engine/sandbox.ts:1'],
    );
  });

  it('may not use a module built into Node, except in a test', () => {
    const code = `import { readFileSync } from 'node:fs';\nimport { join } from 'path';\n`;
    expect(withFile('src/engine/sandbox.ts', code)).toEqual([
      'src/engine/sandbox.ts:1',
      'src/engine/sandbox.ts:2',
    ]);
    expect(withFile('src/engine/other.test.ts', code)).toEqual([]);
  });

  it('may import only types from src/puzzles/types.ts', () => {
    const code = [
      `import { puzzles } from '../puzzles';`,
      `import type { Puzzle } from '../puzzles/index';`,
      `import { type Puzzle as P } from '../puzzles/types';`,
      `import type { Puzzle as Q } from '../puzzles/types.ts';`,
      `export type R = import('../puzzles/types.js').Puzzle;`,
      `export type S = import('../puzzles/first').Puzzle;`,
      `import '../game/queue';`,
    ].join('\n');
    expect(withFile('src/engine/sandbox.ts', code)).toEqual([
      'src/engine/sandbox.ts:1',
      'src/engine/sandbox.ts:2',
      'src/engine/sandbox.ts:3',
      'src/engine/sandbox.ts:6',
      'src/engine/sandbox.ts:7',
    ]);
  });
});

describe('src/puzzles', () => {
  it('may import src/engine in tests only', () => {
    const code = `import { variant } from '../../engine/quickjs';\n`;
    expect(withFile('src/puzzles/first/index.ts', code)).toEqual(['src/puzzles/first/index.ts:1']);
    expect(withFile('src/puzzles/first/first.test.ts', code)).toEqual([]);
  });

  it('may not use a package, or the game, or the interface, or the drawing helpers', () => {
    const code = [
      `import * as fc from 'fast-check';`,
      `import { queue } from '../../game/queue';`,
      `import { App } from '../../ui/App';`,
      `import type { Drawing } from '../../drawings/types';`,
    ].join('\n');
    expect(withFile('src/puzzles/first/index.ts', code)).toEqual([
      'src/puzzles/first/index.ts:1',
      'src/puzzles/first/index.ts:2',
      'src/puzzles/first/index.ts:3',
      'src/puzzles/first/index.ts:4',
    ]);
  });
});

describe('the drawing.ts of a puzzle', () => {
  it('may import only src/drawings, not even the sources of its own puzzle', () => {
    const code = [
      `import { spans } from '../../drawings';`,
      `import type { Drawing } from '../../drawings/types';`,
      `import { first } from './index';`,
      `import { first as again } from '.';`,
      `import type { Puzzle } from '../types';`,
      `import { useState } from 'preact/hooks';`,
      `import { drawing as other } from '../second/drawing';`,
      `import { queue } from '../../game/queue';`,
    ].join('\n');
    const files = { 'src/puzzles/first/drawing.ts': code, 'src/puzzles/second/drawing.ts': '' };
    expect(withFiles(files)).toEqual([
      'src/puzzles/first/drawing.ts:3',
      'src/puzzles/first/drawing.ts:4',
      'src/puzzles/first/drawing.ts:5',
      'src/puzzles/first/drawing.ts:6',
      'src/puzzles/first/drawing.ts:7',
      'src/puzzles/first/drawing.ts:8',
    ]);
  });

  it('is collected by src/ui only', () => {
    const code = `import { drawing } from './drawing';\n`;
    expect(withFile('src/puzzles/first/index.ts', code)).toEqual(['src/puzzles/first/index.ts:1']);
    expect(withFile('src/puzzles/index.ts', `import type { D } from './first/drawing';\n`)).toEqual(
      ['src/puzzles/index.ts:1'],
    );
    const far = `import { drawing } from '../puzzles/first/drawing';\nconst later = () => import('../puzzles/first/drawing.js');\n`;
    for (const file of ['src/game/money.ts', 'src/engine/run.ts', 'src/drawings/bars.ts']) {
      expect(withFile(file, far)).toEqual([`${file}:1`, `${file}:2`]);
    }
    expect(withFile('scripts/plugin.mjs', far.replaceAll('../puzzles', '../src/puzzles'))).toEqual([
      'scripts/plugin.mjs:1',
      'scripts/plugin.mjs:2',
    ]);
    expect(withFile('src/ui/Sketch.tsx', far)).toEqual([]);
  });

  it('may be imported by a test', () => {
    expect(withFile('src/puzzles/first/more.test.ts', `import './drawing';\n`)).toEqual([]);
    expect(
      withFile('tests/e2e/game.spec.ts', `import '../../src/puzzles/first/drawing';\n`),
    ).toEqual([]);
  });
});

describe('a test file', () => {
  const leak = `import * as engine from '../../engine/client';\nimport { createElement } from 'preact';\nexport const leak = [engine, createElement];\n`;

  it('may not be imported by other code through its folder', () => {
    expect(
      withFiles({
        'src/game/test-support/index.ts': leak,
        'src/game/money.ts': `import { leak } from './test-support';\nimport { leak as again } from './test-support/';\nimport { leak as third } from './test-support/index';\n`,
      }),
    ).toEqual(['src/game/money.ts:1', 'src/game/money.ts:2', 'src/game/money.ts:3']);
    expect(
      withFiles({
        'src/game/tests/index.ts': leak,
        'src/game/money.ts': `import { leak } from './tests';\n`,
      }),
    ).toEqual(['src/game/money.ts:1']);
  });

  it('may not be imported by other code with a .js ending', () => {
    const near = leak.replaceAll('../../engine', '../engine');
    expect(
      withFiles({
        'src/game/leak.spec.ts': near,
        'src/game/leak.test.ts': near,
        'src/game/view.test.tsx': near,
        'src/game/money.ts': [
          `import { leak } from './leak.spec.js';`,
          `import { leak as b } from './leak.test.js';`,
          `import { leak as c } from './view.test.jsx';`,
          `import { leak as d } from './view.test.js';`,
          `import { leak as e } from './leak.spec';`,
          `import { leak as f } from './leak.spec.ts';`,
        ].join('\n'),
      }),
    ).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:3',
      'src/game/money.ts:4',
      'src/game/money.ts:5',
      'src/game/money.ts:6',
    ]);
  });

  it('may not be imported by other code, even when the file is missing', () => {
    const code = `import './gone.spec.js';\nimport './gone.test';\nimport './test-support';\nimport '../puzzles/test-support/native';\nimport type { T } from '../puzzles/puzzles.test';\n`;
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:3',
      'src/game/money.ts:4',
      'src/game/money.ts:5',
    ]);
  });

  it('may be imported by a test', () => {
    expect(
      withFiles({
        'src/game/test-support/index.ts': leak,
        'src/game/queue.test.ts': `import { leak } from './test-support';\n`,
      }),
    ).toEqual([]);
  });

  it('may import values from src/engine and src/puzzles, also where its folder may import only types', () => {
    expect(withFile('src/game/a.test.ts', `import { KINDS } from '../engine/types';\n`)).toEqual(
      [],
    );
    expect(
      withFile('src/engine/a.test.ts', `import { LEVELS } from '../puzzles/types';\n`),
    ).toEqual([]);
    expect(withFile('src/game/a.ts', `import { KINDS } from '../engine/types';\n`)).toEqual([
      'src/game/a.ts:1',
    ]);
  });
});

describe('src/game', () => {
  it('may import only types from src/engine/types.ts', () => {
    const code = [
      `import { TOO_SLOW } from '../engine/types';`,
      `import type { Run } from '../engine/client';`,
      `import { worker } from '../engine/client';`,
      `import type { Run as R } from '../engine/types';`,
    ].join('\n');
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:3',
    ]);
  });

  it('may not import the interface, the world or a package', () => {
    const code = [
      `import { App } from '../ui/App';`,
      `import type { World } from '../world/types';`,
      `import { useState } from 'preact/hooks';`,
      `import type { FunctionComponent } from 'preact';`,
      `import { companyName } from '../world/name';`,
    ].join('\n');
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:3',
      'src/game/money.ts:4',
      'src/game/money.ts:5',
    ]);
  });
});

describe('src/ui', () => {
  it('may import src/world only as types, or with import()', () => {
    const code = [
      `import { createWorld } from '../world';`,
      `import { type World } from '../world/types';`,
      `export * from '../world';`,
      `export { type World as W } from '../world/types';`,
      `import '../world/preview/preview.css';`,
      `const scene = require('../world/stage');`,
      `import stage = require('../world/stage');`,
      `const url = new URL('../world/index.ts', import.meta.url);`,
      `const all = import.meta.glob('../world/*.ts', { eager: true });`,
      `import type { World as X } from '../world/types';`,
      `export type { World as Y } from '../world/types';`,
      `const later = () => import('../world');`,
      `const page = <p>{String(import('../world/index'))}</p>;`,
      `const lazy = import.meta.glob(['../world/*.ts', '!../world/*.test.ts']);`,
      `const withTests = import.meta.glob('../world/*.ts');`,
    ].join('\n');
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:1',
      'src/ui/Company.tsx:2',
      'src/ui/Company.tsx:3',
      'src/ui/Company.tsx:4',
      'src/ui/Company.tsx:5',
      'src/ui/Company.tsx:6',
      'src/ui/Company.tsx:7',
      'src/ui/Company.tsx:8',
      'src/ui/Company.tsx:9',
      'src/ui/Company.tsx:15',
    ]);
  });

  it('may import src/world/name.ts in the normal way, and no other file of the world', () => {
    const code = [
      `import { companyName } from '../world/name';`,
      `import { companyName as b } from '../world/name.ts';`,
      `import { companyName as c } from '../world/name.js';`,
      `export { companyName as d } from '../world/name';`,
      `import { other } from '../world/names';`,
      `import { deep } from '../world/name/deep';`,
    ].join('\n');
    expect(withFile('src/ui/Bar.tsx', code)).toEqual(['src/ui/Bar.tsx:5', 'src/ui/Bar.tsx:6']);
  });

  it('must write a file name with the capital letters that the file has', () => {
    // On Windows this import loads the world. On Linux, where CI runs, it finds nothing.
    const code = `import { createWorld } from '../World/index';\nimport { beep } from '../sound/Beep';\nimport { App } from './app';\nimport { gone } from './Gone';\n`;
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:1',
      'src/ui/Company.tsx:2',
      'src/ui/Company.tsx:3',
    ]);
  });

  it('may not import a test, or a file outside src', () => {
    const code = [
      `import { helper } from '../../tests/e2e/helpers';`,
      `import { check } from '../../scripts/check.mjs';`,
      `import { cases } from '../puzzles/test-support/native';`,
      `import config from '../../vite.config';`,
      `import secret from '../../../elsewhere/secret';`,
      `import root from '/tests/e2e/helpers';`,
    ].join('\n');
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:1',
      'src/ui/Company.tsx:2',
      'src/ui/Company.tsx:3',
      'src/ui/Company.tsx:4',
      'src/ui/Company.tsx:5',
      'src/ui/Company.tsx:6',
    ]);
  });

  it('needs a plain string wherever a file is loaded', () => {
    const code = [
      `const name = './Intro';`,
      `const a = () => import(name);`,
      `const b = () => import(\`./\${name}\`);`,
      `const c = require(name);`,
      `const d = import.meta.glob(name);`,
      `const e = new URL(name, import.meta.url);`,
      `const f = () => import(\`./Intro\`);`,
      `const g = new URL(name, 'https://example.com');`,
    ].join('\n');
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:2',
      'src/ui/Company.tsx:3',
      'src/ui/Company.tsx:4',
      'src/ui/Company.tsx:5',
      'src/ui/Company.tsx:6',
    ]);
  });
});

describe('a name that is not a relative path', () => {
  const code = [
    `import 'lodash';`,
    `import { w } from '@/world/index';`,
    `import { x } from 'src/world/index';`,
    `import { y } from '..\\\\world\\\\name';`,
    `import { z } from '.\\\\Intro';`,
    `import { v } from '#world';`,
    `import { useState } from 'preact/hooks';`,
    `import { jsx } from 'preact/jsx-runtime';`,
    `import { readFileSync } from 'node:fs';`,
  ].join('\n');

  it('must be a package of package.json or a Node module, where any package is allowed', () => {
    for (const file of ['src/ui/Company.tsx', 'tests/e2e/a.spec.ts', 'scripts/plugin.mjs']) {
      expect(withFile(file, code)).toEqual([
        `${file}:1`,
        `${file}:2`,
        `${file}:3`,
        `${file}:4`,
        `${file}:5`,
        `${file}:6`,
      ]);
    }
  });

  it('must be a package of package.json in a test of any folder', () => {
    expect(withFile('src/world/plan.test.ts', code)).toEqual([
      'src/world/plan.test.ts:1',
      'src/world/plan.test.ts:2',
      'src/world/plan.test.ts:3',
      'src/world/plan.test.ts:4',
      'src/world/plan.test.ts:5',
      'src/world/plan.test.ts:6',
    ]);
  });
});

describe('import.meta.glob', () => {
  it('is judged from its base', () => {
    const code = [
      `export const a = import.meta.glob('./index.ts', { base: '../world', eager: true });`,
      `export const b = import.meta.glob('./App.tsx', { base: '../ui', eager: true });`,
      `export const c = import.meta.glob('./App.tsx', { base: '../ui' });`,
      `export const d = import.meta.glob('*.tsx', { base: '/src/ui' });`,
      `export const e = import.meta.glob('./index.ts', { base: '../puzzles', eager: true });`,
      `export const f = import.meta.glob('./*.tsx', { base: '/src/ui' });`,
      `export const g = import.meta.glob('/src/ui/*.tsx', { base: '../puzzles' });`,
      `export const h = import.meta.glob('./*.tsx', { base: '../../../elsewhere' });`,
      `export const i = import.meta.glob('./*.ts', { base: 'ui' });`,
      `export const j = import.meta.glob('./*.ts', { base: '../puzzles/first' });`,
    ].join('\n');
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:3',
      'src/game/money.ts:4',
      'src/game/money.ts:6',
      'src/game/money.ts:7',
      'src/game/money.ts:8',
      'src/game/money.ts:10',
    ]);
  });

  it('is judged by every file it takes in, not by the folder before the wildcard', () => {
    const code = [
      `const a = import.meta.glob('../*/index.ts', { eager: true });`,
      `const b = import.meta.glob('../wor*/index.ts', { eager: true });`,
      `const c = import.meta.glob('../**/index.ts', { eager: true });`,
      `const d = import.meta.glob('../{game,world}/*.ts', { eager: true });`,
      `const e = import.meta.glob('../wor?d/index.ts', { eager: true });`,
      `const f = import.meta.glob(['../game/*.ts', '../world/index.ts'], { eager: true });`,
      `const g = import.meta.glob(['../game/*.ts', '../world/*.ts', '!../world/index.ts', '!**/*.test.ts'], { eager: true });`,
      `const h = import.meta.glob('../wor*/index.ts');`,
      `const i = import.meta.glob('../wor*/index.ts', { eager: false });`,
      `const j = import.meta.glob('../puzzles/*/drawing.ts', { eager: true, import: 'drawing', query: { raw: true } });`,
    ].join('\n');
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:1',
      'src/ui/Company.tsx:2',
      'src/ui/Company.tsx:3',
      'src/ui/Company.tsx:4',
      'src/ui/Company.tsx:5',
      'src/ui/Company.tsx:6',
      'src/ui/Company.tsx:7',
    ]);
  });

  it('may not take in a test file from other code', () => {
    const code = [
      `const a = import.meta.glob('./*.ts', { eager: true });`,
      `const b = import.meta.glob('./*.ts');`,
      `const c = import.meta.glob(['./*.ts', '!./*.test.ts'], { eager: true });`,
      `const d = import.meta.glob(['./*.ts', '!**/*.test.ts'], { eager: true });`,
      `const e = import.meta.glob('**/queue.test.ts');`,
    ].join('\n');
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:5',
    ]);
    expect(withFile('src/game/money.test.ts', code)).toEqual([]);
  });

  it('may collect the drawings from src/ui only', () => {
    const code = `export const all = import.meta.glob('../puzzles/*/drawing.ts');\n`;
    expect(withFile('src/ui/Sketch.tsx', code)).toEqual([]);
    expect(withFile('src/game/money.ts', code)).toEqual(['src/game/money.ts:1']);
    expect(
      withFile('src/puzzles/all.ts', `export const all = import.meta.glob('./*/drawing.ts');\n`),
    ).toEqual(['src/puzzles/all.ts:1']);
  });

  it('needs patterns and options that are written out in place', () => {
    const code = [
      `const pattern = './*.tsx';`,
      `const options = { eager: true };`,
      `const eager = true;`,
      `const a = import.meta.glob(pattern);`,
      `const b = import.meta.glob(['./*.tsx', pattern]);`,
      `const c = import.meta.glob('./*.tsx', options);`,
      `const d = import.meta.glob('./*.tsx', { eager });`,
      `const e = import.meta.glob('./*.tsx', { ...options });`,
      `const f = import.meta.glob('./*.tsx', { eager: eager });`,
      `const g = import.meta.glob('./*.tsx', { base: pattern });`,
      `const h = import.meta.glob('./*.tsx', { query: options });`,
      `const i = import.meta.glob('./*.tsx', { ['eager']: true });`,
      `const j = import.meta.glob([]);`,
      `const k = import.meta.glob<{ default: string }>('./*.tsx', { eager: true, query: '?raw', import: 'default' });`,
    ].join('\n');
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:4',
      'src/ui/Company.tsx:5',
      'src/ui/Company.tsx:6',
      'src/ui/Company.tsx:7',
      'src/ui/Company.tsx:8',
      'src/ui/Company.tsx:9',
      'src/ui/Company.tsx:10',
      'src/ui/Company.tsx:11',
      'src/ui/Company.tsx:12',
      'src/ui/Company.tsx:13',
    ]);
  });

  it('fails on a pattern it cannot read', () => {
    const code = [
      `const a = import.meta.glob('./[A-Z]*.tsx');`,
      `const b = import.meta.glob('./@(App|Intro).tsx');`,
      `const c = import.meta.glob('./{a,{b,c}}.tsx');`,
      `const d = import.meta.glob('./*/../../world/index.ts');`,
      `const e = import.meta.glob('./a**b/*.tsx');`,
      `const f = import.meta.glob('*.tsx');`,
      `const g = import.meta.glob('../../../elsewhere/*.ts');`,
      `const h = import.meta.glob('./{a,b.tsx');`,
      `const i = import.meta.glob('./page{1..3}.tsx');`,
      `const j = import.meta.glob('@/ui/*.tsx');`,
      `const k = import.meta.glob('preact/*.js');`,
    ].join('\n');
    expect(withFile('src/ui/Company.tsx', code)).toEqual([
      'src/ui/Company.tsx:1',
      'src/ui/Company.tsx:2',
      'src/ui/Company.tsx:3',
      'src/ui/Company.tsx:4',
      'src/ui/Company.tsx:5',
      'src/ui/Company.tsx:6',
      'src/ui/Company.tsx:7',
      'src/ui/Company.tsx:8',
      'src/ui/Company.tsx:9',
      'src/ui/Company.tsx:10',
      'src/ui/Company.tsx:11',
    ]);
  });
});

describe('src/world', () => {
  it('may use only Three.js and its own files', () => {
    const code = [
      `import { useState } from 'preact/hooks';`,
      `import type { Puzzle } from '../puzzles/types';`,
      `import { queue } from '../game/queue';`,
      `import { App } from '../ui/App';`,
      `import Worker from '../engine/worker?worker';`,
      `import { Scene } from 'three';`,
    ].join('\n');
    expect(withFile('src/world/stage.ts', code)).toEqual([
      'src/world/stage.ts:1',
      'src/world/stage.ts:2',
      'src/world/stage.ts:3',
      'src/world/stage.ts:4',
      'src/world/stage.ts:5',
    ]);
  });

  it('may be imported by src/ui only', () => {
    const code = `import type { World } from '../world/types';\nconst later = () => import('../world');\n`;
    for (const file of [
      'src/engine/a.ts',
      'src/game/a.ts',
      'src/drawings/a.ts',
      'src/sound/a.ts',
    ]) {
      expect(withFile(file, code)).toEqual([`${file}:1`, `${file}:2`]);
    }
    expect(withFile('src/main.tsx', `import { createWorld } from './world';\n`)).toEqual([
      'src/main.tsx:1',
    ]);
  });

  it('may be imported by tests/world, and by no other test', () => {
    const code = `import type { World } from '../../src/world/types';\nimport { scenarios } from '../../src/world/preview/scenarios';\nconst later = () => import('../../src/world');\n`;
    expect(withFile('tests/world/world.spec.ts', code)).toEqual([]);
    for (const file of ['tests/e2e/game.spec.ts', 'tests/engine/engine.spec.ts']) {
      expect(withFile(file, code)).toEqual([`${file}:1`, `${file}:2`, `${file}:3`]);
    }
    const unit = code.replaceAll('../../src/world', '../world');
    expect(withFile('src/game/queue.test.ts', unit)).toEqual([
      'src/game/queue.test.ts:1',
      'src/game/queue.test.ts:2',
      'src/game/queue.test.ts:3',
    ]);
    const static_ = `import { createWorld } from '../world';\n`;
    expect(withFile('src/ui/Company.test.tsx', static_)).toEqual(['src/ui/Company.test.tsx:1']);
  });
});

describe('src/drawings and src/sound', () => {
  it('lets src/drawings import nothing from other folders, not even types', () => {
    const code = `import { puzzles } from '../puzzles';\nimport type { Run } from '../engine/types';\nimport { Scene } from 'three';\nimport type { Drawing } from './types';\n`;
    expect(withFile('src/drawings/bars.ts', code)).toEqual([
      'src/drawings/bars.ts:1',
      'src/drawings/bars.ts:2',
      'src/drawings/bars.ts:3',
    ]);
  });

  it('lets src/sound import nothing', () => {
    const code = `import type { Puzzle } from '../puzzles/types';\nimport { Scene } from 'three';\nimport { beep } from './beep';\n`;
    expect(withFile('src/sound/chime.ts', code)).toEqual([
      'src/sound/chime.ts:1',
      'src/sound/chime.ts:2',
    ]);
  });
});

describe('tests and the build setup', () => {
  const fromTests = [
    `import { puzzles } from '../../src/puzzles';`,
    `import { worker } from '../../src/engine/client';`,
    `import { queue } from '../../src/game/queue';`,
    `import { App } from '../../src/ui/App';`,
    `import { createWorld } from '../../src/world';`,
    `import { beep } from '../../src/sound/beep';`,
    `import type { Drawing } from '../../src/drawings/types';`,
    `import { App as Main } from '../../src/main';`,
  ].join('\n');

  it('lets tests/e2e import src/puzzles, src/engine and src/game, and nothing else of src', () => {
    expect(withFile('tests/e2e/game.spec.ts', fromTests)).toEqual([
      'tests/e2e/game.spec.ts:4',
      'tests/e2e/game.spec.ts:5',
      'tests/e2e/game.spec.ts:6',
      'tests/e2e/game.spec.ts:7',
      'tests/e2e/game.spec.ts:8',
    ]);
  });

  it('lets tests/world import src/puzzles, src/engine and src/world, and nothing else of src', () => {
    expect(withFile('tests/world/world.spec.ts', fromTests)).toEqual([
      'tests/world/world.spec.ts:3',
      'tests/world/world.spec.ts:4',
      'tests/world/world.spec.ts:6',
      'tests/world/world.spec.ts:7',
      'tests/world/world.spec.ts:8',
    ]);
  });

  it('lets tests/engine import src/puzzles and src/engine, and nothing else of src', () => {
    expect(withFile('tests/engine/engine.spec.ts', fromTests)).toEqual([
      'tests/engine/engine.spec.ts:3',
      'tests/engine/engine.spec.ts:4',
      'tests/engine/engine.spec.ts:5',
      'tests/engine/engine.spec.ts:6',
      'tests/engine/engine.spec.ts:7',
      'tests/engine/engine.spec.ts:8',
    ]);
  });

  it('does not let one folder of tests import another, and needs a rule for a new one', () => {
    const code = `import { play } from '../e2e/helpers';\n`;
    expect(withFile('tests/world/world.spec.ts', code)).toEqual(['tests/world/world.spec.ts:1']);
    expect(withFile('tests/sound/sound.spec.ts', '')).toEqual(['tests/sound']);
  });

  it('does not let a unit test in src import the game, unless its folder may', () => {
    const code = `import { queue } from '../game/queue';\n`;
    expect(withFile('src/engine/other.test.ts', code)).toEqual(['src/engine/other.test.ts:1']);
    expect(withFile('src/world/plan.test.ts', code)).toEqual(['src/world/plan.test.ts:1']);
  });

  it('lets the build setup import src/puzzles and src/engine, and nothing else of src', () => {
    const code = `import { puzzles } from '../src/puzzles';\nimport { App } from '../src/ui/App';\n`;
    expect(withFile('scripts/plugin.mjs', code)).toEqual(['scripts/plugin.mjs:2']);
  });
});

describe('a file that no rule covers', () => {
  it('fails for a new folder under src, once for the folder', () => {
    const tree = { ...clean, 'src/shop/cart.ts': '', 'src/shop/deep/item.ts': '' };
    expect(problemsIn(tree)).toEqual(['src/shop']);
  });

  it('fails for a folder under src that holds no code', () => {
    expect(withFile('src/assets/logo.svg', '<svg />')).toEqual(['src/assets']);
  });

  it('fails for a new file beside src/main.tsx', () => {
    expect(withFile('src/setup.ts', '')).toEqual(['src/setup.ts']);
  });

  it('fails for code in a new folder outside src', () => {
    expect(withFile('tools/release.mjs', '')).toEqual(['tools']);
  });

  it('skips the code of a file without a rule, and says so only once', () => {
    expect(withFile('src/shop/cart.ts', `import { App } from '../ui/App';\n`)).toEqual([
      'src/shop',
    ]);
  });

  it('checks a folder inside src like any other, whatever its name', () => {
    expect(
      withFiles({
        'src/engine/dist/evil.ts': `import { useState } from 'preact/hooks';\nimport { App } from '../../ui/App';\n`,
        'src/engine/run.ts': `import './dist/evil';\n`,
        'src/coverage/new.ts': '',
      }),
    ).toEqual(['src/coverage', 'src/engine/dist/evil.ts:1', 'src/engine/dist/evil.ts:2']);
  });
});

describe('links', () => {
  it('fail inside src and tests, because the check does not follow them', () => {
    expect(problemsIn(clean, rules, ['src/engine/link', 'tests/e2e/link', 'docs/link'])).toEqual([
      'src/engine/link',
      'tests/e2e/link',
    ]);
  });
});

describe('listing the files of a project', () => {
  const root = mkdtempSync(join(tmpdir(), 'lgtm-imports-'));
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const write = (path: string) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), '');
  };

  it('skips the named folders at the top only, and reports links without following them', () => {
    for (const path of [
      'dist/assets/index.js',
      'node_modules/preact/index.js',
      'src/engine/dist/evil.ts',
      'src/coverage/new.ts',
      'src/ui/App.tsx',
      'README.md',
    ]) {
      write(path);
    }
    // A junction on Windows, where a symbolic link needs special rights.
    symlinkSync(join(root, 'src/ui'), join(root, 'src/engine/link'), 'junction');

    expect(listProject(root, rules)).toEqual({
      paths: ['README.md', 'src/coverage/new.ts', 'src/engine/dist/evil.ts', 'src/ui/App.tsx'],
      links: ['src/engine/link'],
    });
  });
});

describe('other ways to name a file', () => {
  it('reads a reference comment as a type import', () => {
    const code = `/// <reference path="../ui/globals.d.ts" />\n/// <reference path="./own.d.ts" />\nexport {};\n`;
    expect(withFile('src/sound/chime.ts', code)).toEqual(['src/sound/chime.ts:1']);
    expect(withFile('src/ui/Company.tsx', code)).toEqual([]);
  });

  it('reads past a suffix such as ?worker or ?url', () => {
    const code = `import Sandbox from '../engine/worker?worker';\nimport address from '../ui/styles.css?url';\n`;
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
    ]);
    expect(withFile('src/ui/Company.tsx', code)).toEqual([]);
  });
});

describe('the rules file', () => {
  const zone = { name: 'x', paths: ['src/x'], mayImport: [], packages: [] };
  const broken = (change: (copy: Rules) => void) => {
    const copy: Rules = structuredClone(rules);
    change(copy);
    return () => problemsIn(clean, copy);
  };

  it('lets the longer path win when two zones cover a file', () => {
    const inner = { ...zone, paths: ['src/ui/lanes'], packages: [] };
    const withInner = { ...rules, zones: [...rules.zones, inner] };
    const tree = {
      ...clean,
      'src/ui/lanes/Lane.tsx': `import { useState } from 'preact/hooks';\n`,
    };
    expect(problemsIn(tree, withInner)).toEqual(['src/ui/lanes/Lane.tsx:1']);
  });

  it('may not name the same path in two zones', () => {
    expect(broken((copy) => copy.zones.push({ ...zone, paths: ['src/ui'] }))).toThrow(
      /'src\/ui' is in two zones/,
    );
  });

  it('may not have a key or a value that the check does not know', () => {
    const cases: [(copy: Rules) => void, RegExp][] = [
      [(copy) => Object.assign(copy, { zone: [] }), /unknown key 'zone'/],
      [(copy) => Object.assign(copy.zones[0] ?? {}, { mayImprot: [] }), /unknown key 'mayImprot'/],
      [(copy) => Object.assign(copy.tests, { folder: [] }), /unknown key 'folder'/],
      [
        (copy) =>
          copy.zones.push({ ...zone, mayImport: [{ from: 'src/ui', in: 'test' as 'tests' }] }),
        /unknown 'in' value 'test'/,
      ],
      [
        (copy) =>
          copy.zones.push({ ...zone, mayImport: [{ from: 'src/ui', how: 'type' as 'types' }] }),
        /unknown 'how' value 'type'/,
      ],
      [
        (copy) => copy.zones.push({ ...zone, mayImport: [{ form: 'src/ui' } as never] }),
        /unknown key 'form'/,
      ],
      [
        (copy) => copy.zones.push({ ...zone, importedOnlyBy: ['src/uii'] }),
        /names no zone in 'importedOnlyBy': 'src\/uii'/,
      ],
      [(copy) => copy.zones.push({ ...zone, packages: 'any' as '*' }), /needs 'packages'/],
      [(copy) => copy.zones.push({ ...zone, name: 'src/ui' }), /is there twice/],
      [(copy) => Reflect.deleteProperty(copy.zones[0] ?? {}, 'mayImport'), /needs 'mayImport'/],
      [(copy) => Reflect.deleteProperty(copy, 'tests'), /'tests' needs/],
    ];
    for (const [change, message] of cases) {
      expect(broken(change)).toThrow(RulesMistake);
      expect(broken(change)).toThrow(message);
    }
  });

  it('says what is wrong in words a person can act on', () => {
    const { problems } = checkImports({
      paths: ['src/ui/Company.tsx', 'src/world/index.ts'],
      read: (path) => (path.startsWith('src/ui') ? `import { type World } from '../world';\n` : ''),
      rules,
      parse: parser.parse,
      packages,
    });
    expect(problems).toEqual([
      {
        file: 'src/ui/Company.tsx',
        line: 1,
        message:
          "src/ui may import src/world/index.ts ('../world') only as types or with import(). Write `import type { … }`: the build keeps `import { type … }` as an import of the file.",
      },
    ]);
  });
});
