import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import {archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {buildCastOptions} from '../src/lib/spellcasting';

export function runCastingDedicationCases(base:CharacterSheet){
 const actor={...base,source:'builder' as const,attributes:{...base.attributes,int:2,wis:2,cha:2,str:2,dex:2},
  spellcasters:[],skills:{...base.skills,arcana:{profRank:2 as const,modifier:6}}};
 const slots=advancementFeatSlots(actor.className,actor.level,true)!;
 for(const name of ['Wizard','Magus','Bard','Druid','Sorcerer']){
  const feat=lookupCompendiumFeat(name+' Dedication')!;
  for(const kind of ['class','free-archetype'] as const){
   const index=slots.findIndex(s=>s.kind===kind);
   const candidate=advancementFeatCandidates(actor,index,[feat],true)[0];
   assert.equal(candidate?.status,'choice-required',name);
   const option=candidate.parameterChoices?.options[0];
   assert.ok(option,name);
   assert.equal(acquireAdvancementFeat(actor,{slotIndex:index,sourceId:feat.sourceId!,extra:'invalid option'},true).ok,false);
   const result=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:feat.sourceId!,extra:option},true);
   assert.ok(result.ok,JSON.stringify(result));
   const pc=result.character;
   const sc=pc.spellcasters[0];
   assert.equal(sc.archetypeDedicationSourceId,feat.sourceId);
   assert.equal(sc.spells.length,0,'no guessed spell');
   assert.equal(sc.proficiencyRank,2);
   assert.deepEqual(sc.slotsMax,{});
   assert.equal(result.record.extra,option);
   assert.equal(advancementFeatCandidates(pc,index,[feat],true).length,0);
   if(name==='Druid')assert.ok(pc.languages.includes('Wildsong'));
   if(name==='Wizard'||name==='Magus')assert.ok(option.includes('Skills:'),'explicit duplicate-training replacement');
   const capacity=name==='Wizard'||name==='Magus'?4:2;
   assert.deepEqual(archetypeSpellChoices(sc,pc.feats,pc.level,{}),[{rank:0,remaining:capacity}]);
   assert.notEqual(sc.tradition,'innate');
   if(sc.tradition==='innate')throw Error('unexpected tradition');
   const pool=dedicationCantripChoices(sc.tradition);
   let filled=sc;
   for(const n of pool){
    filled=acquireArchetypeSpell(filled,pc.feats,pc.level,{},0,n);
    if(filled.spells.length===capacity)break;
   }
   assert.equal(filled.spells.length,capacity,name);
   assert.deepEqual(archetypeSpellChoices(filled,pc.feats,pc.level,{}),[]);
   assert.equal(acquireArchetypeSpell(filled,pc.feats,pc.level,{},0,pool[0]),filled);
   assert.equal(archetypeSpellChoices(sc,actor.feats,pc.level,{}).length,0);
   if(sc.castingType==='prepared')assert.equal(filled.preparedCantrips?.length,2);
   assert.equal(buildCastOptions({...pc,spellcasters:[filled]}).filter(o=>o.kind==='cantrip').length,2);
  }
 }
}
