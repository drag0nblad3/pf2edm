import type { RuntimeSource } from '../core/runtimeOwnership';
import { validateEffectGroups, type EffectGroup, type EffectMember } from '../effects/effectGroups';

/** Complete canonical group snapshot or undefined if this save/runtime does
 * not expose authoritative groups. No independent timers or state. */
export interface EffectSourceBinding {
  readonly groupId: string;
  readonly originId: string;
  readonly documentId: string;
  readonly member: EffectMember;
}
export function projectGroupedEffectSource(groups: readonly EffectGroup[] | undefined, binding: EffectSourceBinding): RuntimeSource {
  const { groupId, originId, documentId, member } = binding;
  if (![groupId,originId,documentId,member.entityId,member.occurrenceId].every(s=>typeof s==='string'&&s.trim().length))
    throw Error('Invalid effect source binding');
  const base: RuntimeSource = { ownerId:member.entityId, instanceId:groupId, documentId, kind:'effect', activation:'unknown' };
  if (!groups || validateEffectGroups(groups)) return base;
  const group=groups.find(g=>g.id===groupId);
  if (!group) return {...base,activation:'inactive'};
  if (group.ownerId!==originId || group.sourceId!==documentId) return base;
  const active=group.members.some(m=>m.kind===member.kind&&m.entityId===member.entityId&&m.occurrenceId===member.occurrenceId);
  return active?{...base,activation:'active',originId:group.ownerId}:{...base,activation:'inactive'};
}
