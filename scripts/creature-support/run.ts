/** The bundled half of generate.mjs, which also runs as its workers: `run.mjs <bundle list> <ids file>`. */
import {readFileSync} from 'node:fs';
import {liveCode} from '../option-support/live-code';
import {inspect, list, type Creature, type Part} from './probe';

export type {Creature, Part};
export {list};
export const inspectAll = (bundles: readonly string[], ids: readonly string[], turns: boolean) => {
  const live = liveCode(bundles);
  return ids.map((id) => [id, inspect(id, (name) => live.has(undefined, name), turns)] as const);
};
if (process.env.CREATURE_WORK) {
  const {bundles, ids, turns} = JSON.parse(readFileSync(process.env.CREATURE_WORK, 'utf8')) as {bundles: string; ids: string[]; turns: boolean};
  process.send!(inspectAll(JSON.parse(readFileSync(bundles, 'utf8')) as string[], ids, turns), () => process.exit(0));
}
