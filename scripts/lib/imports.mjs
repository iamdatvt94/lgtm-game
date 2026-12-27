// @ts-check
import { readdirSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, posix } from 'node:path';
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
  isNumericLiteral,
  isObjectLiteralExpression,
  isPropertyAccessExpression,
  isPropertyAssignment,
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
 * @property {{ patterns: string[], base: string | null }} [glob] Set for `import.meta.glob()`.
 *
 * @typedef {'any' | 'types' | 'types-or-dynamic' | 'none'} How
 * @typedef {{ from: string, how?: How, in?: 'tests' }} Grant
 * @typedef {string[] | '*'} Packages
 *
 * @typedef {object} Zone
 * @property {string} name
 * @property {string[]} paths
 * @property {Grant[]} mayImport
 * @property {Packages} packages
 * @property {string[]} [importedOnlyBy] Names of the only zones whose code may import this one.
 *
 * @typedef {object} TestRules
 * @property {string[]} [about]
 * @property {string[]} nameEndsWith
 * @property {string[]} folders
 * @property {Grant[]} mayImport
 * @property {Packages} packages
 *
 * @typedef {object} Rules
 * @property {string[]} [about]
 * @property {string[]} sourceExtensions
 * @property {string[]} skipFolders
 * @property {string[]} everyFileNeedsARule
 * @property {TestRules} tests
 * @property {Zone[]} zones
 *
 * @typedef {{ file: string, line: number, message: string }} Problem
 * @typedef {(file: string, text: string) => Found[]} Parse
 * @typedef {import('typescript/ast').Node} Node
 *
 * What the checker knows about the project while it judges one import.
 * @typedef {object} Project
 * @property {Rules} rules
 * @property {string[]} paths Every file, sorted.
 * @property {Set<string>} files The same files, for lookups.
 * @property {Map<string, string>} lowerCase From each file in small letters to the file.
 * @property {string[]} packages The packages that package.json names.
 */

const RULES_FILE = 'scripts/import-rules.json';

/** A mistake in the rules file itself. */
export class RulesMistake extends Error {}

/**
 * Lists the files of a project, and the links in it. `skipFolders` are left out at the top only:
 * a folder named `dist` inside `src` is code like any other. A symbolic link or a junction is
 * not followed, because Vite would follow it to code that this check cannot place.
 * @param {string} root
 * @param {Pick<Rules, 'skipFolders'>} rules
 * @returns {{ paths: string[], links: string[] }} Relative to the root, with `/`, sorted.
 */
export function listProject(root, rules) {
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const links = [];
  /** @param {string} folder Empty for the root itself. */
  const walk = (folder) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) links.push(path);
      else if (entry.isFile()) paths.push(path);
      else if (entry.isDirectory()) {
        if (folder !== '' || !rules.skipFolders.includes(entry.name)) walk(path);
      }
    }
  };
  walk('');
  return { paths: paths.sort(), links: links.sort() };
}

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
      const literal = isLiteralTypeNode(argument) ? argument.literal : undefined;
      add(node, literal, 'type', 'import() type');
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
        found.push({ line: lineAt(node.end), ...readGlob(first, node.arguments[1]) });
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

/**
 * Reads the two arguments of `import.meta.glob()`. The patterns and the options must be written
 * out in place, or nobody can tell which files the call loads.
 * @param {Node | undefined} first
 * @param {Node | undefined} second
 * @returns {Omit<Found, 'line'>}
 */
function readGlob(first, second) {
  const form = 'import.meta.glob()';
  /** @type {Omit<Found, 'line'>} */
  const unreadable = { specifier: null, loaded: 'static', form };

  const written = first && isArrayLiteralExpression(first) ? [...first.elements] : [first];
  /** @type {string[]} */
  const patterns = [];
  for (const node of written) {
    const pattern = plainString(node);
    if (pattern === null) return unreadable;
    patterns.push(pattern);
  }
  if (patterns.length === 0) return unreadable;

  /** @type {string | null} */
  let base = null;
  let eager = false;
  if (second) {
    if (!isObjectLiteralExpression(second)) return unreadable;
    for (const property of second.properties) {
      if (!isPropertyAssignment(property)) return unreadable;
      const name = property.name;
      if (!isIdentifier(name) && !isStringLiteral(name)) return unreadable;
      const value = property.initializer;
      if (name.text === 'base') {
        base = plainString(value);
        if (base === null) return unreadable;
      } else if (name.text === 'eager') {
        if (value.kind !== SyntaxKind.TrueKeyword && value.kind !== SyntaxKind.FalseKeyword) {
          return unreadable;
        }
        eager = value.kind === SyntaxKind.TrueKeyword;
      } else if (!isPlainValue(value)) {
        return unreadable;
      }
    }
  }
  // With `eager`, Vite puts the files into the importing file. Without it, each is an import().
  return {
    specifier: patterns.join(', '),
    loaded: eager ? 'static' : 'dynamic',
    form,
    glob: { patterns, base },
  };
}

/**
 * True for a value that is written out in place: text, a number, true, false, or an object of
 * these.
 * @param {Node} node
 * @returns {boolean}
 */
function isPlainValue(node) {
  if (plainString(node) !== null || isNumericLiteral(node)) return true;
  if (node.kind === SyntaxKind.TrueKeyword || node.kind === SyntaxKind.FalseKeyword) return true;
  return (
    isObjectLiteralExpression(node) &&
    node.properties.every(
      (property) =>
        isPropertyAssignment(property) &&
        (isIdentifier(property.name) || isStringLiteral(property.name)) &&
        isPlainValue(property.initializer),
    )
  );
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
 * Checks every file against the rules.
 * @param {object} input
 * @param {string[]} input.paths Every file of the project, relative to its root, with `/`.
 * @param {(path: string) => string} input.read
 * @param {Rules} input.rules
 * @param {Parse} input.parse
 * @param {string[]} input.packages The packages that package.json names.
 * @param {string[]} [input.links] Symbolic links and junctions. The check does not follow them.
 * @returns {{ problems: Problem[], files: number, imports: number }}
 */
export function checkImports({ paths, read, rules, parse, packages, links = [] }) {
  assertRules(rules);
  const sorted = [...paths].sort();
  /** @type {Project} */
  const project = {
    rules,
    paths: sorted,
    files: new Set(sorted),
    lowerCase: new Map(sorted.map((path) => [path.toLowerCase(), path])),
    packages,
  };
  /** @type {Problem[]} */
  const problems = [];
  /** @type {Map<string, number>} */
  const withoutRule = new Map();
  let files = 0;
  let imports = 0;

  for (const link of links) {
    if (rules.everyFileNeedsARule.some((folder) => covers(folder, link))) {
      const message = 'is a link to another place. This check does not follow links. Remove it.';
      problems.push({ file: link, line: 0, message });
    }
  }

  for (const file of sorted) {
    const isSource = rules.sourceExtensions.some((extension) => file.endsWith(extension));
    const zone = zoneOf(rules, file);
    if (!zone) {
      const mustHaveRule = rules.everyFileNeedsARule.some((folder) => covers(folder, file));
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
      const message = judge(project, zone, file, found);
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
 * @param {Project} project
 * @param {Zone} zone
 * @param {string} file
 * @param {Found} found
 * @returns {string | null} What is wrong, or null.
 */
function judge(project, zone, file, found) {
  const { specifier, form } = found;
  if (specifier === null) {
    return form === 'import.meta.glob()'
      ? `${form} needs plain strings for its patterns and plain values for its options, or this check cannot see what it loads.`
      : `${form} needs a plain string, or this check cannot see what it loads.`;
  }
  if (specifier.includes('\\')) {
    return `'${specifier}' has a backslash. Write the path with /.`;
  }
  const isTest = isTestFile(project.rules, file);
  if (found.glob) return judgeGlob(project, zone, file, isTest, found, found.glob);

  const isRelative = specifier === '.' || specifier === '..' || /^\.\.?\//.test(specifier);
  if (!isRelative && !specifier.startsWith('/')) {
    return judgePackage(project, zone, isTest, specifier);
  }

  // Vite accepts a suffix such as `?worker` or `?url`. The file is loaded all the same.
  const path = specifier.replace(/[?#].*$/, '');
  const joined = isRelative ? posix.join(posix.dirname(file), path) : path.slice(1);
  const written = posix.normalize(joined).replace(/\/$/, '');
  if (written === '..' || written.startsWith('../')) {
    return `'${specifier}' leaves the project folder.`;
  }
  const target = resolveTarget(project, written);
  if (!project.files.has(target)) {
    // Windows and macOS find `../World` for the folder `world`. Linux, and so CI, does not.
    const real = candidates(project.rules, written)
      .map((path) => project.lowerCase.get(path.toLowerCase()))
      .find((path) => path !== undefined);
    if (real) {
      return `'${specifier}' names ${real} with other capital letters. Write the name as the file has it.`;
    }
  }
  return judgeTarget(project, zone, isTest, target, found, `${target} ('${specifier}')`);
}

/**
 * @param {Project} project
 * @param {Zone} zone
 * @param {boolean} isTest
 * @param {string} specifier
 * @returns {string | null}
 */
function judgePackage({ rules, packages }, zone, isTest, specifier) {
  const name = packageName(specifier);
  const allowed = isTest ? mergePackages(zone.packages, rules.tests.packages) : zone.packages;
  if (name === 'node:*') {
    if (allowed === '*' || allowed.includes(name)) return null;
    return `${zone.name} may not use the Node module '${specifier}'. It may use ${listPackages(allowed)}.`;
  }
  if (allowed === '*') {
    // Without this, a path alias such as `@/world` would pass as if it were a package.
    if (packages.includes(name)) return null;
    return `'${specifier}' is not a package in package.json. For a file of the project, write a relative path.`;
  }
  if (allowed.includes(name)) return null;
  return `${zone.name} may not use the package '${name}'. It may use ${listPackages(allowed)}.`;
}

/**
 * Judges one file that an import loads.
 * @param {Project} project
 * @param {Zone} zone The zone of the importing file.
 * @param {boolean} isTest Whether the importing file is a test.
 * @param {string} target The file, as `resolveTarget` gives it.
 * @param {Found} found
 * @param {string} shown The target, as the message names it.
 * @returns {string | null}
 */
function judgeTarget({ rules, files }, zone, isTest, target, found, shown) {
  const targetIsTest = files.has(target) ? isTestFile(rules, target) : looksLikeTest(rules, target);
  if (!isTest && targetIsTest) {
    return `${shown} is a test file. Only tests may import it.`;
  }
  const targetZone = zoneOf(rules, target);
  // The files of a zone with `*` in its path are single files, not one folder.
  if (targetZone === zone && !isPattern(zone)) return null;

  if (targetZone?.importedOnlyBy && !isTest && !targetZone.importedOnlyBy.includes(zone.name)) {
    const only = targetZone.importedOnlyBy.join(', ');
    return `${zone.name} may not import ${shown}. Only ${only} may import ${targetZone.name}.`;
  }

  const own = zone.mayImport.filter((grant) => grant.in !== 'tests' || isTest);
  const hows = bestGrants(own, target);
  if (hows.some((how) => allows(how, found.loaded))) return null;
  // What every test may import is judged apart, so a narrower grant of the zone cannot take it away.
  const forTests = isTest ? bestGrants(rules.tests.mayImport, target) : [];
  if (forTests.some((how) => allows(how, found.loaded))) return null;

  if (hows.includes('types-or-dynamic')) {
    return `${zone.name} may import ${shown} only as types or with import(). ${typeHint(found)}`;
  }
  if (hows.includes('types')) {
    return `${zone.name} may import ${shown} only as types. ${typeHint(found)}`;
  }
  return `${zone.name} may not import ${shown}. ${describeZone(rules, zone, isTest)}`;
}

/**
 * Judges `import.meta.glob()` by the files its patterns match, one by one.
 * @param {Project} project
 * @param {Zone} zone
 * @param {string} file
 * @param {boolean} isTest
 * @param {Found} found
 * @param {{ patterns: string[], base: string | null }} glob
 * @returns {string | null}
 */
function judgeGlob(project, zone, file, isTest, found, glob) {
  const here = posix.dirname(file);
  const { base } = glob;
  // As Vite reads it: from the project folder with a leading `/`, else from the folder of the file.
  const from = base === null ? here : base.startsWith('/') ? base.slice(1) : posix.join(here, base);

  /** @type {RegExp[]} */
  const wanted = [];
  /** @type {RegExp[]} */
  const unwanted = [];
  for (const pattern of glob.patterns) {
    const negative = pattern.startsWith('!');
    const body = negative ? pattern.slice(1) : pattern;
    // Vite reads any other start as the name of a package or an alias.
    if (!/^(\.\.?\/|\/|\*\*)/.test(body)) {
      return `import.meta.glob() needs a pattern that starts with ./, ../, / or **, not '${pattern}'.`;
    }
    // A leading `/` is the project folder, also with a base. A leading `**` is any folder.
    const full = body.startsWith('**')
      ? body
      : body.startsWith('/')
        ? posix.normalize(body.slice(1))
        : posix.join(from, body);
    if (full === '..' || full.startsWith('../')) return `'${pattern}' leaves the project folder.`;
    const expressions = climbsAfterWildcard(body) ? null : patternToExpressions(full);
    if (expressions === null) {
      return `This check cannot read the pattern '${pattern}'. Use only *, **, ? and {a,b}.`;
    }
    (negative ? unwanted : wanted).push(...expressions);
  }

  // Vite leaves out the file that holds the call.
  const matches = project.paths.filter(
    (path) =>
      path !== file &&
      wanted.some((expression) => expression.test(path)) &&
      !unwanted.some((expression) => expression.test(path)),
  );
  /** @type {string[]} */
  const wrong = [];
  for (const target of matches) {
    const message = judgeTarget(project, zone, isTest, target, found, target);
    if (message) wrong.push(message);
  }
  const [first] = wrong;
  if (first === undefined) return null;
  const more = wrong.length > 1 ? `, and ${wrong.length - 1} more` : '';
  return `import.meta.glob('${found.specifier}') takes in a file it may not${more}. ${first}`;
}

/**
 * True when `..` comes after a wildcard. Joining paths would then drop the wildcard.
 * @param {string} pattern
 */
function climbsAfterWildcard(pattern) {
  const parts = pattern.split('/');
  const firstWild = parts.findIndex((part) => /[*?{}]/.test(part));
  return firstWild >= 0 && parts.slice(firstWild).includes('..');
}

/**
 * Turns a glob pattern into regular expressions, one for each choice of its `{a,b}` parts.
 * Returns null for a pattern with syntax that this check does not know.
 * @param {string} pattern A path from the project root.
 * @returns {RegExp[] | null}
 */
function patternToExpressions(pattern) {
  if (/[[\]()]/.test(pattern)) return null;
  let choices = [pattern];
  while (choices.some((choice) => choice.includes('{'))) {
    /** @type {string[]} */
    const next = [];
    for (const choice of choices) {
      const open = choice.indexOf('{');
      if (open < 0) {
        next.push(choice);
        continue;
      }
      const close = choice.indexOf('}', open);
      const inside = choice.slice(open + 1, close);
      // `{1..3}` is a range of numbers for Vite. This check does not read it.
      if (close < 0 || inside.includes('{') || inside.includes('..')) return null;
      for (const option of inside.split(',')) {
        next.push(choice.slice(0, open) + option + choice.slice(close + 1));
      }
    }
    choices = next;
  }
  if (choices.some((choice) => choice.includes('}'))) return null;

  /** @type {RegExp[]} */
  const expressions = [];
  for (const choice of choices) {
    const parts = choice.split('/');
    let source = '';
    for (const [place, part] of parts.entries()) {
      const isLast = place === parts.length - 1;
      if (part === '**') {
        source += isLast ? '.*' : '(?:[^/]+/)*';
        continue;
      }
      if (part.includes('**')) return null;
      for (const character of part) {
        if (character === '*') source += '[^/]*';
        else if (character === '?') source += '[^/]';
        else source += /[.+^$|\\]/.test(character) ? `\\${character}` : character;
      }
      if (!isLast) source += '/';
    }
    expressions.push(new RegExp(`^${source}$`));
  }
  return expressions;
}

/**
 * Finds the file that a written path names, the way TypeScript and Vite do: the path itself, the
 * path with an extension, `.js` for a `.ts` file, or the `index` file of a folder. Returns the
 * written path when the project has no such file.
 * @param {Project} project
 * @param {string} written
 */
function resolveTarget({ rules, files }, written) {
  return candidates(rules, written).find((path) => files.has(path)) ?? written;
}

/**
 * The files that a written path can name, in the order in which they are tried.
 * @param {Rules} rules
 * @param {string} written
 * @returns {string[]}
 */
function candidates(rules, written) {
  const list = [written];
  const swaps = { '.js': ['.ts', '.tsx'], '.jsx': ['.tsx'], '.mjs': ['.mts'], '.cjs': ['.cts'] };
  for (const [from, to] of Object.entries(swaps)) {
    if (!written.endsWith(from)) continue;
    const stem = written.slice(0, -from.length);
    list.push(...to.map((extension) => stem + extension));
  }
  for (const stem of [written, `${written}/index`]) {
    list.push(...rules.sourceExtensions.map((extension) => stem + extension));
  }
  return list;
}

/**
 * The grants that name the target most exactly, as the ways they allow.
 * @param {Grant[]} grants
 * @param {string} target
 * @returns {How[]}
 */
function bestGrants(grants, target) {
  const matching = grants.filter((grant) => covers(grant.from, target));
  const longest = Math.max(0, ...matching.map((grant) => grant.from.length));
  return matching
    .filter((grant) => grant.from.length === longest)
    .map((grant) => grant.how ?? 'any');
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
  if (grants.length === 0) {
    return isPattern(zone) ? 'It may import nothing.' : 'It may import only its own files.';
  }
  const notes = {
    any: '',
    types: ' (types only)',
    'types-or-dynamic': ' (types or import())',
    none: '',
  };
  const list = grants.map((grant) => `${grant.from}${notes[grant.how ?? 'any']}`);
  const start = isPattern(zone) ? 'It may import only' : 'Besides its own files, it may import';
  return `${start}: ${[...new Set(list)].join(', ')}.`;
}

/** @param {Zone} zone */
function isPattern(zone) {
  return zone.paths.some((path) => path.includes('*'));
}

/**
 * `preact` for `preact/jsx-runtime`, `@playwright/test` for `@playwright/test/x`, and `node:*` for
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
 * True when `path` is the folder or file `place`, or is inside the folder. `*` in `place` stands
 * for one folder or file name. A path may leave out the extension of a file, so
 * `src/puzzles/types` is the file `src/puzzles/types.ts`.
 * @param {string} place
 * @param {string} path
 */
function covers(place, path) {
  const wanted = place.split('/');
  const given = path.split('/');
  if (given.length < wanted.length) return false;
  return wanted.every((name, at) => {
    const part = given[at] ?? '';
    if (name === '*' || name === part) return true;
    const isLast = at === wanted.length - 1 && at === given.length - 1;
    const stem = withoutExtension(name);
    return isLast && stem !== name && stem === withoutExtension(part);
  });
}

/** @param {string} path */
function withoutExtension(path) {
  return path.replace(/\.[cm]?[jt]sx?$/, '');
}

/**
 * The zone of a file. When two zones cover it, the one with the longer path wins. So a zone for
 * one file, or for a pattern such as "the drawing.ts of every puzzle", takes files out of the
 * zone of their folder.
 * @param {Rules} rules
 * @param {string} path
 * @returns {Zone | undefined}
 */
function zoneOf(rules, path) {
  /** @type {Zone | undefined} */
  let best;
  let depth = 0;
  for (const zone of rules.zones) {
    for (const place of zone.paths) {
      const length = place.split('/').length;
      if (length > depth && covers(place, path)) {
        best = zone;
        depth = length;
      }
    }
  }
  return best;
}

/**
 * True for a file of the project that is a test, by the names in the rules.
 * @param {Rules} rules
 * @param {string} file
 */
function isTestFile(rules, file) {
  const folders = file.split('/');
  const name = folders.pop() ?? '';
  return (
    folders.some((folder) => rules.tests.folders.includes(folder)) ||
    rules.tests.nameEndsWith.some((ending) => name.endsWith(ending))
  );
}

/**
 * For a path that names no file of the project: true when it could still be a test. This errs
 * on the side of "test", because the answer only ever forbids an import.
 * @param {Rules} rules
 * @param {string} path
 */
function looksLikeTest(rules, path) {
  const parts = path.split('/');
  const name = withoutExtension(parts.at(-1) ?? '');
  return (
    parts.some((part) => rules.tests.folders.includes(part)) ||
    rules.tests.nameEndsWith.some((ending) => name.endsWith(withoutExtension(ending)))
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

const HOWS = ['any', 'types', 'types-or-dynamic', 'none'];

/**
 * Stops on a rules file with a mistake in it. A misspelled key must never make a rule looser.
 * @param {Rules} rules
 */
function assertRules(rules) {
  /** @type {string[]} */
  const wrong = [];
  const isList = (/** @type {unknown} */ value) =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');
  /**
   * @param {string} where
   * @param {object} value
   * @param {string[]} known
   */
  const onlyKeys = (where, value, known) => {
    for (const key of Object.keys(value ?? {})) {
      if (!known.includes(key)) wrong.push(`${where} has the unknown key '${key}'.`);
    }
  };
  /**
   * @param {string} where
   * @param {{ mayImport?: Grant[], packages?: Packages }} holder
   */
  const checkGrantsAndPackages = (where, holder) => {
    if (holder.packages !== '*' && !isList(holder.packages)) {
      wrong.push(`${where} needs 'packages': a list of names, or '*'.`);
    }
    if (!Array.isArray(holder.mayImport)) {
      wrong.push(`${where} needs 'mayImport': a list.`);
      return;
    }
    for (const grant of holder.mayImport) {
      onlyKeys(`${where}, in mayImport,`, grant, ['from', 'how', 'in']);
      if (typeof grant?.from !== 'string' || grant.from === '') {
        wrong.push(`${where} needs 'from' in every entry of mayImport.`);
      }
      if (grant?.how !== undefined && !HOWS.includes(grant.how)) {
        wrong.push(`${where} has the unknown 'how' value '${grant.how}'.`);
      }
      if (grant?.in !== undefined && grant.in !== 'tests') {
        wrong.push(`${where} has the unknown 'in' value '${grant.in}'.`);
      }
    }
  };

  const top = ['about', 'sourceExtensions', 'skipFolders', 'everyFileNeedsARule', 'tests', 'zones'];
  onlyKeys('The file', rules, top);
  if (!isList(rules.sourceExtensions)) wrong.push("'sourceExtensions' must be a list of names.");
  if (!isList(rules.skipFolders)) wrong.push("'skipFolders' must be a list of names.");
  if (!isList(rules.everyFileNeedsARule)) wrong.push("'everyFileNeedsARule' must be a list.");

  /** @type {Partial<TestRules>} */
  const tests = rules.tests ?? {};
  onlyKeys("'tests'", tests, ['about', 'nameEndsWith', 'folders', 'mayImport', 'packages']);
  if (!isList(tests.nameEndsWith)) wrong.push("'tests' needs 'nameEndsWith': a list of names.");
  if (!isList(tests.folders)) wrong.push("'tests' needs 'folders': a list of names.");
  checkGrantsAndPackages("'tests'", tests);

  /** @type {Partial<Zone>[]} */
  const zones = Array.isArray(rules.zones) ? rules.zones : [];
  if (zones.length === 0) wrong.push("'zones' must be a list with at least one zone.");
  const names = zones.map((zone) => zone.name);
  /** @type {Set<string>} */
  const seen = new Set();
  for (const zone of zones) {
    const where = `The zone '${zone.name}'`;
    onlyKeys(where, zone, ['name', 'paths', 'mayImport', 'packages', 'importedOnlyBy']);
    if (typeof zone.name !== 'string' || zone.name === '') wrong.push('Every zone needs a name.');
    if (names.filter((name) => name === zone.name).length > 1)
      wrong.push(`${where} is there twice.`);
    const paths = isList(zone.paths) ? (zone.paths ?? []) : [];
    if (paths.length === 0) wrong.push(`${where} needs 'paths': a list of folders or files.`);
    for (const path of paths) {
      if (seen.has(path)) wrong.push(`The path '${path}' is in two zones.`);
      seen.add(path);
    }
    checkGrantsAndPackages(where, zone);
    if (zone.importedOnlyBy !== undefined) {
      const only = isList(zone.importedOnlyBy) ? zone.importedOnlyBy : [];
      if (only.length === 0) wrong.push(`${where} needs a list of zone names in 'importedOnlyBy'.`);
      for (const name of only) {
        if (!names.includes(name))
          wrong.push(`${where} names no zone in 'importedOnlyBy': '${name}'.`);
      }
    }
  }
  if (wrong.length > 0) {
    throw new RulesMistake(`${RULES_FILE} has a mistake:\n  ${wrong.join('\n  ')}`);
  }
}
