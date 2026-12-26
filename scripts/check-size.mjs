// @ts-check
// Fails when a group of built files is larger than its limit in size-budgets.json.
// Run `pnpm build` first. Usage: node scripts/check-size.mjs [dist folder]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { format, measure, passes, validateBudgets } from './lib/size.mjs';

/** @type {import('./lib/size.mjs').Budgets} */
const budgets = JSON.parse(readFileSync(join(import.meta.dirname, 'size-budgets.json'), 'utf8'));
const mistakes = validateBudgets(budgets);
if (mistakes.length > 0) {
  for (const mistake of mistakes) console.error(mistake);
  console.error(
    '\nThe size check failed, because its data file has a mistake. Nothing was measured.',
  );
  process.exit(1);
}
const dist = resolve(process.argv[2] ?? join(import.meta.dirname, '..', 'dist'));

/**
 * @param {string} folder Relative to `dist`, with `/`. Empty for `dist` itself.
 * @returns {string[]}
 */
function listFiles(folder) {
  return readdirSync(join(dist, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

if (!existsSync(join(dist, budgets.manifest))) {
  console.error(`${join(dist, budgets.manifest)} is missing. Run \`pnpm build\` first.`);
  console.error('If it is still missing, check `build.manifest` in vite.config.ts.');
  process.exit(1);
}

/** @type {Record<string, number>} */
const sizes = {};
for (const file of listFiles('')) {
  // The default level. Vite prints slightly larger sizes, because it uses another gzip.
  sizes[file] = gzipSync(readFileSync(join(dist, file))).length;
}
const manifest = JSON.parse(readFileSync(join(dist, budgets.manifest), 'utf8'));
const report = measure({ sizes, manifest, budgets });

console.log(format(report));
if (!passes(report)) {
  console.error('\nThe size check failed. The limits are in scripts/size-budgets.json.');
  process.exitCode = 1;
}
