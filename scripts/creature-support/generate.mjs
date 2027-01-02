/** What the game plays of each creature, for query-creatures.mjs. Everyone asked about is spawned and probed (probe.ts), and
 * the answers are kept under node_modules/.cache until the app's code or data changes. */
import {fork} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {bundleApp} from '../option-support/bundle-app.mjs';
import {file} from '../tracker-core.mjs';

const cache = file('node_modules/.cache/creature-support');
const {bundles, runner} = await bundleApp('scripts/creature-support/run.ts', cache);
const hash = createHash('sha256');
for (const text of [...bundles, runner]) hash.update(text);
const home = path.join(cache, hash.digest('hex').slice(0, 20)), script = path.join(home, 'run.mjs'), answers = path.join(home, 'answers.json');
if (!existsSync(script)) {
  mkdirSync(cache, {recursive: true});
  for (const old of readdirSync(cache)) rmSync(path.join(cache, old), {recursive: true, force: true});
  mkdirSync(home);
  writeFileSync(path.join(home, 'bundles.json'), JSON.stringify(bundles));
  writeFileSync(script, runner);
}
export const creatures = (await import(pathToFileURL(script).href)).list();

/** The parts of each creature by id. With `turns` its turns are played too, and nothing is read from the cache. */
export async function inspect(ids, turns = false) {
  const known = !turns && existsSync(answers) ? JSON.parse(readFileSync(answers, 'utf8')) : {}, wanted = ids.filter((id) => !known[id]);
  const count = Math.min(Math.max(1, Math.min(4, availableParallelism())), Math.ceil(wanted.length / 4));
  const found = await Promise.all(Array.from({length: count}, (_, n) => new Promise((done, fail) => {
    const work = path.join(home, `work-${process.pid}-${n}.json`);
    writeFileSync(work, JSON.stringify({bundles: path.join(home, 'bundles.json'), turns, ids: wanted.filter((_id, i) => i % count === n)}));
    let answer;
    fork(script, {env: {...process.env, CREATURE_WORK: work}}).on('message', (message) => (answer = message)).on('error', fail)
      .on('exit', (code) => {rmSync(work, {force: true}); if (answer) done(answer); else fail(new Error(`A creature probe stopped with code ${code}`));});
  })));
  for (const [id, answer] of found.flat()) known[id] = answer;
  if (!turns && wanted.length) writeFileSync(answers, JSON.stringify(known));
  return new Map(ids.map((id) => [id, known[id]]));
}
