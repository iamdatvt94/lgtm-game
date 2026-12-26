import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkImports, createParser, type Rules } from './lib/imports.mjs';

/** The real rules, so that these tests fail when a rule is loosened by mistake. */
const rules: Rules = JSON.parse(
  readFileSync(new URL('./import-rules.json', import.meta.url), 'utf8'),
);

let parser: ReturnType<typeof createParser>;
beforeAll(() => {
  parser = createParser();
});
afterAll(() => {
  parser.close();
});

/** Checks a project made of the given files, and returns each problem as `file:line`. */
function problemsIn(tree: Record<string, string>, withRules = rules): string[] {
  const { problems } = checkImports({
    paths: Object.keys(tree),
    read: (path) => tree[path] ?? '',
    rules: withRules,
    parse: parser.parse,
  });
  return problems.map(({ file, line }) => (line ? `${file}:${line}` : file));
}

/** A small project that follows every rule. It has each kind of import the rules allow. */
const clean: Record<string, string> = {
  'src/main.tsx': `import { createRoot } from 'react-dom/client';\nimport { App } from './ui/App';\nimport './ui/styles.css';\n`,
  'src/engine/types.ts': `export type Run = { puzzle: import('../puzzles/types').Puzzle };\n`,
  'src/engine/quickjs.ts': `import variant from '@jitl/quickjs-wasmfile-release-sync';\nimport type { Puzzle } from '../puzzles/types';\nexport { variant };\nexport type P = Puzzle;\n`,
  'src/engine/client.ts': `export const worker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });\n`,
  'src/engine/worker.ts': `import { variant } from './quickjs';\nexport default variant;\n`,
  'src/engine/sandbox.test.ts': `import { it } from 'vitest';\nimport * as fc from 'fast-check';\nimport { puzzles } from '../puzzles';\n`,
  'src/puzzles/types.ts': `export interface Puzzle { id: string }\n`,
  'src/puzzles/index.ts': `import { first } from './first';\nexport const puzzles = [first];\n`,
  'src/puzzles/first/index.ts': `import type { Puzzle } from '../types';\nexport const first: Puzzle = { id: 'first' };\n`,
  'src/puzzles/first/drawing.ts': `import type { Drawing } from '../../drawings/types';\nexport const drawing: Drawing = {};\n`,
  'src/puzzles/puzzles.test.ts': `import { readdirSync } from 'node:fs';\nimport { variant } from '../engine/quickjs';\nimport { compile } from './test-support/native';\nreaddirSync(new URL('.', import.meta.url));\n`,
  'src/puzzles/test-support/native.ts': `import { runInContext } from 'node:vm';\nimport { variant } from '../../engine/quickjs';\n`,
  'src/game/queue.ts': `import { puzzles } from '../puzzles';\nimport type { Puzzle } from '../puzzles/types';\nimport type { Run } from '../engine/types';\n`,
  'src/game/queue.test.ts': `import { expect } from 'vitest';\nimport { variant } from '../engine/quickjs';\nimport { queue } from './queue';\n`,
  'src/ui/App.tsx': `import { useState } from 'react';\nimport { puzzles } from '../puzzles';\nimport { queue } from '../game/queue';\nimport { worker } from '../engine/client';\nimport type { World } from '../world';\nimport { beep } from '../sound/beep';\nexport const loadWorld = () => import('../world');\nexport type W = typeof import('../world');\n`,
  'src/ui/styles.css': `body { margin: 0 }\n`,
  'src/world/index.ts': `import { Scene } from 'three';\nimport { OrbitControls } from 'three/addons/controls/OrbitControls.js';\nimport type { World } from './types';\nimport './preview/preview.css';\n`,
  'src/world/types.ts': `export interface World { seed: number }\n`,
  'src/world/preview/preview.css': `canvas { display: block }\n`,
  'src/world/plan.test.ts': `import { test } from 'vitest';\nimport { Scene } from 'three';\n`,
  'src/drawings/types.ts': `import type { Puzzle } from '../puzzles/types';\nexport interface Drawing { of?: Puzzle }\n`,
  'src/sound/beep.ts': `export const beep = () => {};\n`,
  'tests/e2e/helpers.ts': `import { test } from '@playwright/test';\nimport { puzzles } from '../../src/puzzles';\nimport { cases } from '../../src/puzzles/test-support/native';\nimport { variant } from '../../src/engine/quickjs';\n`,
  'tests/engine/index.html': `<script type="module" src="./page.ts"></script>\n`,
  'scripts/check.mjs': `import { readFileSync } from 'node:fs';\nimport { API } from 'typescript/sync';\nimport { puzzles } from '../src/puzzles/index.ts';\n`,
  'vite.config.ts': `import { defineConfig } from 'vitest/config';\n`,
  'README.md': `# A file that is not code needs no rule outside src.\n`,
};

/** The clean project with one file added or replaced. */
const withFile = (path: string, text: string) => problemsIn({ ...clean, [path]: text });

describe('a project that follows the rules', () => {
  it('passes', () => {
    expect(problemsIn(clean)).toEqual([]);
  });

  it('passes without the folders that do not exist yet', () => {
    const early = Object.fromEntries(
      Object.entries(clean).filter(([path]) => !/^src\/(world|drawings|sound)\//.test(path)),
    );
    early['src/ui/App.tsx'] = `import { puzzles } from '../puzzles';\n`;
    early['src/puzzles/first/drawing.ts'] = `export const drawing = {};\n`;
    expect(problemsIn(early)).toEqual([]);
  });

  it('counts the files and the imports it read', () => {
    const { files, imports } = checkImports({
      paths: ['src/game/a.ts', 'src/game/b.ts', 'src/game/notes.md'],
      read: (path) =>
        path.endsWith('a.ts') ? `import './b';\nimport type { B } from './b';\n` : '',
      rules,
      parse: parser.parse,
    });
    expect({ files, imports }).toEqual({ files: 2, imports: 2 });
  });
});

describe('src/engine', () => {
  it('may not use a package of the interface', () => {
    expect(withFile('src/engine/sandbox.ts', `import { useState } from 'react';\n`)).toEqual([
      'src/engine/sandbox.ts:1',
    ]);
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

  it('may not let a puzzle import the helpers of its tests', () => {
    const code = `import { compile } from '../test-support/native';\nimport type { T } from '../puzzles.test';\n`;
    expect(withFile('src/puzzles/first/index.ts', code)).toEqual([
      'src/puzzles/first/index.ts:1',
      'src/puzzles/first/index.ts:2',
    ]);
  });

  it('may not use a package, or the game, or the interface', () => {
    const code = `import * as fc from 'fast-check';\nimport { queue } from '../../game/queue';\nimport { App } from '../../ui/App';\n`;
    expect(withFile('src/puzzles/first/index.ts', code)).toEqual([
      'src/puzzles/first/index.ts:1',
      'src/puzzles/first/index.ts:2',
      'src/puzzles/first/index.ts:3',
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
      `import { useState } from 'react';`,
      `import type { FC } from 'react';`,
    ].join('\n');
    expect(withFile('src/game/money.ts', code)).toEqual([
      'src/game/money.ts:1',
      'src/game/money.ts:2',
      'src/game/money.ts:3',
      'src/game/money.ts:4',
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
      `const all = import.meta.glob('../world/build/*.ts');`,
      `import type { World as X } from '../world/types';`,
      `export type { World as Y } from '../world/types';`,
      `const later = () => import('../world');`,
      `const page = <p>{String(import('../world/index'))}</p>;`,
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

describe('src/world', () => {
  it('may use only Three.js and its own files', () => {
    const code = [
      `import { useState } from 'react';`,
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
  });
});

describe('src/drawings and src/sound', () => {
  it('lets src/drawings import types only', () => {
    const code = `import { puzzles } from '../puzzles';\nimport type { Run } from '../engine/types';\nimport { Scene } from 'three';\n`;
    expect(withFile('src/drawings/bars.ts', code)).toEqual([
      'src/drawings/bars.ts:1',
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
});

describe('the rules file', () => {
  it('may not have two zones for the same file', () => {
    const overlapping = {
      ...rules,
      zones: [...rules.zones, { name: 'x', paths: ['src/ui/world'], mayImport: [], packages: [] }],
    };
    expect(() => problemsIn(clean, overlapping)).toThrow(/overlap/);
  });

  it('says what is wrong in words a person can act on', () => {
    const { problems } = checkImports({
      paths: ['src/ui/Company.tsx', 'src/world/index.ts'],
      read: (path) => (path.startsWith('src/ui') ? `import { type World } from '../world';\n` : ''),
      rules,
      parse: parser.parse,
    });
    expect(problems).toEqual([
      {
        file: 'src/ui/Company.tsx',
        line: 1,
        message:
          "src/ui may import src/world ('../world') only as types or with import(). Write `import type { … }`: the build keeps `import { type … }` as an import of the file.",
      },
    ]);
  });
});

describe('other ways to name a file', () => {
  it('reads a reference comment as a type import', () => {
    const code = `/// <reference path="../ui/globals.d.ts" />\n/// <reference path="./own.d.ts" />\nexport {};\n`;
    expect(withFile('src/sound/chime.ts', code)).toEqual(['src/sound/chime.ts:1']);
    expect(withFile('src/drawings/bars.ts', code)).toEqual([]);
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
