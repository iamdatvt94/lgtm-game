// @ts-check
// Fails when a file imports something its folder may not. The rules are in import-rules.json.
// Usage: node scripts/check-imports.mjs [project folder]
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkImports, createParser } from './lib/imports.mjs';

/** @type {import('./lib/imports.mjs').Rules} */
const rules = JSON.parse(readFileSync(join(import.meta.dirname, 'import-rules.json'), 'utf8'));
const root = resolve(process.argv[2] ?? join(import.meta.dirname, '..'));

/**
 * @param {string} folder Relative to the root, with `/`. Empty for the root itself.
 * @returns {string[]}
 */
function listFiles(folder) {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return rules.skipFolders.includes(entry.name) ? [] : listFiles(path);
    return entry.isFile() ? [path] : [];
  });
}

const parser = createParser();
try {
  const { problems, files, imports } = checkImports({
    paths: listFiles(''),
    read: (path) => readFileSync(join(root, path), 'utf8'),
    rules,
    parse: parser.parse,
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
} finally {
  parser.close();
}
