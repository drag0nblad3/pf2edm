import assert from 'node:assert/strict';
import type {CharacterSheet,SpellcasterProfile} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {familiarOwnerStatistics,canAddFamiliarDailyChoice,leshySecretChoices} from '../src/lib/characterCompanionStats';
import {familiarAbilityCountFor} from '../src/lib/restTracking';
import {chosenArchetypeFocusCasterIndex} from '../src/lib/rules/spellcasting/archetypeChosenFocus';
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
 runCasterChildAcquisitionCases(base);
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

function runCasterChildAcquisitionCases(base:CharacterSheet){
 const make=(option:string,level:number,rows:string[],choices:Record<string,{feat:string}>={})=>buildCharacterSheetFromDraft({
  ...createRecommendedDraft('Cleric',level),selectedFeats:[],freeArchetypeFeats:['Druid Dedication',...rows],
  dedicationChoices:{'Druid Dedication':{option},...choices}
 });
 const animal=make('Animal Order',4,[]);
 const slot=advancementFeatSlots(animal.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
 const basic=lookupCompendiumFeat('Basic Wilding')!,advanced=lookupCompendiumFeat('Advanced Wilding')!;
 const pick=(pc:CharacterSheet,extra:string,feat=basic)=>acquireAdvancementFeat(pc,{slotIndex:advancementFeatSlots(pc.className,pc.level,true)!.findIndex(s=>s.kind==='free-archetype'),sourceId:feat.sourceId!,extra},true);
 const options=advancementFeatCandidates(animal,slot,[basic],true)[0]?.parameterChoices?.options??[];
 assert.ok(options.includes('Animal Companion | Wolf'),JSON.stringify(options));
 assert.ok(!options.some(o=>o.startsWith('Leshy Familiar')));
 assert.ok(!pick(animal,'Animal Companion | made up').ok);
 const young=pick(animal,'Animal Companion | Wolf');
 assert.ok(young.ok,JSON.stringify(young));
 const companion=young.character.companions!.find(c=>c.kind==='animal_companion')!;
 assert.equal(companion.subtype,'Wolf');
 assert.equal(companion.isMature,false);
 const mature=pick({...young.character,level:8},'Mature Animal Companion (Druid)',advanced);
 assert.ok(mature.ok,JSON.stringify(mature));
 assert.equal(mature.character.companions!.find(c=>c.id===companion.id)?.isMature,true);
 const leshy=pick(make('Spore Order',4,[]),'Leshy Familiar | Fungus');
 assert.ok(leshy.ok,JSON.stringify(leshy));
 const fam=leshy.character.companions!.find(c=>c.kind==='familiar')!;
 assert.ok(familiarOwnerStatistics(fam,leshy.character).traits.includes('fungus'));
 assert.equal(familiarAbilityCountFor(leshy.character),2);
 const enhanced=pick({...leshy.character,level:8},'Enhanced Familiar',advanced);
 assert.ok(enhanced.ok,JSON.stringify(enhanced));
 assert.equal(familiarAbilityCountFor(enhanced.character),4);
 const untamed=pick(make('Untamed Order',4,[]),'Untamed Form');
 assert.ok(untamed.ok,JSON.stringify(untamed));
 const form=untamed.character.focusSpells.find(s=>s.name==='Untamed Form')!;
 assert.ok(form);
 const index=chosenArchetypeFocusCasterIndex(untamed.character,form);
 assert.equal(untamed.character.spellcasters[index!].archetypeDedicationSourceId,'feats:vhw3n86TEs6laopA');
 assert.equal(untamed.character.focusPointsMax,1);
 const wizardRoot={...classifyImportedFeat('Wizard Dedication','Archetype',2),slot:'Free Archetype 2'};
 const wizard={...base,level:4,source:'builder' as const,feats:[wizardRoot],companions:[]};
 const arcana=lookupCompendiumFeat('Basic Arcana')!,advancedArcana=lookupCompendiumFeat('Advanced Arcana')!;
 const wizardFamiliar=pick(wizard,'Familiar',arcana);
 assert.ok(wizardFamiliar.ok,JSON.stringify(wizardFamiliar));
 assert.ok(wizardFamiliar.character.companions?.some(c=>c.kind==='familiar'));
 const stronger=pick({...wizardFamiliar.character,level:8},'Enhanced Familiar',advancedArcana);
 assert.ok(stronger.ok,JSON.stringify(stronger));
 assert.equal(familiarAbilityCountFor(stronger.character),4);
 const trained={...wizard,skills:{...wizard.skills,arcana:{...wizard.skills.arcana,profRank:2 as const}}};
 const prodigy=pick(trained,'Spellbook Prodigy',arcana);
 assert.ok(prodigy.ok,JSON.stringify(prodigy));
 assert.ok(prodigy.character.feats.some(f=>f.name==='Magical Shorthand'&&f.slot==='Granted by Spellbook Prodigy'));
 const explorer=pick(make('Animal Order',4,[]),'Order Explorer | Storm Order');
 assert.ok(explorer.ok,JSON.stringify(explorer));
 assert.ok(explorer.character.feats.some(f=>f.name==='Storm Born'&&f.slot==='Granted by Order Explorer'));
 assert.ok(!explorer.character.focusSpells.some(s=>s.name==='Tempest Surge'));
 const magic=pick({...explorer.character,level:8},'Order Magic | Storm Order',advanced);
 assert.ok(magic.ok,JSON.stringify(magic));
 const tempest=magic.character.focusSpells.find(s=>s.name==='Tempest Surge')!;
 assert.ok(tempest);
 assert.equal(magic.character.spellcasters[chosenArchetypeFocusCasterIndex(magic.character,tempest)!].archetypeDedicationSourceId,'feats:vhw3n86TEs6laopA');
 assert.equal(chosenArchetypeFocusCasterIndex({...magic.character,feats:magic.character.feats.filter(f=>f.id!==explorer.record.id)},tempest),undefined);
 assert.ok(!pick({...explorer.character,level:8},'Order Magic | Animal Order',advanced).ok);
 const exploredAnimal=pick(make('Wave Order',4,[]),'Order Explorer | Animal Order: Wolf');
 assert.ok(exploredAnimal.ok,JSON.stringify(exploredAnimal));
 assert.ok(exploredAnimal.character.companions?.some(c=>c.subtype==='Wolf'&&c.kind==='animal_companion'));
 const exploredUntamed=pick(make('Wave Order',4,[]),'Order Explorer | Untamed Order');
 assert.ok(exploredUntamed.ok,JSON.stringify(exploredUntamed));
 assert.ok(exploredUntamed.character.focusSpells.some(s=>s.name==='Untamed Form'));
 assert.ok(!exploredUntamed.character.focusSpells.some(s=>s.name==='Untamed Shift'));
 const secrets=pick({...leshy.character,level:8},'Leshy Familiar Secrets',advanced);
 assert.ok(secrets.ok,JSON.stringify(secrets));
 assert.ok(leshySecretChoices(secrets.character).includes('Grasping Tendrils'));
 assert.ok(!leshySecretChoices(leshy.character).length);
 assert.ok(canAddFamiliarDailyChoice(secrets.character,['Tough','Flier'],'Grasping Tendrils',2));
 assert.ok(!canAddFamiliarDailyChoice(secrets.character,['Tough','Flier','Grasping Tendrils'],'Purify Air',2));
 assert.ok(!canAddFamiliarDailyChoice(secrets.character,['Tough','Flier'],'Darkvision',2));
 assert.ok(!canAddFamiliarDailyChoice(leshy.character,[],'Purify Air',2));
 assert.ok(leshySecretChoices(secrets.character).includes('Verdant Burst'));
 assert.ok(!leshySecretChoices({...secrets.character,spellcasters:[]}).includes('Verdant Burst'));
 const repeated=make('Animal Order',8,['Basic Wilding','Advanced Wilding','Advanced Wilding'],{'Free Archetype 4':{feat:'Order Explorer | Storm Order'},'Free Archetype 6':{feat:'Poison Resistance'},'Free Archetype 8':{feat:'Order Magic | Storm Order'}});
 assert.equal(repeated.feats.filter(f=>f.name==='Advanced Wilding'&&f.extra).length,2);
 assert.ok(repeated.focusSpells.some(s=>s.name==='Tempest Surge'));
 const repeatedInvalid=make('Animal Order',8,['Basic Wilding','Advanced Wilding','Advanced Wilding'],{'Free Archetype 4':{feat:'Order Explorer | Storm Order'},'Free Archetype 6':{feat:'Poison Resistance'},'Free Archetype 8':{feat:'Poison Resistance'}});
 assert.equal(repeatedInvalid.feats.filter(f=>f.name==='Advanced Wilding'&&f.extra).length,1);
 const wizardRepeated=buildCharacterSheetFromDraft({...createRecommendedDraft('Witch',8),selectedFeats:['Advanced Arcana','Advanced Arcana'],freeArchetypeFeats:['Wizard Dedication','Basic Arcana'],
  dedicationChoices:{'Wizard Dedication':{option:findDedication('Wizard Dedication')!.option!.choices[0].name},'Free Archetype 4':{feat:'Reach Spell'},'Class Feat 6':{feat:'Cantrip Expansion'},'Class Feat 8':{feat:'Widen Spell'}}});
 const arcanaRows=wizardRepeated.feats.filter(f=>f.name==='Advanced Arcana');
 assert.equal(arcanaRows.length,2,JSON.stringify(wizardRepeated.feats.filter(f=>f.category==='Archetype')));
 assert.equal(new Set(arcanaRows.map(f=>f.id)).size,2);
 assert.ok(arcanaRows.every(f=>f.extra));
 const created=make('Animal Order',8,['Basic Wilding','Basic Druid Spellcasting','Advanced Wilding'],{'Free Archetype 4':{feat:'Animal Companion | Wolf'},'Free Archetype 8':{feat:'Mature Animal Companion (Druid)'}});
 assert.ok(created.companions?.some(c=>c.kind==='animal_companion'&&c.isMature),JSON.stringify(created.feats.filter(f=>f.category==='Archetype')));
}
