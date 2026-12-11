import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,suggestAdvancementFeatChoices,settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';

export function runArchetypeAdvancementActions(fighter:CharacterSheet,wizard:CharacterSheet){
 const classIndex=advancementFeatSlots('Fighter',2,true)!.findIndex(s=>s.kind==='class');
 const freeIndex=advancementFeatSlots('Fighter',2,true)!.findIndex(s=>s.kind==='free-archetype');
 assert.ok(classIndex>=0&&freeIndex>=0);
 const choices=[['Bastion Dedication','reaction:reactive-shield'],['Duelist Dedication','activity:quick-draw'],['Dual-Weapon Warrior Dedication','activity:double-slice']] as const;
 const candidate=(pc:CharacterSheet,index:number,name:string)=>advancementFeatCandidates(pc,index,undefined,true).find(c=>c.feat.n===name);
 for(const [name,actionId] of choices){
  for(const index of [classIndex,freeIndex]){
   assert.equal(candidate(fighter,index,name)?.status,'eligible',name);
   const suggested=suggestAdvancementFeatChoices(fighter,true);
   assert.ok(suggested.ok,JSON.stringify(suggested));
   // Replace the selected slot and use the previously validated other
   // choices. If selecting a dedication in the class slot, the free slot
   // cannot also hold another dedication; use the ordinary variant instead.
   const free=index===freeIndex;
   const base=free?suggested:suggestAdvancementFeatChoices(fighter,false);
   assert.ok(base.ok,JSON.stringify(base));
   const sourceId=lookupCompendiumFeat(name)!.sourceId!;
   const picks=base.picks.map(p=>p.slotIndex===index?{slotIndex:index,sourceId}:p);
   const result=settleAdvancementFeatChoices(fighter,picks,free);
   assert.ok(result.ok,JSON.stringify(result));
   const acquired=result.acquired.find(f=>f.publishedFeatSourceId===sourceId);
   assert.ok(acquired&&acquired.category==='Archetype'&&acquired.isFreeArchetype=== (free?true:undefined),name);
   const grants=collectActionGrants({...result.character,side:'pc'});
   assert.equal(grants.filter(g=>g.actionId===actionId).length,1,name);
   assert.ok(!candidate(result.character,classIndex,name),'duplicate acquisition');
  }
 }
 const wizardClassIndex=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='class');
 assert.equal(candidate(wizard,wizardClassIndex,'Bastion Dedication'),undefined);
 assert.notEqual(candidate(wizard,wizardClassIndex,'Duelist Dedication')?.status,'eligible');
 const noLight={...fighter,sheetDetails:{...fighter.sheetDetails,proficiencies:{...fighter.sheetDetails?.proficiencies,armor:{light:0 as const}}}};
 assert.equal(candidate(noLight,classIndex,'Duelist Dedication'),undefined);
 const forged={...lookupCompendiumFeat('Dual-Weapon Warrior Dedication')!,sourceId:'feats:forged'};
 assert.equal(advancementFeatCandidates(fighter,classIndex,[forged],true).length,0);
}
