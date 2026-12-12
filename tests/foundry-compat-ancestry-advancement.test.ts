import assert from 'node:assert/strict';
import {higherAncestryBonusGrants,higherAncestryBonusRecords} from '../src/lib/higherAncestryBonusGrants';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {heritageAthleticsDegree} from '../src/lib/ancestryHeritageRules';
import {canAttemptSkillAction} from '../src/lib/rules/exploration/skillActionAccess';
const roots=[...new Set(higherAncestryBonusGrants.map(r=>r.feat))];
for(const name of roots){
 const rows=higherAncestryBonusGrants.filter(r=>r.feat===name);
 const root={...classifyImportedFeat(name,'Ancestry',5),slot:'Advancement 5 ancestry'};
 assert.equal(root.publishedFeatSourceId,rows[0].sourceId);
 const children=higherAncestryBonusRecords([root],5,'');
 assert.deepEqual(children.map(f=>f.publishedFeatSourceId),rows.map(r=>r.grantId));
 assert.ok(children.every(f=>f.level===5&&f.slot===name+' grant'));
 assert.equal(higherAncestryBonusRecords([root],4,'').length,0);
 assert.equal(higherAncestryBonusRecords([{...root,level:1}],5,'').length,0);
 assert.equal(higherAncestryBonusRecords([{...root,publishedFeatSourceId:undefined}],5,'').length,0);
 assert.equal(higherAncestryBonusRecords([root,...children],5,'').length,0);
}
const gecko={...classifyImportedFeat("Gecko's Grip",'Ancestry',5),slot:'Advancement 5 ancestry'};
assert.equal(higherAncestryBonusRecords([gecko],5,'Cliffscale Lizardfolk').length,0);
const climber={side:'pc' as const,sourceCharacterId:'gecko',playerAncestry:'Lizardfolk',playerHeritage:'Wetlander Lizardfolk',level:5,feats:[gecko]};
assert.equal(heritageAthleticsDegree(climber,'climb','success'),'criticalSuccess');
assert.equal(heritageAthleticsDegree({...climber,level:4},'climb','success'),'success');
assert.equal(heritageAthleticsDegree({...climber,side:'enemy'},'climb','success'),'success');
assert.equal(heritageAthleticsDegree(climber,'swim','success'),'success');
const staged={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Human',heritageName:'Versatile Human',attachCompanion:false}),level:5};
const index=advancementFeatSlots(staged.className,5)!.findIndex(s=>s.kind==='ancestry');
assert.ok(index>=0);
const result=acquireAdvancementFeat(staged,{slotIndex:index,sourceId:'feats:KcbSxOPYC5CUqbZQ'});
assert.ok(result.ok,result.ok?'':result.reason);
if(result.ok){
 const child=result.character.feats.find(f=>f.name==='Untrained Improvisation');
 assert.ok(child);
 assert.equal(child.level,5);
 assert.equal(child.slot,'Clever Improviser grant');
 assert.equal(result.character.feats.filter(f=>f.slot===result.record.slot).length,1);
 assert.equal(canAttemptSkillAction(result.character,0,2),true);
 assert.equal(canAttemptSkillAction(result.character,0,4),false);
}
console.log('Level-five ancestry child grants: acquisition level, exact ownership, duplicate suppression and normal advancement passed');

import {rankedAncestryGrants,rankedAncestryInnateCasters} from '../src/lib/ancestryFeatMagic';
import {buildCastOptions,innateResourceKey} from '../src/lib/rules/spellcasting/castOptions';
for(const row of rankedAncestryGrants){
 const root={...classifyImportedFeat(row.feat,'Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(root.publishedFeatSourceId,row.sourceId);
 const [pool]=rankedAncestryInnateCasters([root],5,2,2);
 assert.ok(pool,row.feat);
 assert.equal(pool.tradition,row.tradition);
 assert.equal(pool.spellDC,19);
 assert.equal(pool.spells[0].publishedSpellSourceId,row.spellId);
 assert.equal(pool.spells[0].rank,1);
 assert.equal(pool.spells[0].innateUsesPerDay,1);
 assert.equal(rankedAncestryInnateCasters([root],4,2,2).length,0);
 assert.equal(rankedAncestryInnateCasters([{...root,publishedFeatSourceId:undefined}],5,2,2).length,0);
}
const android={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Android',heritageName:'Artisan Android',attachCompanion:false}),level:5};
const androidSlot=advancementFeatSlots(android.className,5)!.findIndex(s=>s.kind==='ancestry');
const targeting=acquireAdvancementFeat(android,{slotIndex:androidSlot,sourceId:'feats:ThqMksZRxNB18ivs'});
assert.ok(targeting.ok,targeting.ok?'':targeting.reason);
if(targeting.ok){
 const pc=targeting.character;
 const index=pc.spellcasters.findIndex(sc=>sc.name==='Advanced Targeting System (Innate)');
 assert.ok(index>=0);
 const spell=pc.spellcasters[index].spells[0];
 const key=innateResourceKey(index,spell.id);
 const option=buildCastOptions(pc).find(o=>o.key===key);
 assert.ok(option?.usable);
 assert.equal(option.remaining,1);
 const exhausted=buildCastOptions({...pc,daily:{...pc.daily,innateUsed:{[key]:1}}}).find(o=>o.key===key);
 assert.equal(exhausted?.remaining,0);
 assert.equal(exhausted?.usable,false);
}
console.log('Ranked ancestry innate acquisition and daily resource admission passed');

import {projectOwnedAncestryVision} from '../src/lib/ancestryFeatSlots';
const eye={...classifyImportedFeat('Nightvision Adaptation','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(projectOwnedAncestryVision('Android','Artisan Android',[eye],1,'normal'),'darkvision');
assert.equal(projectOwnedAncestryVision('Android','Artisan Android',[{...eye,publishedFeatSourceId:undefined,sourceLink:undefined}],1,'normal'),'normal');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[eye],1,'normal'),'normal');
const gloom={...classifyImportedFeat('Gloomseer','Ancestry',1),slot:'Ancestry Feat 1'};
const dark={...classifyImportedFeat('Darkseer','Ancestry',5),slot:'Ancestry Feat 5'};
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[gloom,dark],4,'normal'),'low-light');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[gloom,dark],5,'normal'),'darkvision');
assert.equal(projectOwnedAncestryVision('Human','Versatile Human',[dark],5,'normal'),'normal');

for(const [feat,at7,at11] of [['Labyrinthine Echoes',2,2],['Fey Disguise',2,4]] as const){
 const root={...classifyImportedFeat(feat,'Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(rankedAncestryInnateCasters([root],7,2,2)[0]?.spells[0].rank,at7,feat);
 assert.equal(rankedAncestryInnateCasters([root],11,2,2)[0]?.spells[0].rank,at11,feat);
}

import {ancestryFeatWeapons} from '../src/lib/ancestryFeatEffects';
import type {Combatant} from '../src/types/pf2e';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
const rangedMods={str:2,dex:3,con:1,int:0,wis:0,cha:0};
import {ancestryCriticalPersistent,ancestryStrikeSuppressesSpecialization} from '../src/lib/ancestryRangedStrikes';
import {rangedStrikeLimitFt} from '../src/lib/rules/combat/weaponRange';
import {criticalSpecializationSupported} from '../src/lib/rules/integration/criticalSpecialization';
for(const [name,ancestry,heritage,level,range,type] of [
 ['Energy Beam','Automaton','Mage Automaton',1,20,'fire'],
 ['Venom Spit','Nagaji','Hooded Nagaji',5,10,'poison'],
] as const){
 const root={...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level};
 const [weapon]=ancestryFeatWeapons([root],level,rangedMods,2,0,false,ancestry,heritage);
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
 assert.equal(ancestryFeatWeapons([root],level,rangedMods,2,0,false,'Human','Versatile Human').length,0);
}
const sparkRoot={...classifyImportedFeat("Sprite's Spark",'Ancestry',1),slot:'Ancestry Feat 1'};
for(const [heritage,type] of [['Dijiang','spirit'],['Draxie Sprite','mental'],['Melixie Sprite','poison'],['Nyktera Sprite','sonic'],['Veredram Sprite','piercing'],['Firefly Sprite','fire']] as const){
 const [weapon]=ancestryFeatWeapons([sparkRoot],1,rangedMods,2,0,false,'Sprite',heritage);
 assert.equal(weapon.damageType,type);
 assert.equal(weapon.group,'sling');
 assert.equal(rangedStrikeLimitFt(weapon,20),20);
}
const foxRoot={...classifyImportedFeat('Foxfire','Ancestry',1),slot:'Ancestry Feat 1'};
assert.equal(ancestryFeatWeapons([foxRoot],1,rangedMods,2,0,false,'Kitsune','Earthly Wilds Kitsune').length,0);
for(const type of ['fire','electricity'] as const){
 const [weapon]=ancestryFeatWeapons([foxRoot],1,rangedMods,2,0,false,'Kitsune','Earthly Wilds Kitsune',{foxfireDamage:type});
 assert.equal(weapon.damageType,type);
 assert.ok(weapon.traits.includes('magical'));
 assert.equal(rangedStrikeLimitFt(weapon,20),20);
}
assert.equal(ancestryFeatWeapons([foxRoot],1,rangedMods,2,0,false,'Kitsune','Frozen Wind Kitsune')[0]?.damageType,'cold');
