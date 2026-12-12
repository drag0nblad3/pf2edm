import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import {archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {oracleCurseMystery,oracleCurseSaveModifiers} from '../src/lib/oracleClass';
import {buildCastOptions} from '../src/lib/spellcasting';

export function runCastingDedicationCases(base:CharacterSheet){
 const actor={...base,source:'builder' as const,attributes:{...base.attributes,int:2,wis:2,cha:2,str:2,dex:2},
  spellcasters:[],companions:[],skills:{...base.skills,arcana:{profRank:2 as const,modifier:6}}};
 const slots=advancementFeatSlots(actor.className,actor.level,true)!;
 for(const name of ['Wizard','Magus','Bard','Druid','Sorcerer','Cleric','Oracle','Witch']){
  const feat=lookupCompendiumFeat(name+' Dedication')!;
  for(const kind of ['class','free-archetype'] as const){
   const index=slots.findIndex(s=>s.kind===kind);
   const candidate=advancementFeatCandidates(actor,index,[feat],true)[0];
   assert.equal(candidate?.status,'choice-required',name);
   const options=candidate.parameterChoices?.options??[];
   const option=name==='Cleric'?options.find(o=>o.startsWith('Deity: Iomedae · Sanctification: Holy')):
    name==='Oracle'?options.find(o=>o.startsWith('Mystery: Lore')):
    name==='Sorcerer'?options.find(o=>o.startsWith('Bloodline: Draconic (Primal)')):options[0];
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
   if(name==='Cleric'){assert.equal(pc.sanctification,'Holy');assert.ok(pc.specials.includes('Deity: Iomedae'));assert.ok(pc.skills.religion.profRank>=2);}
   if(name==='Oracle'){
    const holder={className:pc.className,level:pc.level,feats:pc.feats,conditions:[{name:'Cursebound' as const,value:1}]};
    assert.equal(oracleCurseMystery(holder),'Lore');
    assert.ok(oracleCurseSaveModifiers(holder,'will').some(m=>m.value===-1));
   }
   if(name==='Witch'){
    assert.equal(pc.companions?.filter(p=>p.kind==='familiar').length,1);
    assert.equal(advancementFeatCandidates({...actor,companions:pc.companions},index,[feat],true).length,0);
   }
   if(name==='Sorcerer')assert.equal(sc.tradition,'primal');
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
   const prepared=name==='Witch'?1:2;
   if(sc.castingType==='prepared')assert.equal(filled.preparedCantrips?.length,prepared);
   assert.equal(buildCastOptions({...pc,spellcasters:[filled]}).filter(o=>o.kind==='cantrip').length,prepared);
   const followUps:Record<string,string>={Magus:'Hybrid Study Spell',Wizard:'Arcane School Spell',Druid:'Order Spell',Oracle:'First Revelation',Sorcerer:'Basic Bloodline Spell'};
   const follow=followUps[name]&&lookupCompendiumFeat(followUps[name]);
   if(follow){
    const advanced={...pc,level:4,focusPointsMax:0,focusPointsCurrent:0,focusSpells:[],
     spellcasters:[{...filled,attackBonus:filled.attackBonus+2,spellDC:filled.spellDC+2}]};
    const nextIndex=advancementFeatSlots(pc.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
    const extra=name==='Magus'?'Inexorable Iron':undefined;
    if(extra){
     assert.ok(advancementFeatCandidates(advanced,nextIndex,[follow],true)[0]?.parameterChoices?.options.includes(extra));
     assert.equal(acquireAdvancementFeat(advanced,{slotIndex:nextIndex,sourceId:follow.sourceId!,extra:'invalid study'},true).ok,false);
    }
    const next=acquireAdvancementFeat(advanced,{slotIndex:nextIndex,sourceId:follow.sourceId!,...(extra?{extra}:{})},true);
    assert.ok(next.ok,JSON.stringify(next));
    assert.equal(next.character.focusPointsMax,1);
    assert.equal(next.character.focusSpells.length,1);
    if(extra)assert.equal(next.character.focusSpells[0].name,'Thunderous Strike');
    assert.equal(next.character.spellcasters[0],advanced.spellcasters[0]);
    const cast=buildCastOptions(next.character).find(o=>o.kind==='focus');
    assert.equal(cast?.casterIndex,0);
   }
  }
 }
}
