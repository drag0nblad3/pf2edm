import assert from 'node:assert/strict';
import type {CharacterSheet,SpellcasterProfile} from '../src/types/pf2e';
import {cantripExpansionBonus} from '../src/lib/rules/spellcasting/preparation';
import {classFeatSaveModifiers,ignoresClassFeatTerrain} from '../src/lib/rules/combat/classFeatPassives';
import type {Combatant,GridTile} from '../src/types/pf2e';
import {findDedication} from '../src/data/archetypes/dedications';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {acquireAdvancementFeat,advancementFeatCandidates,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {applyBasicLevelFourSpellcasting,archetypeCasterEntitlement,archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';

export function runBasicCastingAcquisitionCases(base:CharacterSheet){
 runDruidOrderFeatCases(base);
 const names=['Animist','Bard','Cleric','Druid','Necromancer','Oracle','Psychic','Sorcerer','Witch','Wizard'];
 const slots=advancementFeatSlots(base.className,4,true)!;
 const classSlot=slots.findIndex(s=>s.kind==='class'),freeSlot=slots.findIndex(s=>s.kind==='free-archetype');
 assert.ok(classSlot>=0&&freeSlot>=0);
 for(const name of names){
  const def=findDedication(name+' Dedication')!;
  const spec=def.spellcasting!;
  const root={...classifyImportedFeat(def.name,'Archetype',2),slot:'Free Archetype 2'};
  const feat=lookupCompendiumFeat('Basic '+name+' Spellcasting')!;
  assert.equal(root.publishedFeatSourceId,'feats:'+def.foundryId,name);
  assert.equal(feat.l,4,name);
  const tradition=spec.tradition==='option'||spec.tradition==='choice'?'occult':spec.tradition;
  const ability=Array.isArray(spec.ability)?spec.ability[0]:spec.ability;
  const sc:SpellcasterProfile={name:def.name,castingSource:'archetype',archetypeDedicationSourceId:root.publishedFeatSourceId,
   tradition,ability,castingType:spec.castingType,proficiencyRank:2,attackBonus:6+base.attributes[ability],
   spellDC:16+base.attributes[ability],slotsMax:{},slotsUsed:{},spells:[],
   ...(spec.castingType==='prepared'?{preparedCantrips:[],preparationAccess:'known' as const}:{})};
  const unrelated:SpellcasterProfile={...sc,name:'Unrelated pool',castingSource:'class',archetypeDedicationSourceId:undefined,slotsMax:{1:2},slotsUsed:{1:1}};
  const owner={...base,source:'builder' as const,level:4,feats:[...base.feats,root],spellcasters:[unrelated,sc]};
  const row={...classifyImportedFeat(feat.n,'Archetype',4),slot:'Free Archetype 4'};
  const after={...owner,feats:[...owner.feats,row]};
  const projected=applyBasicLevelFourSpellcasting(owner,after,feat);
  assert.ok(projected,name);
  assert.equal(projected.spellcasters[0],unrelated);
  assert.deepEqual(projected.spellcasters[1].slotsMax,{1:1},name);
  assert.deepEqual(projected.spellcasters[1].slotsUsed,{1:0},name);
  assert.equal(projected.spellcasters[1].spells,sc.spells);
  assert.deepEqual(sc.slotsMax,{},'input immutable');
  assert.deepEqual(archetypeCasterEntitlement(projected,projected.spellcasters[1])?.slotsMax,{1:1});
  const fullList=['Animist','Cleric','Druid'].includes(name);
  assert.equal(projected.spellcasters[1].preparationAccess,fullList?'tradition':sc.preparationAccess);
  if(!fullList)assert.deepEqual(archetypeSpellChoices(projected.spellcasters[1],projected.feats,4,{}),[{rank:1,remaining:sc.castingType==='prepared'?2:1}]);
  for(const slotIndex of [classSlot,freeSlot]){
   const candidate=advancementFeatCandidates(owner,slotIndex,[feat],true);
   assert.equal(candidate[0]?.status,'eligible',name);
   const result=acquireAdvancementFeat(owner,{slotIndex,sourceId:feat.sourceId!},true);
   assert.ok(result.ok,JSON.stringify(result));
   assert.deepEqual(result.character.spellcasters[1].slotsMax,{1:1});
   assert.equal(result.record.publishedFeatSourceId,feat.sourceId);
   assert.equal(result.character.spellcasters[0],unrelated);
  }
  for(const invalid of [
    {...owner,feats:base.feats},
    {...owner,feats:[...owner.feats,root]},
    {...owner,feats:[...base.feats,{...root,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]},
    {...owner,spellcasters:[unrelated]},
    {...owner,spellcasters:[sc,sc]},
    {...owner,spellcasters:[{...sc,slotsMax:{1:2},slotsUsed:{1:1}}]},
    {...owner,source:'pathbuilder' as const},
  ])assert.equal(advancementFeatCandidates(invalid,freeSlot,[feat],true).length,0,name);
  assert.equal(applyBasicLevelFourSpellcasting(owner,after,{...feat,sourceId:'feats:forged'}),undefined);
  assert.equal(applyBasicLevelFourSpellcasting(owner,{...after,feats:[...after.feats,row]},feat),undefined);
  if(name==='Wizard'){
   const learned=acquireArchetypeSpell(projected.spellcasters[1],projected.feats,4,{},1,'Force Barrage');
   assert.equal(learned.spells[0]?.name,'Force Barrage');
   assert.equal(archetypeSpellChoices(learned,projected.feats,4,{})[0]?.remaining,1);
   const arcana=lookupCompendiumFeat('Basic Arcana')!;
   const extra=acquireAdvancementFeat(projected,{slotIndex:classSlot,sourceId:arcana.sourceId!,extra:'Cantrip Expansion'},true);
   assert.ok(extra.ok,JSON.stringify(extra));
   assert.equal(archetypeCasterEntitlement(extra.character,extra.character.spellcasters[1])?.cantripsPrepared,4);
   assert.equal(archetypeCasterEntitlement(projected,projected.spellcasters[1])?.cantripsPrepared,2);
   assert.equal(cantripExpansionBonus({...extra.character,className:'Cleric'}),0);
  }
 }
}

// Order membership is a prerequisite only; the dedication does not grant
// the order's feat. Basic and Advanced Wilding grant the chosen source.
export function runDruidOrderFeatCases(base:CharacterSheet){
 const root={...classifyImportedFeat('Druid Dedication','Archetype',2,'Druidic order: Wave Order'),slot:'Free Archetype 2'};
 const owner={...base,source:'builder' as const,level:4,feats:[root]};
 const slot=advancementFeatSlots(owner.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
 const basic=lookupCompendiumFeat('Basic Wilding')!;
 const choices=advancementFeatCandidates(owner,slot,[basic],true)[0]?.parameterChoices?.options??[];
 assert.ok(choices.includes('Shore Step'));
 assert.ok(!choices.includes('Storm Born'));
 const picked=acquireAdvancementFeat(owner,{slotIndex:slot,sourceId:basic.sourceId!,extra:'Shore Step'},true);
 assert.ok(picked.ok,JSON.stringify(picked));
 const actor={...picked.character,side:'pc'} as unknown as Combatant;
 const water={terrain:'water',shallowWater:true} as GridTile;
 assert.ok(ignoresClassFeatTerrain(actor,water));
 assert.ok(!ignoresClassFeatTerrain({...actor,feats:actor.feats!.filter(f=>f.id!==root.id)},water));
 const later={...picked.character,level:8};
 const advanced=lookupCompendiumFeat('Advanced Wilding')!;
 const free=advancementFeatSlots(later.className,8,true)!.findIndex(s=>s.kind==='free-archetype');
 const options=advancementFeatCandidates(later,free,[advanced],true)[0]?.parameterChoices?.options??[];
 assert.ok(options.includes('Natural Swimmer'));
 const poison=acquireAdvancementFeat(later,{slotIndex:free,sourceId:advanced.sourceId!,extra:'Poison Resistance'},true);
 assert.ok(poison.ok,JSON.stringify(poison));
 const withPoison={...poison.character,side:'pc'} as unknown as Combatant;
 assert.ok(classFeatSaveModifiers(withPoison,['poison']).some(m=>m.source==='Poison Resistance'&&m.value===1));
 assert.ok(!classFeatSaveModifiers({...withPoison,feats:withPoison.feats!.filter(f=>f.id!==poison.record.id)},['poison']).some(m=>m.source==='Poison Resistance'));
}
