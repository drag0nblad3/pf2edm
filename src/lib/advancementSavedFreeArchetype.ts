import type {CharacterSheet} from '../types/pf2e';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat,type AdvancementFeatSettlement} from './advancementFeatChoices';
export function acquireSavedPlanFreeArchetype(staged:CharacterSheet):AdvancementFeatSettlement{
 const slots=advancementFeatSlots(staged.className,staged.level,true);
 const index=slots?.findIndex(s=>s.kind==='free-archetype')??-1;
 if(index<0||staged.feats.some(f=>f.isFreeArchetype&&f.level===staged.level))
  return {ok:false,reason:'Missing or already occupied Free Archetype entitlement'};
 for(const candidate of advancementFeatCandidates(staged,index,undefined,true)){
  if(candidate.status!=='eligible'||!candidate.feat.sourceId)continue;
  const result=acquireAdvancementFeat(staged,{slotIndex:index,sourceId:candidate.feat.sourceId},true);
  if(result.ok)return {ok:true,character:result.character,acquired:[result.record],highlights:[result.highlight]};
 }
 return {ok:false,reason:'No validated Free Archetype acquisition for this saved plan'};
}
