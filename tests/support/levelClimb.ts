import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../../src/lib/pf2eBuilderData';
import {planAutomaticPf2eLevelUp,projectLevelFeatStage,applyPf2eLevelUpDraft} from '../../src/lib/campaigns/characterAdvancement';
import {advancementFeatSlots,advancementFeatCandidates} from '../../src/lib/advancementFeatChoices';
import {classAdvancementPools} from '../../src/lib/rules/spellcasting/advancementPools';
import type {CharacterSheet} from '../../src/types/pf2e';

/** Level a builder character one level at a time through the level-up draft, taking the named feats
 * (under Free Archetype) and letting the game fill the rest. */
type Wants=Record<number,string[]>;
export const raise=(pc:CharacterSheet,wants:string[]=[]):CharacterSheet=>{
 const plan=planAutomaticPf2eLevelUp(pc,undefined,true);
 assert.ok(plan.ok,pc.name+' '+(plan.ok?'':plan.reason));if(!plan.ok)throw Error();
 const staged=projectLevelFeatStage(pc,{...plan.draft,featChoices:[]},true);
 assert.ok(staged.ok);if(!staged.ok)throw Error();
 const slots=advancementFeatSlots(pc.className,pc.level+1,true)!,picks=new Map(plan.draft.featChoices.map(p=>[p.slotIndex,p]));
 const order=slots.map((_,i)=>i).sort((a,b)=>Number(slots[b].kind==='free-archetype')-Number(slots[a].kind==='free-archetype')),taken=new Set<number>();
 // "Feat|answer" also settles the feat's own choice.
 for(const [name,answer] of wants.map(w=>w.split('|'))){
  const found=order.flatMap(i=>taken.has(i)?[]:advancementFeatCandidates(staged.character,i,undefined,true).filter(c=>c.feat.n===name&&(answer?c.parameterChoices?.options.includes(answer):c.status==='eligible')).map(c=>({slotIndex:i,sourceId:c.feat.sourceId!,...(answer?{extra:answer}:{})})))[0];
  assert.ok(found,name+' is offered');taken.add(found.slotIndex);picks.set(found.slotIndex,found);
 }
 const result=applyPf2eLevelUpDraft(pc,{...plan.draft,featChoices:[...picks.values()].sort((a,b)=>a.slotIndex-b.slotIndex)},true);
 assert.ok(result.ok,pc.name+' '+(result.ok?'':result.reason));
 for(const name of wants.map(w=>w.split('|')[0]))assert.ok(result.character.feats.some(f=>f.name===name),name);
 return result.character;
};
export const climb=(className:string,o:object,wants:Wants,to=4,from=2)=>{
 let pc=buildCharacterSheetFromDraft({...createRecommendedDraft(className,from),...o});const start=pc;
 assert.equal(classAdvancementPools(pc).length,['Cleric','Sorcerer'].includes(className)?1:0,className);
 while(pc.level<to)pc=raise(pc,wants[pc.level+1]);
 return {start,pc};
};
