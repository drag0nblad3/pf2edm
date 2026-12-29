import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {archetypeRankOneGrants} from '../src/lib/rules/spellcasting/archetypeRankOneGrants';
import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import {archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {oracleCurseMystery,oracleCurseSaveModifiers} from '../src/lib/oracleClass';
import {bondedApparition,attuneArchetypeApparition,apparitionAccessSpells} from '../src/lib/rules/spellcasting/archetypeAnimist';
import {explorationTemporaryLores} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {ensurePreparedSlots} from '../src/lib/rules/spellcasting/preparation';
import {toggleArchetypePreparedCantrip} from '../src/lib/rules/spellcasting/archetypeSlots';
import {buildCastOptions} from '../src/lib/spellcasting';

export function runCastingDedicationCases(base:CharacterSheet){
 const actor={...base,source:'builder' as const,attributes:{...base.attributes,int:2,wis:2,cha:2,str:2,dex:2},
  spellcasters:[],companions:[],skills:{...base.skills,arcana:{profRank:2 as const,modifier:6}}};
 const slots=advancementFeatSlots(actor.className,actor.level,true)!;
 // Psychic's dedication grants a standard psi cantrip, not a unique
 // surface cantrip or a Focus Point. Amp permission starts at level 6.
 for(const kind of ['class','free-archetype'] as const){
  const feat=lookupCompendiumFeat('Psychic Dedication')!;
  const index=slots.findIndex(s=>s.kind===kind);
  const options=advancementFeatCandidates(actor,index,[feat],true)[0]?.parameterChoices?.options??[];
  assert.ok(options.length);
  assert.ok(!options.some(o=>/Psi cantrip: (Forbidden Thought|Imaginary Weapon|Thermal Stasis)/.test(o)));
  const option=options.find(o=>o.includes('Ability: cha')&&o.includes('Psi cantrip: Daze'));
  assert.ok(option);
  const result=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:feat.sourceId!,extra:option},true);
  assert.ok(result.ok,JSON.stringify(result));
  const pc=result.character,sc=pc.spellcasters[0];
  assert.equal(sc.ability,'cha');
  assert.equal(sc.spells.length,1);
  assert.equal(sc.spells[0].name,'Daze');
  assert.equal(pc.focusPointsMax,actor.focusPointsMax);
  assert.deepEqual(archetypeSpellChoices(sc,pc.feats,pc.level,{}),[]);
  const casts=buildCastOptions({...pc,focusPointsCurrent:2});
  assert.equal(casts.filter(o=>o.kind==='cantrip').length,1);
  assert.ok(!casts.some(o=>o.psiAmp));
  assert.ok(!advancementFeatCandidates({...actor,attributes:{...actor.attributes,cha:1}},index,[feat],true)[0]?.parameterChoices?.options.some(o=>o.includes('Ability: cha')));
  const follow=lookupCompendiumFeat('Basic Psychic Spellcasting')!;
  const advanced={...pc,level:4,spellcasters:[{...sc,attackBonus:sc.attackBonus+2,spellDC:sc.spellDC+2}]};
  const nextIndex=advancementFeatSlots(pc.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  const next=acquireAdvancementFeat(advanced,{slotIndex:nextIndex,sourceId:follow.sourceId!},true);
  assert.ok(next.ok,JSON.stringify(next));
  assert.equal(next.character.spellcasters[0].slotsMax[1],1);
  assert.deepEqual(next.character.spellcasters[0].spells,sc.spells);
 }
 // Rank-one access is chosen from the recorded conscious mind or deity,
 // without giving a bonus slot, bonus spell, or another deity's grant.
 for(const [rootName,choice,followName,expected,rejected] of [
  ['Psychic Dedication','Conscious mind: The Oscillating Wave','Basic Psychic Spellcasting','Breathe Fire','Fleet Step'],
  ['Cleric Dedication','Deity: Nethys','Basic Cleric Spellcasting','Force Barrage','Fleet Step'],
  ['Cleric Dedication','Deity: Pharasma','Basic Cleric Spellcasting','Mindlink','Fleet Step'],
 ] as const){
  const root=lookupCompendiumFeat(rootName)!,follow=lookupCompendiumFeat(followName)!;
  const index=slots.findIndex(s=>s.kind==='class');
  const option=advancementFeatCandidates(actor,index,[root],true)[0]?.parameterChoices?.options.find(o=>o.startsWith(choice));
  assert.ok(option,rootName);
  const got=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:root.sourceId!,extra:option},true);
  assert.ok(got.ok,JSON.stringify(got));
  const pc=got.character,sc=pc.spellcasters[0];
  assert.deepEqual(archetypeRankOneGrants(pc,sc),[]);
  const advanced={...pc,level:4,spellcasters:[{...sc,attackBonus:sc.attackBonus+2,spellDC:sc.spellDC+2}]};
  const nextIndex=advancementFeatSlots(pc.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  const next=acquireAdvancementFeat(advanced,{slotIndex:nextIndex,sourceId:follow.sourceId!},true);
  assert.ok(next.ok,JSON.stringify(next));
  const owner=next.character,pool=next.character.spellcasters[0];
  assert.equal(pool.slotsMax[1],1);
  assert.deepEqual(archetypeRankOneGrants(owner,pool).map(s=>s.name),[expected]);
  assert.deepEqual(archetypeRankOneGrants({...owner,feats:owner.feats.filter(f=>f.publishedFeatSourceId!==follow.sourceId)},pool),[]);
  let ready=pool;
  if(pool.castingType==='spontaneous'){
   assert.equal(acquireArchetypeSpell(pool,owner.feats,4,{},1,rejected),pool);
   ready=acquireArchetypeSpell(pool,owner.feats,4,{},1,expected);
   assert.equal(ready.spells.filter(s=>s.rank===1).length,1);
   assert.equal(acquireArchetypeSpell(ready,owner.feats,4,{},1,'Force Barrage'),ready);
  }else ready={...ensurePreparedSlots(pool),preparedSlots:{1:[{spellName:expected,expended:false}]}};
  const cast=buildCastOptions({...owner,spellcasters:[ready]}).find(o=>o.spell.name===expected);
  assert.ok(cast?.spell.publishedSpellSourceId);
  assert.equal(cast?.spell.tradition,pool.tradition);
  assert.equal(cast?.remaining,1);
 }
 // Animist: explicit bonded apparition, temporary daily Lores, off-list access.
 for(const kind of ['class','free-archetype'] as const){
  const feat=lookupCompendiumFeat('Animist Dedication')!;
  const index=slots.findIndex(s=>s.kind===kind);
  const options=advancementFeatCandidates(actor,index,[feat],true)[0]?.parameterChoices?.options??[];
  const option=options.find(o=>o.startsWith('Apparition: Stalker in Darkened Boughs'));
  assert.ok(option);
  const result=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:feat.sourceId!,extra:option},true);
  assert.ok(result.ok,JSON.stringify(result));
  const pc={...result.character,lores:[]},sc=pc.spellcasters[0],bond=bondedApparition(pc);
  assert.ok(bond);
  assert.equal(sc.preparationAccess,'tradition');
  assert.deepEqual(sc.preparedCantrips,[]);
  assert.deepEqual(apparitionAccessSpells(pc,sc).map(s=>s.name),['Gouging Claw']);
  assert.deepEqual(explorationTemporaryLores(pc),[]);
  const daily=attuneArchetypeApparition(pc,{},true);
  assert.equal(daily.archetypeApparitionAttunedId,bond.id);
  const attuned={...pc,daily};
  assert.deepEqual(explorationTemporaryLores(attuned).map(l=>[l.name,l.profRank]),[['Forest Lore',2],['Hunting Lore',2]]);
  assert.equal(explorationTemporaryLores({...attuned,level:8})[0].profRank,4);
  assert.equal(explorationTemporaryLores({...attuned,level:16})[0].profRank,6);
  assert.deepEqual(pc.lores,[]);
  assert.deepEqual(explorationTemporaryLores({...pc,daily:attuneArchetypeApparition(pc,daily,false)}),[]);
  assert.deepEqual(explorationTemporaryLores({...pc,daily:{archetypeApparitionAttunedId:'forged'}}),[]);
  const prepared=toggleArchetypePreparedCantrip(pc,sc,'Gouging Claw');
  assert.deepEqual(prepared.preparedCantrips,['Gouging Claw']);
  const cast=buildCastOptions({...pc,spellcasters:[prepared]}).find(o=>o.kind==='cantrip');
  assert.equal(cast?.spell.publishedSpellSourceId,bond.spells[0].sourceId);
  const follow=lookupCompendiumFeat('Basic Animist Spellcasting')!;
  const advanced={...pc,level:4,spellcasters:[{...prepared,attackBonus:prepared.attackBonus+2,spellDC:prepared.spellDC+2}]};
  const nextIndex=advancementFeatSlots(pc.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  const next=acquireAdvancementFeat(advanced,{slotIndex:nextIndex,sourceId:follow.sourceId!},true);
  assert.ok(next.ok,JSON.stringify(next));
  const pool=ensurePreparedSlots(next.character.spellcasters[0]);
  assert.equal(pool.slotsMax[1],1);
  assert.ok(apparitionAccessSpells(next.character,pool).some(s=>s.name==='Runic Body'));
  const ready={...pool,preparedSlots:{1:[{spellName:'Runic Body',expended:false}]}};
  const ranked=buildCastOptions({...next.character,spellcasters:[ready]}).find(o=>o.kind==='prepared');
  assert.equal(ranked?.spell.publishedSpellSourceId,bond.spells[1].sourceId);
 }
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
   if(name==='Druid'){
    assert.ok(pc.languages.includes('Wildsong'));
    assert.equal(sc.preparationAccess,'tradition');
    const prepared=toggleArchetypePreparedCantrip(pc,sc,'Electric Arc');
    assert.deepEqual(prepared.preparedCantrips,['Electric Arc']);
    assert.equal(buildCastOptions({...pc,spellcasters:[prepared]}).filter(o=>o.kind==='cantrip').length,1);
    assert.equal(toggleArchetypePreparedCantrip(pc,sc,'Shield'),sc);
   }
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

// A character created at level 4 gets the same focus spell as one who levels into it.
for(const [option,spell] of [['Animal Order','Heal Animal'],['Storm Order','Tempest Surge'],['Flame Order','Wildfire'],['Stone Order','Crushing Ground'],['Wave Order','Rising Surf'],['Cultivation Order','Cornucopia'],['Spore Order','Mushroom Patch']] as const){
 const draft={...createRecommendedDraft('Cleric',4),freeArchetypeFeats:['Druid Dedication','Order Spell'],dedicationChoices:{'Druid Dedication':{option}}};
 const made=buildCharacterSheetFromDraft(draft),without=buildCharacterSheetFromDraft({...draft,freeArchetypeFeats:['Druid Dedication']});
 assert.ok(made.focusSpells.some(s=>s.name===spell),option);
 assert.equal(made.focusPointsMax,without.focusPointsMax+1);
 assert.ok(!without.focusSpells.some(s=>s.name===spell));
}
