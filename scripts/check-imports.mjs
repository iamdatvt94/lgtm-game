// @ts-check
// Fails when a file imports something its folder may not. The rules are in import-rules.json.
// Usage: node scripts/check-imports.mjs [project folder]
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { RulesMistake, checkImports, createParser, listProject } from './lib/imports.mjs';

/** @type {import('./lib/imports.mjs').Rules} */
const rules = JSON.parse(readFileSync(join(import.meta.dirname, 'import-rules.json'), 'utf8'));
const root = resolve(process.argv[2] ?? join(import.meta.dirname, '..'));

if (!existsSync(join(root, 'package.json'))) {
  console.error(`${root} has no package.json, so this check cannot tell which packages exist.`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const packages = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
].flatMap((kind) => Object.keys(manifest[kind] ?? {}));

const parser = createParser();
try {
  const { problems, files, imports } = checkImports({
    ...listProject(root, rules),
    read: (path) => readFileSync(join(root, path), 'utf8'),
    rules,
    parse: parser.parse,
    packages,
  });
  for (const { file, line, message } of problems) {
    console.error(`${file}${line ? `:${line}` : ''}  ${message}`);
  }
  if (problems.length > 0) {
    const count = `${problems.length} import ${problems.length === 1 ? 'problem' : 'problems'}`;
    console.error(`\n${count}. The rules are in scripts/import-rules.json.`);
    process.exitCode = 1;
  } else {
    console.log(`Imports: ${imports} imports in ${files} files follow the rules.`);
  }
} catch (error) {
  // A mistake in the rules file is no crash: say what it is, without a stack trace.
  if (!(error instanceof RulesMistake)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  parser.close();
}
