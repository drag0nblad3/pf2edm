// A background is DNI when a feat it always grants is DNI (user, 2026-12-26). One that
// lets the player choose among feats stays while another choice is left.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const SOURCE = fileURLToPath(new URL('../data/pf2e-source/', import.meta.url));
const read = (pack) => fs.readdirSync(SOURCE).filter((f) => new RegExp(`^${pack}-\\d+\\.jsonl$`).test(f)).sort()
  .flatMap((f) => fs.readFileSync(SOURCE + f, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)));

/** Every published background with the exact source ids of the feats it always grants. */
export function publishedBackgroundGrants() {
  const feats = read('feats'), byName = new Map(feats.map((f) => [f.name, f.id])), ids = new Set(feats.map((f) => f.id));
  return read('backgrounds').map((b) => ({
    id: b.id, name: b.name,
    grants: Object.values(b.system.items ?? {}).flatMap(({uuid = '', name}) => {
      const key = uuid.split('.').at(-1), id = ids.has('feats:' + key) ? 'feats:' + key : byName.get(key) ?? byName.get(name);
      return id ? [{id, name}] : [];
    }),
  }));
}
/** DNI records still missing for backgrounds that grant one of the DNI feats in `entries`. */
export function missingDniBackgrounds(entries) {
  const dni = new Set(entries.filter((e) => e.status === 'DNI').map((e) => e.id));
  return publishedBackgroundGrants().filter((b) => !dni.has(b.id)).flatMap((b) => {
    const feat = b.grants.find((g) => dni.has(g.id));
    return feat ? [{id: b.id, name: b.name, status: 'DNI', reason: 'grants-dni-feat', note: `Grants ${feat.name} (${feat.id}), which is DNI.`}] : [];
  });
}
