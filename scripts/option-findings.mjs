// What query-ancestries.mjs, query-archetypes.mjs, query-classes.mjs and query-player-options.mjs share: how far an option is done. The answer comes from the app's own
// option marks, the DNI list and a small file of findings, so nothing generated is committed.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

export const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
export const json = (path) => JSON.parse(fs.readFileSync(file(path), 'utf8'));
export const key = (name) => name.toLowerCase().replaceAll('’', "'").trim();
const FOUND = ['done', 'partial', 'missing'];
export const STATUSES = ['done', 'partial', 'unchecked', 'missing', 'dni'];
/** What generate.mjs, the one owner of the marks, says: `support` by kind and mark, and each class's subclasses. A caller that
 * runs several queries in a row can save its `--all` output and name that file in OPTION_SUPPORT_FILE. */
export const generated = JSON.parse(process.env.OPTION_SUPPORT_FILE ? fs.readFileSync(process.env.OPTION_SUPPORT_FILE, 'utf8')
  : execFileSync('node', [file('scripts/option-support/generate.mjs'), '--all'], {encoding: 'utf8', maxBuffer: 2 ** 26}));

export function readFlags(allowed) {
  const flags = {};
  for (let args = process.argv.slice(2); args.length; args = args.slice(2)) {
    const name = args[0].replace(/^--/, '');
    if (!allowed.includes(name)) throw new Error(`Unknown argument ${args[0]}`);
    if (!args[1] || args[1].startsWith('--')) throw new Error(`Missing value for --${name}`);
    flags[name] = args[1];
  }
  const maxLevel = Number(flags['max-level'] ?? 20), limit = Number(flags.limit ?? 1000);
  if (!(maxLevel > 0) || !(limit > 0)) throw new Error('--max-level and --limit must be positive numbers');
  return {flags, maxLevel, limit};
}

/** `path` holds one finding per line. A finding outranks the mark, and remembers the mark it was made against. */
export function findings(path) {
  const found = json(path), marks = new Map();
  for (const [kind, lists] of Object.entries(generated.support)) for (const [mark, names] of Object.entries(lists)) for (const name of names) marks.set(`${kind}|${key(name)}`, mark);
  const packs = {'feats:': 'feat', 'backgrounds:': 'background', 'equipment:': 'item', 'heritages:': 'heritage'};
  const dni = new Set(json('src/data/compendium/content-dni.json').entries.map((e) => `${packs[e.id.slice(0, e.id.indexOf(':') + 1)]}|${key(e.name)}`));
  const reviews = new Map(json('scripts/player-automation-evidence.json').filter((r) => r.kind === 'feat').map((r) => [key(r.name), r]));
  const markOf = (kind, name) => marks.get(`${kind}|${key(name)}`) ?? 'none';
  return {
    status(id, kind, name) {
      const mark = markOf(kind, name), row = found[id], review = kind === 'feat' ? reviews.get(key(name)) : undefined;
      if (dni.has(`${kind}|${key(name)}`)) return {status: 'dni'};
      if (row) return {status: row.status, note: row.note, ...(row.mark === mark ? {} : {recheck: true})};
      if (mark === 'complete') return {status: 'done'};
      // A feature that only raises a rank plays through the shared class tables, which never name it.
      if (mark === 'none' && kind === 'feature') return {status: 'unchecked', note: 'nothing in the code names it; it may play through a shared table'};
      if (mark === 'none') return {status: 'missing', note: review?.note};
      return review?.status === 'partial' ? {status: 'partial', note: review.note} : {status: 'unchecked'};
    },
    /** `--set` and `--clear`: write one finding and say what is on record now. */
    record(id, kind, name, flags) {
      if (flags.clear) delete found[id];
      else {
        if (!FOUND.includes(flags.status)) throw new Error(`--status must be ${FOUND.join(', ')}`);
        if (flags.status === 'partial' && !flags.note) throw new Error('--status partial needs a --note saying what is missing');
        found[id] = {status: flags.status, mark: markOf(kind, name), ...(flags.note ? {note: flags.note} : {})};
      }
      const rows = Object.entries(found).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, row]) => `  ${JSON.stringify(k)}: ${JSON.stringify(row)}`);
      fs.writeFileSync(file(path), rows.length ? `{\n${rows.join(',\n')}\n}\n` : '{}\n');
      return found[id] ?? {cleared: true};
    },
  };
}
/** "3 done, 2 missing, 1 to recheck" */
export function tally(rows) {
  const count = (status) => rows.filter((r) => r.status === status).length, recheck = rows.filter((r) => r.recheck).length;
  return [...STATUSES.filter(count).map((s) => `${count(s)} ${s}`), ...(recheck ? [`${recheck} to recheck`] : [])].join(', ');
}
export const byLevel = (field) => (a, b) => a.level - b.level || (a[field] < b[field] ? -1 : 1);

/** The command line of a query over named sections, such as the classes. `sections` is [name, [[group, options]]]; an
 * option is {option, kind, markName, level, note?}, and the lower-case `option` is what --set takes and what a finding is filed under. */
export function runQuery({path, sections, hint}) {
  const {flags, maxLevel, limit} = readFlags(['name', 'max-level', 'limit', 'only', 'set', 'status', 'note', 'clear']);
  const only = flags.only?.split(',');
  if (only?.some((s) => !STATUSES.includes(s))) throw new Error(`--only takes ${STATUSES.join(', ')}`);
  const tracker = findings(path), wantedOption = flags.set ?? flags.clear;
  if (wantedOption) {
    const o = sections.flatMap(([, groups]) => groups.flatMap(([, options]) => options)).find((x) => key(x.option) === key(wantedOption));
    if (!o) throw new Error(`Nothing here is called "${wantedOption}". ${hint}`);
    console.log(JSON.stringify({option: o.option, ...tracker.record(key(o.option), o.kind, o.markName, flags)}));
    return;
  }
  const wanted = sections.filter(([name]) => !flags.name || key(name) === key(flags.name));
  if (!wanted.length) throw new Error(`No "${flags.name}" here. Choose from: ${sections.map(([name]) => name).join(', ')}`);
  const lines = [];
  for (const [name, groups] of wanted) {
    const filled = groups.map(([group, options]) => [group, options.filter((o) => o.level <= maxLevel)
      .map((o) => {
        const found = tracker.status(key(o.option), o.kind, o.markName);
        return {option: o.option, level: o.level, ...found, ...(o.note && !found.note && found.status === 'missing' ? {note: o.note} : {})};
      }).sort(byLevel('option'))]).filter(([, rows]) => rows.length);
    if (flags.name || only) for (const [, rows] of filled) lines.push(...rows.filter((r) => !only || only.includes(r.status)).map((r) => JSON.stringify(r)));
    else console.log(`${name}: ${filled.map(([group, rows]) => `${group} ${tally(rows)}`.trim()).join('; ')}`);
  }
  for (const line of lines.slice(0, limit)) console.log(line);
  if (lines.length > limit) console.log(`${lines.length - limit} more (--limit)`);
}
