// @ts-check

/**
 * One size group from size-budgets.json. `target` and `limit` are in kB of 1000 bytes.
 * @typedef {object} Group
 * @property {string} id
 * @property {string} name
 * @property {number} target The goal in docs/ARCHITECTURE.md.
 * @property {number} limit What the check enforces today.
 * @property {string} [note] Where the limit comes from, for people.
 * @property {boolean} [each] The limit is for each file, because a player loads only one of them.
 * @property {string[]} files Files in `dist` that the manifest does not list, by exact path.
 * @property {string[]} sources Source files, or folders ending in `/`, whose built files belong here. `*` stands for one name.
 * @property {string[]} chunks Names of built chunks, without the hash, that belong here.
 *
 * @typedef {object} Budgets
 * @property {string} manifest Where Vite writes its manifest, relative to `dist`. The page never asks for it.
 * @property {Group[]} groups
 *
 * One entry of Vite's manifest. `imports` and `dynamicImports` hold manifest keys, `css` and
 * `assets` hold file paths.
 * @typedef {object} Chunk
 * @property {string} file
 * @property {string} [src]
 * @property {string} [name]
 * @property {string[]} [imports]
 * @property {string[]} [dynamicImports]
 * @property {string[]} [css]
 * @property {string[]} [assets]
 *
 * @typedef {{ file: string, bytes: number }} Sized
 * @typedef {object} Row
 * @property {Group} group
 * @property {Sized[]} files
 * @property {number} bytes Of all files, or of the largest one when the limit is for `each`.
 * @property {boolean} over
 *
 * @typedef {{ rows: Row[], notLoaded: Sized[], problems: string[] }} Report
 */

const BUDGETS_FILE = 'scripts/size-budgets.json';

/**
 * Finds the mistakes in size-budgets.json. A limit that is missing or is not a number must stop
 * the check, because every size compares as "not over" against it.
 * @param {unknown} budgets
 * @returns {string[]} One line for each mistake. Empty when the file is right.
 */
export function validateBudgets(budgets) {
  /** @type {string[]} */
  const wrong = [];
  const isObject = (/** @type {unknown} */ value) =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  const isText = (/** @type {unknown} */ value) => typeof value === 'string' && value !== '';
  /**
   * @param {string} where
   * @param {object} value
   * @param {string[]} known
   */
  const onlyKeys = (where, value, known) => {
    for (const key of Object.keys(value)) {
      if (!known.includes(key)) wrong.push(`${where} has the unknown key '${key}'.`);
    }
  };

  if (!isObject(budgets)) return [`${BUDGETS_FILE} must hold one object.`];
  const file = /** @type {Record<string, unknown>} */ (budgets);
  onlyKeys('The file', file, ['about', 'manifest', 'groups']);
  if (!isText(file['manifest']))
    wrong.push("The file needs 'manifest': the path of Vite's manifest.");
  const groups = Array.isArray(file['groups']) ? file['groups'] : [];
  if (groups.length === 0) wrong.push("The file needs 'groups': a list with at least one group.");

  /** @type {Set<unknown>} */
  const ids = new Set();
  for (const [place, value] of groups.entries()) {
    if (!isObject(value)) {
      wrong.push(`Group ${place + 1} must be an object.`);
      continue;
    }
    const group = /** @type {Record<string, unknown>} */ (value);
    const where = isText(group['id']) ? `The group '${group['id']}'` : `Group ${place + 1}`;
    onlyKeys(where, group, [
      'id',
      'name',
      'target',
      'limit',
      'note',
      'each',
      'files',
      'sources',
      'chunks',
    ]);
    if (!isText(group['id'])) wrong.push(`${where} needs 'id': a short name.`);
    else if (ids.has(group['id'])) wrong.push(`${where} is there twice.`);
    ids.add(group['id']);
    if (!isText(group['name'])) wrong.push(`${where} needs 'name': the words for the table.`);
    for (const key of ['target', 'limit']) {
      const number = group[key];
      if (typeof number !== 'number' || !Number.isFinite(number) || number <= 0) {
        const has = number === undefined ? 'It has none' : `It has ${JSON.stringify(number)}`;
        wrong.push(`${where} needs '${key}': a number of kB above 0. ${has}.`);
      }
    }
    if (group['note'] !== undefined && typeof group['note'] !== 'string') {
      wrong.push(`${where} has a 'note' that is not text.`);
    }
    if (group['each'] !== undefined && typeof group['each'] !== 'boolean') {
      wrong.push(`${where} has an 'each' that is not true or false.`);
    }
    for (const key of ['files', 'sources', 'chunks']) {
      const list = group[key];
      if (!Array.isArray(list) || !list.every(isText)) {
        wrong.push(`${where} needs '${key}': a list of names, which may be empty.`);
      } else if (list.some((name) => name.includes('\\'))) {
        wrong.push(`${where} has a backslash in '${key}'. Write paths with /.`);
      }
    }
  }
  return wrong.map((line) => `${BUDGETS_FILE}: ${line}`);
}

/**
 * Says how exactly a rule in `sources` names a source file: 0 when it does not name it, and a
 * higher number for a more exact rule. A folder counts its names, so `src/ui/lanes/` beats
 * `src/ui/`. A file path beats every folder, and a path without `*` beats one with `*`.
 * @param {string} rule
 * @param {string} source
 */
function exactness(rule, source) {
  const wanted = rule.split('/');
  const given = source.split('/');
  if (rule.endsWith('/')) {
    wanted.pop();
    const inside = given.length > wanted.length && wanted.every((name, at) => name === given[at]);
    return inside ? wanted.length * 100 : 0;
  }
  const same =
    wanted.length === given.length &&
    wanted.every((name, at) => name === '*' || name === given[at]);
  return same ? wanted.length * 100 + 50 - wanted.filter((name) => name === '*').length : 0;
}

/**
 * Puts every file of the build into one group and adds up the sizes.
 *
 * A built file belongs to the group whose `sources` or `chunks` name it. A file that no rule
 * names belongs to the group of the files that load it, so a library goes where its user goes.
 * @param {object} input
 * @param {Record<string, number>} input.sizes Size in bytes of every file in `dist`, by path.
 * @param {Record<string, Chunk>} input.manifest
 * @param {Budgets} input.budgets
 * @returns {Report}
 */
export function measure({ sizes, manifest, budgets }) {
  const mistakes = validateBudgets(budgets);
  if (mistakes.length > 0) return { rows: [], notLoaded: [], problems: mistakes };

  /** @type {string[]} */
  const problems = [];
  /** Group ids for each file. More than one is a problem, reported below. @type {Map<string, Set<string>>} */
  const groupsOf = new Map();
  const give = (/** @type {string} */ file, /** @type {string} */ id) => {
    groupsOf.set(file, (groupsOf.get(file) ?? new Set()).add(id));
  };

  /** Built files with a rule of their own. They do not take the group of what loads them. */
  const named = new Set();
  /** What each built file loads, as file paths. @type {Map<string, string[]>} */
  const loads = new Map();
  for (const chunk of Object.values(manifest)) {
    const keys = [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])];
    const files = keys.flatMap((key) => manifest[key]?.file ?? []);
    const before = loads.get(chunk.file) ?? [];
    loads.set(chunk.file, [...before, ...files, ...(chunk.css ?? []), ...(chunk.assets ?? [])]);
    // The most exact rule wins. Two groups with rules that are equally exact both get the file,
    // and that is reported below.
    const scores = budgets.groups.map((group) => {
      const byName = chunk.name !== undefined && group.chunks.includes(chunk.name);
      const src = chunk.src;
      const bySource = src === undefined ? [] : group.sources.map((rule) => exactness(rule, src));
      return Math.max(byName ? Infinity : 0, ...bySource);
    });
    const best = Math.max(...scores);
    if (best === 0) continue;
    named.add(chunk.file);
    for (const [place, group] of budgets.groups.entries()) {
      if (scores[place] === best) give(chunk.file, group.id);
    }
  }
  for (const group of budgets.groups) {
    for (const file of group.files) {
      named.add(file);
      give(file, group.id);
    }
  }

  // Hand each group down to the files that its named files load.
  for (const start of named) {
    for (const id of groupsOf.get(start) ?? []) {
      const seen = new Set([start]);
      const queue = [start];
      for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
        for (const next of loads.get(file) ?? []) {
          if (seen.has(next) || named.has(next)) continue;
          seen.add(next);
          give(next, id);
          queue.push(next);
        }
      }
    }
  }

  /** @type {Map<string, Sized[]>} */
  const filesOf = new Map(budgets.groups.map((group) => [group.id, []]));
  /** @type {Sized[]} */
  const notLoaded = [];
  for (const file of Object.keys(sizes).sort()) {
    const bytes = sizes[file] ?? 0;
    const ids = [...(groupsOf.get(file) ?? [])];
    const skip = file === budgets.manifest;
    if (skip && ids.length === 0) {
      notLoaded.push({ file, bytes });
    } else if (ids.length === 1) {
      filesOf.get(ids[0] ?? '')?.push({ file, bytes });
    } else if (ids.length === 0) {
      problems.push(`${file} fits no group. Add a rule for it to ${BUDGETS_FILE}.`);
    } else {
      problems.push(
        `${file} is in more than one group: ${ids.join(', ')}. Give it one rule in ${BUDGETS_FILE}.`,
      );
    }
  }
  for (const file of groupsOf.keys()) {
    if (!(file in sizes) && !budgets.groups.some((group) => group.files.includes(file))) {
      problems.push(`The manifest names ${file}, but dist does not have it. Run \`pnpm build\`.`);
    }
  }

  const rows = budgets.groups.map((group) => {
    const files = filesOf.get(group.id) ?? [];
    const bytes = group.each
      ? Math.max(0, ...files.map((file) => file.bytes))
      : files.reduce((sum, file) => sum + file.bytes, 0);
    // Written so that a limit that is not a number can never pass.
    return { group, files, bytes, over: !(bytes <= toBytes(group.limit)) };
  });
  return { rows, notLoaded, problems };
}

/** @param {Report} report */
export function passes(report) {
  return report.problems.length === 0 && report.rows.every((row) => !row.over);
}

/** @param {number} kilobytes */
const toBytes = (kilobytes) => Math.round(kilobytes * 1000);

/**
 * A difference, which can be too small to show in kB.
 * @param {number} bytes
 */
const amount = (bytes) => (bytes < 1000 ? `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}` : kB(bytes));

/** @param {number} bytes */
const kB = (bytes) => `${(bytes / 1000).toFixed(2)} kB`;

/**
 * @param {Report} report
 * @returns {string}
 */
export function format(report) {
  const head = ['Group', 'Measured', 'Limit', 'Target', ''];
  const body = report.rows.map(({ group, files, bytes, over }) => {
    const state = over
      ? `OVER by ${amount(bytes - toBytes(group.limit))}`
      : files.length === 0
        ? 'ok, not in the build yet'
        : bytes > toBytes(group.target)
          ? 'ok, but above the target'
          : 'ok';
    const measured = files.length === 0 ? '-' : kB(bytes);
    return [group.name, measured, kB(toBytes(group.limit)), kB(toBytes(group.target)), state];
  });
  const widths = head.map((_, column) =>
    Math.max(...[head, ...body].map((row) => (row[column] ?? '').length)),
  );
  const line = (/** @type {string[]} */ row) =>
    row
      .map((cell, column) =>
        column === 0 || column === 4
          ? cell.padEnd(widths[column] ?? 0)
          : cell.padStart(widths[column] ?? 0),
      )
      .join('  ')
      .trimEnd();

  const out = ['Sizes are gzip, in kB of 1000 bytes.', '', line(head), ...body.map(line), ''];
  for (const { group, files } of report.rows) {
    if (files.length === 0) continue;
    out.push(`${group.name}:`);
    for (const { file, bytes } of files) out.push(`  ${kB(bytes).padStart(10)}  ${file}`);
  }
  if (report.notLoaded.length > 0) {
    out.push('Not counted, because the page never asks for it:');
    for (const { file, bytes } of report.notLoaded)
      out.push(`  ${kB(bytes).padStart(10)}  ${file}`);
  }
  for (const { group, files, bytes, over } of report.rows) {
    const spare = toBytes(group.limit) - bytes;
    if (over) {
      out.push('', `${group.name} is over its limit by ${amount(-spare)}.`);
    } else if (files.length > 0 && group.limit > group.target && spare > bytes * 0.02) {
      out.push(
        '',
        `${group.name} is ${kB(spare)} under its limit. Lower the limit in ${BUDGETS_FILE}.`,
      );
    }
  }
  for (const problem of report.problems) out.push('', problem);
  return out.join('\n');
}
