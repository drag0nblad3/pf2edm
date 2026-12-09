import type { CharacterSheet } from '../types/pf2e';
import { classAdvancementEntitlements, type ClassAdvancementEntitlements } from './characterSourceFacts';
import { fitsRestrictedSkill, isSkillSlotFeat, skillFeatSlots } from './generalFeatSlots';
import { listCompendiumFeats, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { checkFeatEligibility, contextFromCharacter, featKind, canonicalFeatName } from './rulesFilter';

export type AdvancementFeatEntitlement=ClassAdvancementEntitlements['featSlots'][number];
export interface AdvancementFeatCandidate {
  feat:CompendiumFeat;
  status:'eligible'|'choice-required'|'access-required'|'prerequisite-unresolved'|'identity-unresolved';
}

/** This conservative detector only gates known extra-choice shapes; it is not
 * proof that all prose-only feat requirements have been translated. */
export function featNeedsSelection(feat:CompendiumFeat):boolean {
  return /^(assurance|additional lore|skill training|adopted ancestry)$/i.test(feat.n)||
    /\b(?:choose|select|pick) (?:one|a|an|two|three|four|five|up to) (?:skill|spell|cantrip|feat|language|ancestry|weapon group|archetype|heritage|familiar ability|alchemical item|formula|lesson|deity|domain)\b/i.test(feat.d);
}

function fitsSlot(pc:CharacterSheet,slot:AdvancementFeatEntitlement,feat:CompendiumFeat):boolean {
  const kind=featKind(feat);
  if(slot.kind==='class')return kind==='class'&&feat.t.includes(pc.className.trim().toLowerCase())||
    kind==='archetype'&&!feat.t.includes('skill')&&feat.c!=='skill';
  if(slot.kind==='general')return kind==='general'||kind==='skill'&&feat.t.includes('general');
  if(slot.kind==='ancestry')return kind==='ancestry'&&!feat.t.includes('lineage')&&
    !/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d);
  if(!isSkillSlotFeat(feat))return false;
  if(!slot.restriction)return true;
  const restricted=skillFeatSlots({
    level:pc.level,className:pc.className,subclassName:pc.subclass,ancestryName:pc.ancestry,
    heritageName:pc.heritage,selectedFeats:[],
  }).find(s=>s.level===pc.level&&s.allowedSkills);
  return !!restricted&&fitsRestrictedSkill(feat,restricted,feat.n);
}

/** Candidate projection takes the staged target-level sheet, after mandatory
 * grants, boosts and skill increases. It never spends a slot or grants a feat. */
export function advancementFeatCandidates(
  pc:CharacterSheet,slotIndex:number,pool:readonly CompendiumFeat[]=listCompendiumFeats(),
):AdvancementFeatCandidate[] {
  if(pc.level<2)return [];
  const slot=classAdvancementEntitlements(pc.className,pc.level)?.featSlots[slotIndex];
  if(!slot)return [];
  const ctx=contextFromCharacter(pc);
  const ownedNames=new Set(pc.feats.map(f=>canonicalFeatName(f.name)));
  const identities=new Map<string,number>();
  for(const f of pool)if(f.sourceId)identities.set(f.sourceId,(identities.get(f.sourceId)??0)+1);
  return pool.flatMap(feat=>{
    if(!fitsSlot(pc,slot,feat)||feat.l>pc.level||ownedNames.has(canonicalFeatName(feat.n)))return [];
    const result=checkFeatEligibility(feat,ctx,{slotLevel:pc.level});
    if(result.status==='blocked')return [];
    const status:AdvancementFeatCandidate['status']=!feat.sourceId||
      identities.get(feat.sourceId)!==1?'identity-unresolved':
      feat.ra&&feat.ra!=='common'?'access-required':result.status==='check'?'prerequisite-unresolved':
      featNeedsSelection(feat)?'choice-required':'eligible';
    return [{feat,status}];
  }).sort((a,b)=>b.feat.l-a.feat.l||normalizeRulesName(a.feat.n).localeCompare(normalizeRulesName(b.feat.n)));
}

/** Recheck the selected published identity against the current staged actor.
 * Exact name projections must be unambiguous because the existing classifier
 * consumes a name. Parameterized acquisitions are intentionally not admitted. */
export function validateAdvancementFeat(
  pc:CharacterSheet,slotIndex:number,sourceId:string,
  pool:readonly CompendiumFeat[]=listCompendiumFeats(),
):{ok:true;feat:CompendiumFeat;slot:AdvancementFeatEntitlement}|{ok:false;reason:string} {
  const slot=classAdvancementEntitlements(pc.className,pc.level)?.featSlots[slotIndex];
  if(!slot||pc.level<2)return {ok:false,reason:'No such advancement feat slot'};
  const matches=advancementFeatCandidates(pc,slotIndex,pool).filter(c=>c.feat.sourceId===sourceId);
  if(matches.length!==1)return {ok:false,reason:'Feat is not uniquely eligible for this slot'};
  const {feat,status}=matches[0];
  if(status!=='eligible')return {ok:false,reason:status};
  if(pool.filter(f=>normalizeRulesName(f.n)===normalizeRulesName(feat.n)).length!==1)return {ok:false,reason:'Ambiguous feat name projection'};
  return {ok:true,feat,slot};
}
