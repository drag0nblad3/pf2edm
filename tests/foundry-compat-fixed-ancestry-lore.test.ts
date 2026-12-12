import assert from 'node:assert/strict';
import catalog from '../src/data/compendium/ancestry-fixed-lore-grants.json';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {ancestryLoreGrants,ancestryTrainingPlan,mergeAncestryLores,ownedFixedAncestryLore} from '../src/lib/ancestryFeatEffects';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {BUILDER_ANCESTRIES} from '../src/data/characterBuilder/ancestries';
import type {SkillKey} from '../src/types/pf2e';

for(const row of catalog.records){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned builder identity');
 const owned=ownedFixedAncestryLore([feat],1);
 assert.equal(owned.length,1,row.feat+' fixed grant');
 const skills=row.skills as SkillKey[];
 const training=ancestryTrainingPlan([skills[0]],[],[feat]);
 assert.ok(skills.every(skill=>training.locked.has(skill)),row.feat+' skill training');
 assert.equal(training.replacements,1,row.feat+' duplicate replacement');
 const initial=ancestryLoreGrants([feat],1,2).find(l=>l.name===row.name)!;
 assert.equal(initial.profRank,2,row.feat+' trained Lore');
 const advanced=mergeAncestryLores([initial],[feat],7,2).find(l=>l.name===row.name)!;
 assert.equal(advanced.profRank,row.additional?6:2,row.feat+' correct Lore progression');
 const existing=mergeAncestryLores([{name:row.name,profRank:8,modifier:17}],[feat],7,2);
 assert.equal(existing.length,1);
 assert.equal(existing[0].profRank,8);
 assert.equal(ownedFixedAncestryLore([{...feat,publishedFeatSourceId:undefined}],1).length,0);
 assert.equal(ownedFixedAncestryLore([{...feat,slot:undefined}],1).length,0);
 assert.equal(ownedFixedAncestryLore([{...feat,level:5}],1).length,0);
 assert.equal(ownedFixedAncestryLore([feat,feat],1).length,1);
}
for(const ancestryName of ['Tengu','Android']){
 const ancestry=BUILDER_ANCESTRIES.find(a=>a.name===ancestryName)!;
 assert.ok(ancestry?.heritages.length,ancestryName+' builder availability');
 const row=catalog.records.find(r=>r.feat===ancestryName+' Lore')!;
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName,
   heritageName:ancestry.heritages[0].name,selectedFeats:[row.feat],attachCompanion:false});
 assert.ok(sheet.feats.some(f=>f.publishedFeatSourceId===row.sourceId&&f.slot));
 assert.ok((row.skills as SkillKey[]).every(s=>sheet.skills[s].profRank>=2));
 assert.equal(sheet.lores.find(l=>l.name===row.name)?.profRank,2);
 assert.equal(sheet.feats.some(f=>f.name==='Additional Lore'&&f.extra===row.name&&f.slot===row.feat+' grant'),row.additional);
}
console.log('Fixed ancestry Lore: exact source acquisition, two skills, duplicate replacement, Lore rank and native builder examples passed');

import strikes from '../src/data/compendium/ancestry-fixed-strikes.json';
import {ancestryFeatWeapons} from '../src/lib/ancestryFeatEffects';
const mods={str:2,dex:3,con:1,int:0,wis:0,cha:0};
for(const row of strikes.records){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId);
 const weapons=ancestryFeatWeapons([feat,feat],1,mods,2,0);
 assert.equal(weapons.length,1,row.feat+' unique natural weapon');
 const attack=weapons[0];
 assert.equal(attack.damageDie,row.strike.die);
 assert.equal(attack.damageType,row.strike.type);
 assert.equal(attack.group,row.strike.group);
 assert.equal(attack.weaponCategory,'unarmed');
 assert.deepEqual(attack.traits,row.strike.traits);
 assert.equal(attack.attackBonus,row.strike.traits.includes('finesse')?6:5);
 assert.equal(attack.damageBonus,2);
 assert.equal(ancestryFeatWeapons([{...feat,publishedFeatSourceId:undefined}],1,mods,2,0).length,0);
}
const kitsune=BUILDER_ANCESTRIES.find(a=>a.name==='Kitsune')!;
assert.ok(kitsune?.heritages.length);
const clawSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Kitsune',
 heritageName:kitsune.heritages[0].name,selectedFeats:['Retractable Claws'],attachCompanion:false});
assert.ok(clawSheet.weapons.some(w=>w.id==='ancestry-feat-J7BtszszVxpETMD7'&&w.damageDie===4&&w.traits.includes('agile')));
console.log('Fixed ancestry natural weapon grants use native character weapon construction');

import {fixedAncestryCantrips,chosenAncestryCantrips,ancestryFeatInnateCasters,ancestryFeatCantripOptions} from '../src/lib/ancestryFeatMagic';
const casters=(feats:Parameters<typeof ancestryFeatInnateCasters>[0],choices:Parameters<typeof ancestryFeatInnateCasters>[3],level=1)=>ancestryFeatInnateCasters(feats,'','',choices,undefined,level,2,2);
for(const row of fixedAncestryCantrips){
 const level=row.feat==="Shoki's Argument"?5:1;
 const feat={...classifyImportedFeat(row.feat,'Ancestry',level),slot:'Ancestry Feat '+level};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned source');
 const profile=casters([feat,feat],undefined,level)[0];
 assert.equal(casters([feat,feat],undefined,level).length,1);
 assert.equal(profile.tradition,row.tradition);
 assert.equal(profile.castingType,'innate');
 assert.equal(profile.attackBonus,level+4);
 assert.equal(profile.spellDC,level+14);
 assert.equal(profile.spells[0].name,row.spell);
 assert.equal(profile.spells[0].isCantrip,true);
 assert.equal(profile.spells[0].isInnate,true);
 assert.deepEqual(profile.slotsMax,{});
 assert.equal(casters([{...feat,publishedFeatSourceId:undefined}],undefined).length,0);
 assert.equal(casters([{...feat,slot:undefined}],undefined).length,0);
 assert.equal(casters([feat],undefined,3)[0].spellDC,17);
}
for(const row of chosenAncestryCantrips){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned source');
 const options=ancestryFeatCantripOptions(row.feat,'','');
 assert.ok(options.length,row.feat+' eligible choices');
 if('options' in row)assert.ok(options.every(s=>row.options.some(n=>n===s.n)));
 const pick=options[0].n;
 assert.equal(casters([feat],undefined).length,0);
 assert.equal(casters([feat],{[row.feat]:'not a spell'}).length,0);
 const profile=casters([feat],{[row.feat]:pick})[0];
 assert.equal(profile.tradition,row.tradition);
 assert.equal(profile.spells[0].name,pick);
 assert.equal(profile.spells[0].isInnate,true);
 assert.equal(profile.spells[0].isCantrip,true);
 assert.equal(casters([{...feat,publishedFeatSourceId:undefined}],{[row.feat]:pick}).length,0);
}
const tengu=BUILDER_ANCESTRIES.find(a=>a.name==='Tengu')!;
const stormSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Tengu',
 heritageName:tengu.heritages[0].name,selectedFeats:["Storm's Lash"],attachCompanion:false});
assert.ok(stormSheet.spellcasters.some(c=>c.name==="Storm's Lash (Innate)"&&c.spells.some(s=>s.name==='Electric Arc'&&s.isInnate&&s.isCantrip)));
const anadi=BUILDER_ANCESTRIES.find(a=>a.name==='Anadi')!;
assert.ok(anadi?.heritages.length);
const studiousSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Anadi',
 heritageName:anadi.heritages[0].name,selectedFeats:['Studious Magic'],ancestryMagicChoices:{'Studious Magic':'Shield'},attachCompanion:false});
assert.ok(studiousSheet.spellcasters.some(c=>c.name==='Studious Magic (Innate)'&&c.spells.some(s=>s.name==='Shield'&&s.isCantrip)));
console.log('Fixed and chosen ancestry innate cantrips use ordinary builder acquisition and spell profiles');

import {fixedAncestrySkillGrants} from '../src/lib/ancestryAcquisition';
import {ancestryFeatBonusGrants} from '../src/lib/ancestryFeatEffects';
for(const row of fixedAncestrySkillGrants){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned source');
 const training=ancestryTrainingPlan([],[],[feat,feat]);
 assert.ok(training.locked.has(row.skill));
 assert.equal(training.replacements,0);
 assert.equal(ancestryTrainingPlan([row.skill],[],[feat]).replacements,row.replaceDuplicate===false?0:1);
 assert.deepEqual(ancestryFeatBonusGrants([feat,feat]),[row.extra,...(row.secondExtra?[row.secondExtra]:[])].map(extra=>({name:row.grant,category:'Skill',sourceFeat:row.feat,...(extra?{extra}:{})})));
 assert.equal(ancestryFeatBonusGrants([{...feat,publishedFeatSourceId:undefined}]).length,0);
 assert.equal(ancestryFeatBonusGrants([{...feat,slot:undefined}]).length,0);
}
const jotunborn=BUILDER_ANCESTRIES.find(a=>a.name==='Jotunborn')!;
assert.ok(jotunborn?.heritages.length);
const grappler=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Jotunborn',
 heritageName:jotunborn.heritages[0].name,selectedFeats:['Jotunborn Grappler'],attachCompanion:false});
assert.ok(grappler.skills.athletics.profRank>=2);
assert.ok(grappler.feats.some(f=>f.name==='Titan Wrestler'&&f.slot==='Jotunborn Grappler grant'));
console.log('Fixed skill training and bonus feats use source-owned native builder grants');

import {fixedWeaponFamiliarity,fixedAncestryWeaponTraining,fixedAncestryWeaponCritical,bestialBrutalityApplies} from '../src/lib/ancestryWeaponFamiliarity';
import {nativeAncestryWeaponRank} from '../src/lib/ancestryFeatEffects';
import {lookupEquipment,searchEquipment} from '../src/lib/equipmentCompendium';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
import type {Combatant,WeaponAttack,WeaponGroup} from '../src/types/pf2e';
const samples=['Khakkhara','Flail','Greataxe','Longsword','Trident','Trident','Shortbow','Lance','Greataxe','Capturing Spetum','Fighting Fan','Trident','Bo Staff','Glaive','Kukri','Longsword','Falchion'];
for(const [i,row] of fixedWeaponFamiliarity.entries()){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned identity');
 const equipment=searchEquipment({type:'weapon',query:samples[i],maxLevel:0}).find(e=>e.n===samples[i]&&e.rm);
 assert.ok(equipment,row.feat+' published weapon');
 const weapon={name:equipment.n,category:equipment.category as 'martial'|'advanced',group:equipment.group as WeaponGroup,traits:equipment.t,equipmentSourceId:equipment.id};
 const expectedCategory=row.trainedOnly?weapon.category:row.simple?'simple':weapon.category==='advanced'?'martial':'simple';
 const owner={level:1,feats:[feat]};
 assert.deepEqual(fixedAncestryWeaponTraining(owner,weapon),{category:expectedCategory,rankFloor:row.trainedOnly?2:0},row.feat);
 assert.equal(fixedAncestryWeaponTraining({level:1,feats:[{...feat,publishedFeatSourceId:undefined}]},weapon).rankFloor,0);
 assert.equal(fixedAncestryWeaponTraining({level:1,feats:[{...feat,slot:undefined}]},weapon).category,weapon.category);
 assert.equal(fixedAncestryWeaponTraining(owner,{...weapon,equipmentSourceId:'forged'}).category,weapon.category);
 if(weapon.category==='martial')assert.ok(nativeAncestryWeaponRank('Wizard',1,weapon,[feat])>=2,row.feat+' native rank');
 const strike={name:weapon.name,group:weapon.group,weaponCategory:weapon.category,equipmentSourceId:equipment.id} as WeaponAttack;
 const actor={side:'pc',level:5,feats:[feat]} as Combatant;
 assert.equal(fixedAncestryWeaponCritical(actor,strike),!!row.critical,row.feat+' level five grant');
 assert.equal(criticalSpecializationActive(actor,strike),!!row.critical);
 assert.equal(fixedAncestryWeaponCritical({...actor,level:4},strike),false);
 assert.equal(fixedAncestryWeaponCritical({...actor,side:'enemy'},strike),false);
}
const unrelated=lookupEquipment('equipment:LJdbVTOZog39EEbi')!;
const minotaurFeat={...classifyImportedFeat('Minotaur Weapon Familiarity','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(fixedAncestryWeaponTraining({level:1,feats:[minotaurFeat]},{name:unrelated.n,category:'martial',group:'sword',equipmentSourceId:unrelated.id}).category,'martial');
console.log('Pinned ancestry weapon training, level-five critical membership and unowned rejection passed');

import {generalSkillFeatIdentity,ancestryGrantedFeatIdentity} from '../src/lib/generalFeatSlots';
assert.equal(generalSkillFeatIdentity('Specialty Crafting (Blacksmithing)'),generalSkillFeatIdentity('Specialty Crafting (Stonemasonry)'));
assert.notEqual(ancestryGrantedFeatIdentity('Specialty Crafting','Blacksmithing'),ancestryGrantedFeatIdentity('Specialty Crafting','Stonemasonry'));
assert.equal(ancestryGrantedFeatIdentity('Specialty Crafting (Blacksmithing)'),ancestryGrantedFeatIdentity('Specialty Crafting','Blacksmithing'));
const appraiser={...classifyImportedFeat('Appraiser’s Eye','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(appraiser.publishedFeatSourceId,'feats:NgPNbMSlcuYOXZRW');
assert.deepEqual(ancestryFeatBonusGrants([appraiser]),[{name:'Quick Identification',category:'Skill',sourceFeat:'Appraiser’s Eye'}]);
const merfolk=BUILDER_ANCESTRIES.find(a=>a.name==='Merfolk')!;
assert.ok(merfolk?.heritages.length);
const appraisalSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Merfolk',heritageName:merfolk.heritages[0].name,selectedFeats:['Appraiser’s Eye'],attachCompanion:false});
assert.ok(appraisalSheet.feats.some(f=>f.name==='Quick Identification'&&f.slot==='Appraiser’s Eye grant'));
console.log('Fixed skill specialties, duplicate training and Appraiser’s Eye acquisition passed');

import {fixedAncestryBonusGrants} from '../src/lib/ancestryAcquisition';
for(const row of fixedAncestryBonusGrants){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId,row.feat+' pinned identity');
 assert.deepEqual(ancestryFeatBonusGrants([feat,feat]),[{name:row.grant,category:row.category,sourceFeat:row.feat,...(row.extra?{extra:row.extra}:{})}]);
 assert.equal(ancestryTrainingPlan([],[],[feat]).locked.size,0,row.feat+' no invented training');
 assert.equal(ancestryFeatBonusGrants([{...feat,publishedFeatSourceId:undefined}]).length,0);
}
const horn={...classifyImportedFeat('Puncturing Horn','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(ancestryFeatWeapons([horn],1,mods,2,0,false,'Kashrishi','Xyloshi Kashrishi')[0].damageDie,8);
assert.equal(ancestryFeatWeapons([horn],1,mods,2,0,false,'Kashrishi','Other Kashrishi')[0].damageDie,6);
console.log('Expanded fixed ancestry bonuses and heritage-dependent natural attacks passed');

import {multiTraditionAncestryCantrips} from '../src/lib/ancestryFeatMagic';
import {heritageInnateCaster,resolveHeritageMagic} from '../src/lib/ancestryHeritageRules';
for(const row of multiTraditionAncestryCantrips){
 const level=row.feat==='No Hands, No Problem'?5:1;
 const feat={...classifyImportedFeat(row.feat,'Ancestry',level),slot:'Ancestry Feat '+level};
 assert.equal(feat.publishedFeatSourceId,row.sourceId);
 const options=ancestryFeatCantripOptions(row.feat,'','');
 assert.ok(row.traditions.every(tr=>options.some(s=>s.tradition===tr)));
 assert.equal(casters([feat],undefined,level).length,0);
 assert.equal(casters([feat],{[row.feat]:'invalid'},level).length,0);
 for(const tr of row.traditions){
  const choice=options.find(s=>s.tradition===tr)!;
  const profile=casters([feat],{[row.feat]:choice.n},level)[0];
  assert.equal(profile.tradition,tr);
  assert.equal(profile.spells[0].name,choice.spellName);
  assert.equal(casters([{...feat,slot:undefined}],{[row.feat]:choice.n},level).length,0);
 }
}
assert.ok(ancestryFeatCantripOptions('Gremlin Cantrips','','').every(s=>s.dm?.some(d=>d.t!=='healing')));
const feyCantrips={...classifyImportedFeat('Fey Cantrips','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(feyCantrips.publishedFeatSourceId,'feats:gozOYxLVx7PQvOSj');
const feyCaster=(heritage:string)=>ancestryFeatInnateCasters([feyCantrips,feyCantrips],'Sprite',heritage,undefined,undefined,1,2,2);
assert.deepEqual(feyCaster('Pixie Sprite')[0].spells.map(s=>s.name),['Figment','Light']);
assert.deepEqual(feyCaster('Kirakor Sprite')[0].spells.map(s=>s.name),['Figment','Light','Detect Magic']);
assert.deepEqual(feyCaster('Draxie Sprite')[0].spells.map(s=>s.name),['Figment','Light','Prestidigitation']);
assert.equal(feyCaster('Gandharva')[0].tradition,'divine');
assert.equal(feyCaster('Pixie Sprite').length,1);
assert.deepEqual(heritageInnateCaster('Fetchling','Bright Fetchling',undefined,1,2,2)?.spells.map(s=>s.name),['Light','Shield']);
assert.equal(resolveHeritageMagic('Yaksha','Respite of Loam and Leaf',undefined).complete,false);
assert.equal(heritageInnateCaster('Yaksha','Respite of Loam and Leaf',{cantrip:'Guidance'},1,2,2)?.spells[0].name,'Guidance');
assert.equal(heritageInnateCaster('Elf','Bright Fetchling',undefined,1,2,2),undefined);
console.log('Multi-tradition choices, damaging-only cantrips and simultaneous ancestry/heritage spell grants passed');

const dragonetClaws={...classifyImportedFeat('My Claws are Daggers','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(dragonetClaws.publishedFeatSourceId,'feats:djQPfxfGXJL7i04C');
assert.deepEqual(ancestryFeatWeapons([dragonetClaws],1,mods,2,0,false,'Dragonet','House Drake')[0].damageSourceInventory?.materials,['silver']);
assert.deepEqual(ancestryFeatWeapons([dragonetClaws],1,mods,2,0,false,'Dragonet','Homing Drake')[0].damageSourceInventory?.materials,[]);
console.log('Dragonet heritage-dependent claw material passed');

const claws=ancestryFeatWeapons([dragonetClaws],5,mods,2,0,false,'Dragonet','House Drake')[0];
const dragon={id:'dragon',sourceCharacterId:'dragon',side:'pc',playerAncestry:'Dragonet',playerHeritage:'House Drake',level:5,feats:[dragonetClaws],weapons:[claws]} as unknown as Combatant;
assert.equal(fixedAncestryWeaponCritical(dragon,claws),true);
assert.equal(fixedAncestryWeaponCritical({...dragon,level:4},claws),false);
assert.equal(fixedAncestryWeaponCritical(dragon,{...claws,id:'unrelated-claw'}),false);
const parent={...classifyImportedFeat('Bestial Manifestation','Ancestry',1),slot:'Ancestry Feat 1'};
const brutality={...classifyImportedFeat('Bestial Brutality','Ancestry',5),slot:'Ancestry Feat 5'};
const choice={bestialManifestation:'Jaws'};
const jaws=ancestryFeatWeapons([parent,brutality],5,mods,2,0,false,'Human','Nephilim',choice)[0];
const nephilim={...dragon,playerAncestry:'Human',playerHeritage:'Nephilim',feats:[parent,brutality],weapons:[jaws],versatileChoices:choice};
assert.equal(bestialBrutalityApplies(nephilim,jaws),true);
assert.equal(fixedAncestryWeaponCritical(nephilim,jaws),true);
assert.equal(bestialBrutalityApplies({...nephilim,feats:[brutality]},jaws),false);

// Fixed heritage branches use the ordinary native unarmed Strike projection.
const morphic={...classifyImportedFeat('Morphic Strike','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(morphic.publishedFeatSourceId,'feats:6lMKIvO6McMW0FBJ');
for(const [heritage,die,type,reach] of [['Born of Animal',6,'slashing',5],['Born of Celestial',4,'spirit',5],['Born of Vegetation',6,'bludgeoning',10]] as const){
 const [weapon]=ancestryFeatWeapons([morphic],1,mods,2,0,false,'Yaoguai',heritage);
 assert.ok(weapon);assert.equal(weapon.damageDie,die);assert.equal(weapon.damageType,type);assert.equal(weapon.reachFt,reach);
 assert.equal(ancestryFeatWeapons([{...morphic,publishedFeatSourceId:undefined,sourceLink:undefined}],1,mods,2,0,false,'Yaoguai',heritage).length,0);
}
assert.equal(ancestryFeatWeapons([morphic],1,mods,2,0,false,'Human','Born of Animal').length,0);
assert.equal(ancestryFeatWeapons([morphic],1,mods,2,0,false,'Yaoguai','Born of Elements').length,0);
import {repairCheck,repairHpDelta,repairMinutes} from '../src/lib/rules/exploration/repairFeats';
const restorer={...classifyImportedFeat('Meticulous Restorer','Ancestry',1),slot:'Ancestry Feat 1'};
const repairer=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Yaksha',heritageName:BUILDER_ANCESTRIES.find(a=>a.name==='Yaksha')!.heritages[0].name,selectedFeats:['Meticulous Restorer'],attachCompanion:false});
const crafter={...repairer,skills:{...repairer.skills,crafting:{...repairer.skills.crafting,profRank:2 as const,modifier:3}}};
assert.ok(crafter.feats.some(f=>f.name==='Quick Repair'&&f.slot==='Meticulous Restorer grant'));
assert.equal(repairMinutes(crafter),1);
assert.equal(repairCheck(crafter,15,false,1)?.degree,'failure');
assert.equal(repairHpDelta(2,'failure',0,6),0);
assert.equal(repairCheck({...crafter,feats:[{...restorer,publishedFeatSourceId:undefined,sourceLink:undefined}]},15,false,1)?.degree,'criticalFailure');

import {naturalAttackChoices} from '../src/lib/ancestryAcquisition';
import {resolveVersatileChoices} from '../src/lib/versatileHeritageChoices';
for(const row of naturalAttackChoices){
 const feat={...classifyImportedFeat(row.feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(feat.publishedFeatSourceId,row.sourceId);
 assert.ok(resolveVersatileChoices('',[feat],{}).issues.length);
 for(const option of row.options){
  const choice={[row.key]:option.name};
  assert.equal(resolveVersatileChoices('',[feat],choice).choices[row.key],option.name);
  const weapons=ancestryFeatWeapons([feat],1,mods,2,0,false,row.ancestry,'',choice);
  if(row.key==='iruxiArmaments'&&option.name==='Claw'){assert.equal(weapons.length,0);continue;}
  assert.equal(weapons.length,1);assert.equal(weapons[0].damageDie,option.die);
  assert.equal(weapons[0].damageType,option.type);
  assert.equal(ancestryFeatWeapons([feat],1,mods,2,0,false,'Human','',choice).length,0);
  if(row.key==='iruxiArmaments'){
   const actor={...dragon,playerAncestry:'Lizardfolk',playerHeritage:'Wetlander Lizardfolk',feats:[feat],weapons,versatileChoices:choice};
   assert.equal(fixedAncestryWeaponCritical(actor,weapons[0]),true);
   assert.equal(fixedAncestryWeaponCritical({...actor,level:4},weapons[0]),false);
  }
 }
}
const iruxi=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Lizardfolk',heritageName:'Wetlander Lizardfolk',selectedFeats:['Iruxi Armaments'],versatileChoices:{iruxiArmaments:'Claw'},attachCompanion:false});
const iruxiClaw=iruxi.weapons.find(w=>w.id==='ancestry-heritage-NfkxFWUeG6g41e8w');
assert.equal(iruxiClaw?.damageDie,6);assert.ok(iruxiClaw?.traits.includes('versatile p'));
assert.equal(iruxi.weapons.filter(w=>w.id==='ancestry-heritage-NfkxFWUeG6g41e8w').length,1);
assert.equal(ancestryFeatWeapons([morphic],1,mods,2,0,false,'Yaoguai','Born of Item',{morphicDamage:'slashing'})[0]?.damageType,'slashing');
assert.equal(ancestryFeatWeapons([morphic],1,mods,2,0,false,'Yaoguai','Born of Item').length,0);

import {heritageNaturalWeapons,projectAncestryNaturalUpgrade} from '../src/lib/ancestryHeritageRules';
for(const [ancestry,feat,id,die,trait] of [
 ['Kholo','Crunch','ancestry-heritage-jatezR4bENwhC6GL',8,'grapple'],
 ['Ratfolk','Vicious Incisors','ancestry-heritage-sW4ObB8wyLPPYvGj',6,'backstabber'],
] as const){
 const root={...classifyImportedFeat(feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 const [base]=heritageNaturalWeapons(ancestry,'Other',1,mods,2,0);
 const [upgraded]=heritageNaturalWeapons(ancestry,'Other',1,mods,2,0,false,[root]);
 assert.equal(upgraded.id,id);
 assert.equal(upgraded.damageDie,die);
 assert.ok(upgraded.traits.includes(trait));
 assert.equal(upgraded.attackBonus,base.attackBonus);
 assert.deepEqual(projectAncestryNaturalUpgrade(upgraded,ancestry,[root],1),upgraded);
 assert.deepEqual(projectAncestryNaturalUpgrade(base,ancestry,[],1),base);
 const entry=BUILDER_ANCESTRIES.find(a=>a.name===ancestry)!;
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:ancestry,heritageName:entry.heritages[0].name,selectedFeats:[feat],attachCompanion:false});
 assert.equal(sheet.weapons.find(w=>w.id===id)?.damageDie,die);
}

import {ancestryCriticalPersistent,ancestryStrikeSuppressesSpecialization} from '../src/lib/ancestryRangedStrikes';
import {rangedStrikeLimitFt} from '../src/lib/rules/combat/weaponRange';
import {criticalSpecializationSupported} from '../src/lib/rules/integration/criticalSpecialization';
for(const [name,ancestry,heritage,level,range,type] of [
 ['Energy Beam','Automaton','Mage Automaton',1,20,'fire'],
 ['Venom Spit','Nagaji','Hooded Nagaji',5,10,'poison'],
] as const){
 const root={...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level};
 const [weapon]=ancestryFeatWeapons([root],level,mods,2,0,false,ancestry,heritage);
 assert.ok(weapon,name);
 assert.equal(weapon.damageDie,4);
 assert.equal(weapon.damageBonus,0);
 assert.equal(weapon.attackAttribute,'dex');
 assert.equal(weapon.rangeIncrementFt,range);
 assert.equal(rangedStrikeLimitFt(weapon,range),range*6);
 const actor={id:'ranged',sourceCharacterId:'ranged',side:'pc',playerAncestry:ancestry,playerHeritage:heritage,level,feats:[root],weapons:[weapon],hasCritSpecialization:true} as unknown as Combatant;
 assert.deepEqual(ancestryCriticalPersistent(actor,weapon,3),{formula:'3',type});
 assert.equal(ancestryCriticalPersistent({...actor,feats:[]},weapon,3),undefined);
 assert.equal(ancestryCriticalPersistent(actor,{...weapon,id:'unrelated'},3),undefined);
 assert.equal(ancestryStrikeSuppressesSpecialization(actor,weapon),true);
 assert.equal(criticalSpecializationActive(actor,weapon),false);
 assert.equal(criticalSpecializationSupported(actor,weapon),true);
 assert.equal(ancestryFeatWeapons([root],level,mods,2,0,false,'Human','Versatile Human').length,0);
}
const sparkRoot={...classifyImportedFeat("Sprite's Spark",'Ancestry',1),slot:'Ancestry Feat 1'};
for(const [heritage,type] of [['Dijiang','spirit'],['Draxie Sprite','mental'],['Melixie Sprite','poison'],['Nyktera Sprite','sonic'],['Veredram Sprite','piercing'],['Firefly Sprite','fire']] as const){
 const [weapon]=ancestryFeatWeapons([sparkRoot],1,mods,2,0,false,'Sprite',heritage);
 assert.equal(weapon.damageType,type);
 assert.equal(weapon.group,'sling');
 assert.equal(rangedStrikeLimitFt(weapon,20),20);
}
const foxRoot={...classifyImportedFeat('Foxfire','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(ancestryFeatWeapons([foxRoot],1,mods,2,0,false,'Kitsune','Earthly Wilds Kitsune').length,0);
for(const type of ['fire','electricity'] as const){
 const [weapon]=ancestryFeatWeapons([foxRoot],1,mods,2,0,false,'Kitsune','Earthly Wilds Kitsune',{foxfireDamage:type});
 assert.equal(weapon.damageType,type);
 assert.ok(weapon.traits.includes('magical'));
 assert.equal(rangedStrikeLimitFt(weapon,20),20);
}
assert.equal(ancestryFeatWeapons([foxRoot],1,mods,2,0,false,'Kitsune','Frozen Wind Kitsune')[0]?.damageType,'cold');
