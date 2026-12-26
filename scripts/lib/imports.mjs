// @ts-check
import { builtinModules } from 'node:module';
import { posix } from 'node:path';
import {
  SyntaxKind,
  isArrayLiteralExpression,
  isCallExpression,
  isExportDeclaration,
  isExternalModuleReference,
  isIdentifier,
  isImportDeclaration,
  isImportEqualsDeclaration,
  isImportTypeNode,
  isLiteralTypeNode,
  isMetaProperty,
  isNamedExports,
  isNamedImports,
  isNewExpression,
  isNoSubstitutionTemplateLiteral,
  isPropertyAccessExpression,
  isStringLiteral,
} from 'typescript/ast';
import { API } from 'typescript/sync';

/**
 * When the imported file is loaded: `static` with the importing file, `dynamic` later, by
 * `import()`, and `type` never, because the build removes the import.
 * @typedef {'static' | 'dynamic' | 'type'} Loaded
 *
 * One import found in a file. `specifier` is null when the code does not give a plain string.
 * @typedef {object} Found
 * @property {number} line
 * @property {string | null} specifier
 * @property {Loaded} loaded
 * @property {string} form How the code wrote it, for messages.
 * @property {boolean} [inlineTypes] True for `import { type A } from`, which looks like types only.
 *
 * @typedef {'any' | 'types' | 'types-or-dynamic' | 'none'} How
 * @typedef {{ from: string, how?: How, in?: 'tests' }} Grant
 * @typedef {string[] | '*'} Packages
 * @typedef {{ name: string, paths: string[], mayImport: Grant[], packages: Packages }} Zone
 *
 * @typedef {object} Rules
 * @property {string[]} sourceExtensions
 * @property {string[]} skipFolders
 * @property {string[]} everyFileNeedsARule
 * @property {{ nameEndsWith: string[], folders: string[], mayImport: Grant[], packages: Packages }} tests
 * @property {Zone[]} zones
 *
 * @typedef {{ file: string, line: number, message: string }} Problem
 * @typedef {(file: string, text: string) => Found[]} Parse
 * @typedef {import('typescript/ast').Node} Node
 */

const RULES_FILE = 'scripts/import-rules.json';

/**
 * Starts the TypeScript parser. Call `close` when done, because it runs as a separate process.
 * @returns {{ parse: Parse, close: () => void }}
 */
export function createParser() {
  const api = new API();
  return {
    parse(file, text) {
      // The parser decides between TypeScript and TSX by the file name.
      const lease = api.createSourceFile(`/${file}`, text);
      try {
        return readImports(lease.sourceFile, text);
      } finally {
        lease.dispose();
      }
    },
    close: () => api.close(),
  };
}

/**
 * Finds every way a file can load another one, by walking the syntax tree.
 * @param {import('typescript/ast').SourceFile} sourceFile
 * @param {string} text
 * @returns {Found[]}
 */
function readImports(sourceFile, text) {
  /** @type {Found[]} */
  const found = [];
  const lineAt = (/** @type {number} */ end) => text.slice(0, end).split('\n').length;

  /**
   * @param {{ end: number }} node Where to point the reader. The line is the one it ends on.
   * @param {Node | undefined} specifier
   * @param {Loaded} loaded
   * @param {string} form
   * @param {boolean} [inlineTypes]
   */
  const add = (node, specifier, loaded, form, inlineTypes = false) => {
    found.push({
      line: lineAt(node.end),
      specifier: plainString(specifier),
      loaded,
      form,
      inlineTypes,
    });
  };

  for (const reference of sourceFile.referencedFiles) {
    found.push({
      line: lineAt(reference.end),
      specifier: reference.fileName,
      loaded: 'type',
      form: '/// <reference path>',
    });
  }

  /** @param {Node} node */
  const visit = (node) => {
    if (isImportDeclaration(node)) {
      const clause = node.importClause;
      if (clause?.phaseModifier === SyntaxKind.TypeKeyword) {
        add(node, node.moduleSpecifier, 'type', 'import type');
      } else {
        const names = clause?.namedBindings;
        const inlineTypes =
          !!clause &&
          !clause.name &&
          !!names &&
          isNamedImports(names) &&
          names.elements.length > 0 &&
          names.elements.every((element) => element.isTypeOnly);
        add(node, node.moduleSpecifier, 'static', 'import', inlineTypes);
      }
    } else if (isExportDeclaration(node)) {
      if (node.moduleSpecifier) {
        const names = node.exportClause;
        const inlineTypes =
          !!names &&
          isNamedExports(names) &&
          names.elements.length > 0 &&
          names.elements.every((element) => element.isTypeOnly);
        if (node.isTypeOnly) add(node, node.moduleSpecifier, 'type', 'export type … from');
        else add(node, node.moduleSpecifier, 'static', 'export … from', inlineTypes);
      }
    } else if (isImportEqualsDeclaration(node)) {
      const reference = node.moduleReference;
      if (isExternalModuleReference(reference)) {
        const loaded = node.isTypeOnly ? 'type' : 'static';
        add(node, reference.expression, loaded, 'import … = require()');
      }
    } else if (isImportTypeNode(node)) {
      const argument = node.argument;
      add(
        node,
        isLiteralTypeNode(argument) ? argument.literal : undefined,
        'type',
        'import() type',
      );
    } else if (isCallExpression(node)) {
      const callee = node.expression;
      const first = node.arguments[0];
      if (callee.kind === SyntaxKind.ImportKeyword) {
        add(node, first, 'dynamic', 'import()');
      } else if (isIdentifier(callee) && callee.text === 'require') {
        add(node, first, 'static', 'require()');
      } else if (
        isPropertyAccessExpression(callee) &&
        callee.name.text === 'glob' &&
        isImportMeta(callee.expression)
      ) {
        const patterns = first && isArrayLiteralExpression(first) ? [...first.elements] : [first];
        for (const pattern of patterns) {
          const written = plainString(pattern);
          // A pattern that starts with `!` only takes files away.
          if (written?.startsWith('!')) continue;
          found.push({
            line: lineAt(node.end),
            specifier: written === null ? null : folderOfPattern(written),
            loaded: 'static',
            form: 'import.meta.glob()',
          });
        }
      }
    } else if (isNewExpression(node)) {
      const [first, second] = node.arguments ?? [];
      const isUrl = isIdentifier(node.expression) && node.expression.text === 'URL';
      if (
        isUrl &&
        second &&
        isPropertyAccessExpression(second) &&
        second.name.text === 'url' &&
        isImportMeta(second.expression)
      ) {
        // Vite turns this into a request for the file, or into a worker.
        add(node, first, 'static', 'new URL(…, import.meta.url)');
      }
    }
    node.forEachChild((child) => {
      visit(child);
    });
  };
  visit(sourceFile);
  return found;
}

/** @param {Node} node */
function isImportMeta(node) {
  return (
    isMetaProperty(node) &&
    node.keywordToken === SyntaxKind.ImportKeyword &&
    node.name.text === 'meta'
  );
}

/**
 * @param {Node | undefined} node
 * @returns {string | null}
 */
function plainString(node) {
  if (node && (isStringLiteral(node) || isNoSubstitutionTemplateLiteral(node))) return node.text;
  return null;
}

/**
 * The part of a glob pattern that is a fixed folder: `../puzzles/` for `../puzzles/*.ts`.
 * @param {string} pattern
 */
function folderOfPattern(pattern) {
  const fixed = pattern.slice(0, firstIndexOfAny(pattern, '*?{[('));
  return fixed.slice(0, fixed.lastIndexOf('/') + 1) || './';
}

/**
 * @param {string} text
 * @param {string} characters
 */
function firstIndexOfAny(text, characters) {
  const places = [...characters].map((c) => text.indexOf(c)).filter((place) => place >= 0);
  return places.length > 0 ? Math.min(...places) : text.length;
}

/**
 * Checks every file against the rules.
 * @param {object} input
 * @param {string[]} input.paths Every file of the project, relative to its root, with `/`.
 * @param {(path: string) => string} input.read
 * @param {Rules} input.rules
 * @param {Parse} input.parse
 * @returns {{ problems: Problem[], files: number, imports: number }}
 */
export function checkImports({ paths, read, rules, parse }) {
  assertRules(rules);
  /** @type {Problem[]} */
  const problems = [];
  /** @type {Map<string, number>} */
  const withoutRule = new Map();
  let files = 0;
  let imports = 0;

  for (const file of [...paths].sort()) {
    const isSource = rules.sourceExtensions.some((extension) => file.endsWith(extension));
    const zone = zoneOf(rules, file);
    if (!zone) {
      const mustHaveRule = rules.everyFileNeedsARule.some((folder) => isInside(file, folder));
      if (isSource || mustHaveRule) {
        const place = placeWithoutRule(rules, file);
        withoutRule.set(place, (withoutRule.get(place) ?? 0) + 1);
      }
      continue;
    }
    if (!isSource) continue;
    files += 1;
    for (const found of parse(file, read(file))) {
      imports += 1;
      const message = judge(rules, zone, file, found);
      if (message) problems.push({ file, line: found.line, message });
    }
  }

  for (const [place, count] of withoutRule) {
    problems.push({
      file: place,
      line: 0,
      message: `has no rule (${count} ${count === 1 ? 'file' : 'files'}). Add a zone for it to ${RULES_FILE}, and to the table in AGENTS.md.`,
    });
  }
  problems.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
  return { problems, files, imports };
}

/**
 * @param {Rules} rules
 * @param {Zone} zone
 * @param {string} file
 * @param {Found} found
 * @returns {string | null} What is wrong, or null.
 */
function judge(rules, zone, file, found) {
  const { specifier, form } = found;
  if (specifier === null) {
    return `${form} needs a plain string, or this check cannot see what it loads.`;
  }
  const isTest = isTestPath(rules, file);
  const isRelative = specifier === '.' || specifier === '..' || /^\.\.?\//.test(specifier);

  if (!isRelative && !specifier.startsWith('/')) {
    const name = packageName(specifier);
    const allowed = isTest ? mergePackages(zone.packages, rules.tests.packages) : zone.packages;
    if (allowed === '*' || allowed.includes(name)) return null;
    const what = name === 'node:*' ? `the Node module '${specifier}'` : `the package '${name}'`;
    return `${zone.name} may not use ${what}. It may use ${listPackages(allowed)}.`;
  }

  // Vite accepts a suffix such as `?worker` or `?url`. The file is loaded all the same.
  const path = specifier.replace(/[?#].*$/, '');
  const joined = isRelative ? posix.join(posix.dirname(file), path) : path.slice(1);
  const target = posix.normalize(joined).replace(/\/$/, '');
  const shown = `'${specifier}'`;
  if (target === '..' || target.startsWith('../')) {
    return `${shown} leaves the project folder.`;
  }
  if (!isTest && isTestPath(rules, target)) {
    return `${shown} is a test file. Only tests may import it.`;
  }
  if (zone.paths.some((own) => isInside(target, own))) return null;

  const grants = [
    ...zone.mayImport.filter((grant) => grant.in !== 'tests' || isTest),
    ...(isTest ? rules.tests.mayImport : []),
  ].filter((grant) => isInside(target, grant.from));
  const longest = Math.max(0, ...grants.map((grant) => grant.from.length));
  const best = grants.filter((grant) => grant.from.length === longest);
  const hows = best.map((grant) => grant.how ?? 'any');

  if (hows.some((how) => allows(how, found.loaded))) return null;
  const where = `${target} (${shown})`;
  if (hows.includes('types-or-dynamic')) {
    return `${zone.name} may import ${where} only as types or with import(). ${typeHint(found)}`;
  }
  if (hows.includes('types')) {
    return `${zone.name} may import ${where} only as types. ${typeHint(found)}`;
  }
  return `${zone.name} may not import ${where}. ${describeZone(rules, zone, isTest)}`;
}

/**
 * @param {How} how
 * @param {Loaded} loaded
 */
function allows(how, loaded) {
  if (how === 'any') return true;
  if (how === 'types') return loaded === 'type';
  if (how === 'types-or-dynamic') return loaded !== 'static';
  return false;
}

/** @param {Found} found */
function typeHint(found) {
  return found.inlineTypes
    ? 'Write `import type { … }`: the build keeps `import { type … }` as an import of the file.'
    : 'Write `import type`.';
}

/**
 * @param {Rules} rules
 * @param {Zone} zone
 * @param {boolean} isTest
 */
function describeZone(rules, zone, isTest) {
  const grants = [
    ...zone.mayImport.filter((grant) => grant.in !== 'tests' || isTest),
    ...(isTest ? rules.tests.mayImport : []),
  ].filter((grant) => grant.how !== 'none');
  if (grants.length === 0) return 'It may import only its own files.';
  const notes = {
    any: '',
    types: ' (types only)',
    'types-or-dynamic': ' (types or import())',
    none: '',
  };
  const list = grants.map((grant) => `${grant.from}${notes[grant.how ?? 'any']}`);
  return `Besides its own files, it may import: ${[...new Set(list)].join(', ')}.`;
}

/**
 * `react` for `react/jsx-runtime`, `@codemirror/view` for `@codemirror/view/x`, and `node:*` for
 * every module built into Node.
 * @param {string} specifier
 */
function packageName(specifier) {
  if (specifier.startsWith('node:') || builtinModules.includes(specifier)) return 'node:*';
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier);
}

/**
 * @param {Packages} a
 * @param {Packages} b
 * @returns {Packages}
 */
function mergePackages(a, b) {
  return a === '*' || b === '*' ? '*' : [...a, ...b];
}

/** @param {string[]} packages */
function listPackages(packages) {
  return packages.length === 0 ? 'no package' : `only ${packages.join(', ')}`;
}

/**
 * True when `path` is the folder or file `place`, or is inside the folder. An import may leave out
 * the extension, so `src/puzzles/types` is the file `src/puzzles/types.ts`.
 * @param {string} path
 * @param {string} place
 */
function isInside(path, place) {
  if (path === place || path.startsWith(`${place}/`)) return true;
  const file = withoutExtension(place);
  return file !== place && file === withoutExtension(path);
}

/** @param {string} path */
function withoutExtension(path) {
  return path.replace(/\.[cm]?[jt]sx?$/, '');
}

/**
 * @param {Rules} rules
 * @param {string} path
 */
function zoneOf(rules, path) {
  return rules.zones.find((zone) => zone.paths.some((own) => isInside(path, own)));
}

/**
 * @param {Rules} rules
 * @param {string} path A file, or the target of an import, which may have no extension.
 */
function isTestPath(rules, path) {
  const parts = path.split('/');
  const name = parts.pop() ?? '';
  return (
    parts.some((folder) => rules.tests.folders.includes(folder)) ||
    rules.tests.nameEndsWith.some(
      (ending) => name.endsWith(ending) || name.endsWith(withoutExtension(ending)),
    )
  );
}

/**
 * Names the folder to report for a file that no zone covers: `src/new` for `src/new/a/b.ts`.
 * @param {Rules} rules
 * @param {string} file
 */
function placeWithoutRule(rules, file) {
  const parts = file.split('/');
  const depth = rules.everyFileNeedsARule.includes(parts[0] ?? '') ? 2 : 1;
  return parts.slice(0, depth).join('/');
}

/**
 * Two zones that overlap would make the answer depend on their order.
 * @param {Rules} rules
 */
function assertRules(rules) {
  const all = rules.zones.flatMap((zone) => zone.paths.map((path) => ({ zone, path })));
  for (const a of all) {
    for (const b of all) {
      if (a !== b && isInside(a.path, b.path)) {
        throw new Error(`${RULES_FILE}: '${a.path}' and '${b.path}' overlap.`);
      }
    }
  }
}
