import {isRepeatableCreatedCasterGrant} from './archetypeClassFeatSources';
import { auditClassFeatSlots, type ClassFeatSelection } from './classFeatSlots';
import { freeArchetypeRestriction, type FreeArchetypeRule } from './rules/core/campaignArchetypePolicy';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { additionalArchetypeFeat, canonicalFeatName, checkFeatEligibility, featKind, type CharacterFilterContext } from './rulesFilter';

export interface ArchetypeDraft extends ClassFeatSelection {
  freeArchetypeFeats?: readonly string[];
  /** The campaign's Free Archetype entitlement; absent means unrestricted. */
  freeArchetypeRule?: FreeArchetypeRule;
}
export interface ArchetypePick {
  name: string;
  index: number;
  route: 'class' | 'free';
  level: number;
  label: string;
  verified?: boolean;
}
export interface ArchetypeIssue { name: string; route: 'class' | 'free'; index: number; reasons: string[] }

/** Native acquisition only. Do not infer grants or restore imported providers from a name.
 * Check picks in slot-level order; at equal levels normal class picks precede
 * free picks unless the latter is the dedication enabling the former. */
export function auditArchetypeSlots(draft: ArchetypeDraft, contextAt: (level: number, accepted: readonly ArchetypePick[]) => CharacterFilterContext) {
  const freeArchetype = draft.freeArchetypeRule ?? true;
  const allocation = auditClassFeatSlots(draft);
  const picks: ArchetypePick[] = [], blocked: ArchetypeIssue[] = [], review: ArchetypeIssue[] = [];
  const accepted: ArchetypePick[] = [];
  const reject = (name: string, route: ArchetypePick['route'], index: number, reason: string) =>
    blocked.push({ name, route, index, reasons: [reason] });
  for (const [index, name] of draft.selectedFeats.entries()) {
    const raw=lookupCompendiumFeat(name);
    const feat=raw&&additionalArchetypeFeat(raw,draft.className);
    if (!feat || featKind(feat) !== 'archetype') continue;
    // Skill-trait archetype feats chosen in the feat list fill skill feat slots (general/skill audit).
    if (feat.c === 'skill' || feat.t.includes('skill')) continue;
    const slot = allocation.assigned.get(index);
    if (!slot) { reject(name, 'class', index, 'No eligible class feat slot.'); continue; }
    picks.push({name,index,route:'class',level:slot.level,label:slot.label});
  }
  for (const [index,name] of (draft.freeArchetypeFeats ?? []).entries()) {
    const level = (index+1)*2, raw=lookupCompendiumFeat(name),feat=raw&&additionalArchetypeFeat(raw);
    if (level > Math.min(20,draft.level)) { reject(name,'free',index,'No free archetype slot at this level.'); continue; }
    if (!feat || featKind(feat) !== 'archetype') { reject(name,'free',index,'Choose a known archetype feat.'); continue; }
    const restriction = freeArchetypeRestriction(feat.n, freeArchetype);
    if (restriction) { reject(name,'free',index,restriction); continue; }
    picks.push({name,index,route:'free',level,label:'Free Archetype '+level});
  }
  const isDedication = (p: ArchetypePick) => / dedication$/i.test(lookupCompendiumFeat(p.name)?.n ?? '');
  picks.sort((a,b)=>a.level-b.level || Number(isDedication(b))-Number(isDedication(a)) ||
    Number(a.route==='free')-Number(b.route==='free') || a.index-b.index);
  for (const pick of picks) {
    const feat=additionalArchetypeFeat(lookupCompendiumFeat(pick.name)!);
    const context = contextAt(pick.level, accepted);
    const owned = new Set([...context.owned, ...accepted.map(p=>canonicalFeatName(p.name))]);
    const result = checkFeatEligibility(feat,{...context,owned},{slotLevel:pick.level,...(pick.route==='free'?{freeArchetype}:{})});
    // The two caster grants have slot-keyed child selections; other repeated names remain unsupported here.
    if (!isRepeatableCreatedCasterGrant(feat)&&accepted.some(p=>canonicalFeatName(p.name)===canonicalFeatName(pick.name))) {
      reject(pick.name,pick.route,pick.index,'Duplicate archetype selection.'); continue;
    }
    if (result.status === 'blocked') { blocked.push({...pick,reasons:result.reasons}); continue; }
    if (result.status === 'check' || feat.ra) {
      review.push({...pick,reasons:[...result.reasons,...(feat.ra?['Verify access: '+feat.ra]:[])]});
    }
    accepted.push({...pick,verified:result.status==='ok'&&!feat.ra});
  }
  return {accepted,blocked,review};
}
