import type {CompiledEntry} from '../core/contracts';
import {validateCompiledEntry} from '../core/compiledEntryValidation';
import type {OwnedResourceDefinition} from '../integration/ownedSpecialResources';

/** Maps one application's compiled resources onto the owned resource ledger,
 * which stays the only owner of spending and recovery. Recovery the ledger
 * cannot perform is reported, never approximated. */
export function entryResourceDefinitions(entry: CompiledEntry, ownerId: string, applicationId: string):
  {definitions: OwnedResourceDefinition[]; unsupported: string[]} {
  const issues = validateCompiledEntry(entry);
  if (issues.length) throw new Error(issues.map(i => i.message).join('; '));
  const definitions: OwnedResourceDefinition[] = [], unsupported: string[] = [];
  for (const resource of entry.resources) {
    const {kind} = resource.recovery;
    if (kind !== 'daily-preparations' && kind !== 'never') { unsupported.push(resource.id); continue; }
    definitions.push({ownerId, sourceId: entry.sourceId, slug: resource.id, maximum: resource.max,
      // An owner-scoped pool is shared by every copy of the same source.
      instanceId: resource.scope === 'source' ? applicationId : entry.sourceId,
      recovery: kind === 'never' ? 'none' : kind});
  }
  return {definitions, unsupported};
}
