import type {FreeArchetypeRule} from './rules/core/campaignArchetypePolicy';
import type {CharacterSheet} from '../types/pf2e';
import {OPEN_FREE_ARCHETYPE_SLOT,freeArchetypeSlotUnfillable,advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat,type AdvancementFeatSettlement} from './advancementFeatChoices';
export function acquireSavedPlanFreeArchetype(staged:CharacterSheet,freeArchetype:FreeArchetypeRule=true):AdvancementFeatSettlement{
 const slots=advancementFeatSlots(staged.className,staged.level,freeArchetype);
 const index=slots?.findIndex(s=>s.kind==='free-archetype')??-1;
 if(index<0||staged.feats.some(f=>f.isFreeArchetype&&f.level===staged.level))
  return {ok:false,reason:'Missing or already occupied Free Archetype entitlement'};
 // Prefer feats without a further choice; a restricted campaign may offer only
 // dedications that need one (a druid order, for example).
 const candidates=advancementFeatCandidates(staged,index,undefined,freeArchetype).filter(c=>c.feat.sourceId&&!staged.feats.some(f=>f.publishedFeatSourceId===c.feat.sourceId));
 for(const status of ['eligible','choice-required'] as const)for(const candidate of candidates.filter(c=>c.status===status)){
  for(const extra of status==='eligible'?[undefined]:candidate.parameterChoices?.options??[]){
   const result=acquireAdvancementFeat(staged,{slotIndex:index,sourceId:candidate.feat.sourceId!,...(extra===undefined?{}:{extra})},freeArchetype);
   if(result.ok)return {ok:true,character:result.character,acquired:[result.record],highlights:[result.highlight]};
  }
 }
 if(freeArchetypeSlotUnfillable(staged,freeArchetype))return {ok:true,character:staged,acquired:[],highlights:[OPEN_FREE_ARCHETYPE_SLOT]};
 return {ok:false,reason:'No validated Free Archetype acquisition for this saved plan'};
}
