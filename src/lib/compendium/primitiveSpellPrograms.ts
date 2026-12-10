import reviewed from '../../data/compendium/primitive-spell-actions.json';
import automatic from '../../data/compendium/primitive-spell-auto-actions.json';
// Two generated data shards, one production lookup and one native binder.
// Explicit reviewed overrides retain precedence; the generator also ensures
// automatic output does not duplicate a manually reviewed identity.
const seen=new Set(reviewed.records.map(r=>r.sourceId));
export const primitiveSpellPrograms={records:[...reviewed.records,...automatic.records.filter(r=>!seen.has(r.sourceId))]};
