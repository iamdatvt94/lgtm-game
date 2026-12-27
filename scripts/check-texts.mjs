// Finds text for players that is written in a component. `pnpm check` runs it.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { API } from 'typescript/sync';
import { findTexts } from './lib/texts.mjs';

const root = join(import.meta.dirname, '..');
// The previews are for developers and stay in English.
const files = globSync('src/ui/**/*.{ts,tsx}', { cwd: root })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => !/\/(languages|preview)\/|\.test\.tsx?$/.test(file))
  .sort();

const api = new API();
const problems = files.flatMap((file) =>
  findTexts(api, file, readFileSync(join(root, file), 'utf8')).map(
    ({ line, text }) => `${file}:${line} "${text}"`,
  ),
);
api.close();

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(
    '\nPlayers read these texts, so they belong in src/ui/languages/en.ts, where every language has them.',
  );
  process.exitCode = 1;
} else {
  console.log(`Texts: none is written in the ${files.length} files of src/ui.`);
}
