import assert from 'node:assert/strict';
import {ancestryIdentity,ancestrySourceFacts,classSourceFacts,heritageSourceFacts,classFeatureAcquisitionLevel} from '../src/lib/characterSourceFacts';
import {defaultAncestrySize} from '../src/lib/rules/combat/gridGeometry';
import {getClassHpPerLevel,getClassWeaponRank,getClassProgressionProfile,computeSneakAttack} from '../src/lib/pf2eClassProgression';
import {mainClassPreparationAccess,legacyPreparationAccess} from '../src/lib/rules/spellcasting/preparationAccess';

assert.equal(defaultAncestrySize('Gremlin'),'Tiny');
assert.equal(defaultAncestrySize('Dragonet'),'Tiny');
assert.equal(defaultAncestrySize('Jotunborn'),'Large');
assert.equal(defaultAncestrySize('Kashrishi'),'Small');
assert.equal(defaultAncestrySize('Tanuki'),'Small');
assert.equal(defaultAncestrySize('Ysoki'),'Small');
assert.equal(defaultAncestrySize('Grippli'),'Small');
assert.equal(defaultAncestrySize('Not a goblin'),'Medium');
assert.equal(defaultAncestrySize('Awakened Animal (Tiny)'),'Tiny');
const dragonet=ancestrySourceFacts('Dragonet')!;
assert.equal(ancestrySourceFacts('Renamed creature',dragonet.id)?.size,'tiny');
assert.equal(ancestrySourceFacts('Dragonet','bad-id'),undefined);
// Persisted and partial check actors may predate mandatory identity fields.
for(const missing of [undefined,null,'','   ',42] as unknown as string[]){
 assert.equal(ancestryIdentity(missing),'');
 assert.equal(ancestrySourceFacts(missing),undefined);
 assert.equal(classSourceFacts(missing),undefined);
 assert.equal(heritageSourceFacts('Human',missing),undefined);
 assert.equal(heritageSourceFacts(missing,'Cavern Elf'),undefined);
 assert.equal(ancestrySourceFacts(missing,dragonet.id)?.size,'tiny');
}

assert.equal(getClassHpPerLevel('Guardian'),12);
assert.equal(getClassHpPerLevel('Wizard'),6);
assert.equal(getClassHpPerLevel('Wizard Dedication'),8);
assert.equal(getClassHpPerLevel('Fake Barbarian'),8);
assert.equal(getClassProgressionProfile('Fighter').startProf.weapon,4);
assert.notEqual(getClassProgressionProfile('Fake Fighter').startProf.weapon,4);
assert.equal(computeSneakAttack('Rogue Dedication',[],1).dice,0);
assert.equal(computeSneakAttack('Rogue',[],1).dice,1);
assert.equal(getClassWeaponRank('Fighter',1,'advanced','sword'),2);
assert.equal(getClassWeaponRank('Fighter',5,'martial','sword','sword'),6);
assert.equal(getClassWeaponRank('Wizard',1,'martial','sword'),0);
assert.equal(getClassWeaponRank('Bard',1,'martial','sword'),2);
assert.equal(getClassWeaponRank('Summoner',5,'simple','sword'),2);
assert.equal(getClassWeaponRank('Summoner',11,'simple','sword'),4);
assert.equal(classSourceFacts('Renamed class',classSourceFacts('Fighter')!.id)?.hp,10);

assert.equal(mainClassPreparationAccess('Cleric','divine'),'tradition');
assert.equal(mainClassPreparationAccess('Druid','primal'),'tradition');
assert.equal(mainClassPreparationAccess('Wizard','arcane'),'known');
assert.equal(mainClassPreparationAccess('Cleric','arcane'),'known');
const cleric={name:'Divine Prepared Spells',tradition:'divine',castingType:'prepared'} as const;
assert.equal(legacyPreparationAccess(cleric,'Cleric'),'tradition');
assert.equal(legacyPreparationAccess({...cleric,name:'Cleric (Divine)'},'Cleric'),'tradition');
assert.equal(legacyPreparationAccess({...cleric,name:'Witch Dedication (Divine)'},'Cleric'),'known');
assert.equal(legacyPreparationAccess({...cleric,name:'Custom Divine Spells'},'Cleric'),'known');
assert.equal(legacyPreparationAccess({...cleric,name:'Cleric'},'Fighter'),'known');
assert.equal(legacyPreparationAccess({...cleric,castingType:'spontaneous'},'Cleric'),'known');
console.log('Character source facts regressions passed');

import {matchesAncestryFeat,resolveAncestryVision,ancestryStartingLanguages,ancestryLanguagePlan} from '../src/lib/ancestryFeatSlots';
import {importFeats} from '../src/lib/pathbuilder/feats';
assert.equal(heritageSourceFacts('Human','Cavern Elf'),undefined);
assert.equal(heritageSourceFacts('Elf','Cavern Elf')?.ancestry,'elf');
assert.equal(heritageSourceFacts('Human','Aiuvarin (Half-Elf)')?.ancestry,null);
assert.equal(matchesAncestryFeat(['elf'],'Human','Aiuvarin (Half-Elf)'),true);
assert.equal(matchesAncestryFeat(['orc'],'Human','Dromaar (Half-Orc)'),true);
assert.equal(matchesAncestryFeat(['elf'],'Human','Cavern Elf'),false);
assert.equal(matchesAncestryFeat(['hungerseed'],'Human','Hungerseed'),true);
assert.equal(matchesAncestryFeat(['nephilim'],'Dwarf','Nephilim'),true);
assert.equal(resolveAncestryVision('Elf','Changeling'),'darkvision');
assert.equal(resolveAncestryVision('Human','Changeling'),'low-light');
assert.equal(resolveAncestryVision('Human','Cavern Elf'),'normal');
assert.equal(resolveAncestryVision('Elf','Cavern Elf'),'darkvision');
assert.equal(classFeatureAcquisitionLevel('Fighter','Fighter Weapon Mastery'),5);
assert.equal(classFeatureAcquisitionLevel('Wizard','Weapon Specialization'),13);
assert.equal(classFeatureAcquisitionLevel('Rogue','Weapon Specialization'),7);
assert.equal(classFeatureAcquisitionLevel('Wizard','Fake Weapon Mastery'),undefined);
const sliced=importFeats({build:{class:'Fighter',specials:['Fighter Weapon Mastery','Bravery','Custom Mastery']},level:5,isSlicedDown:true});
assert.ok(sliced.specials.includes('Fighter Weapon Mastery'));
assert.ok(sliced.specials.includes('Custom Mastery'));
assert.ok(sliced.report.warnings.some(w=>w.includes('Custom Mastery')));
const lower=importFeats({build:{class:'Fighter',specials:['Fighter Weapon Mastery','Bravery']},level:2,isSlicedDown:true});
assert.deepEqual(lower.specials,[]);

assert.deepEqual(ancestryStartingLanguages('Anadi'),['Anadi','Mwangi']);
assert.deepEqual(ancestryStartingLanguages('Gremlin'),['Common','Fey']);
assert.ok(ancestryLanguagePlan('Gremlin','',1,['Aklo']).languages.includes('Aklo'));
assert.equal(ancestryLanguagePlan('Human','',0).maximum,1);
assert.equal(ancestryLanguagePlan('Halfling','Nomadic Halfling',1).maximum,3);
assert.equal(ancestryLanguagePlan('Elf','Nomadic Halfling',1).maximum,1);

import {classAdvancementEntitlements} from '../src/lib/characterSourceFacts';
assert.deepEqual(classAdvancementEntitlements('Fighter',2),{featSlots:[{kind:'class'},{kind:'skill'}],skillIncreases:[]});
assert.deepEqual(classAdvancementEntitlements('Wizard',3),{featSlots:[{kind:'general'}],skillIncreases:[{}]});
assert.deepEqual(classAdvancementEntitlements('Rogue',3),{featSlots:[{kind:'skill'},{kind:'general'}],skillIncreases:[{}]});
assert.deepEqual(classAdvancementEntitlements('Investigator',3),{featSlots:[{kind:'skill',restriction:'skillful-lessons'},{kind:'general'}],skillIncreases:[{}]});
assert.deepEqual(classAdvancementEntitlements('Investigator',4),{featSlots:[{kind:'class'},{kind:'skill'}],skillIncreases:[{}]});
for(const level of [3,7,15]){
 const entitlement=classAdvancementEntitlements('Swashbuckler',level)!;
 assert.ok(entitlement.featSlots.some(s=>s.kind==='skill'&&s.restriction==='stylish-tricks'));
 assert.deepEqual(entitlement.skillIncreases,[{},{restriction:'stylish-tricks'}]);
}
assert.deepEqual(classAdvancementEntitlements('Swashbuckler',5),{featSlots:[{kind:'ancestry'}],skillIncreases:[{}]});
assert.equal(classAdvancementEntitlements('Unknown Class',2),undefined);
assert.equal(classAdvancementEntitlements('Fighter',21),undefined);

import {classLevelFeatureRequirements} from '../src/lib/characterSourceFacts';
const braveryGrant=classLevelFeatureRequirements('Fighter',3)?.find(g=>g.name==='Bravery');
assert.equal(braveryGrant?.sourceId,'class-features:GJKJafDGuX4BeAeN');
assert.deepEqual(braveryGrant?.choices,[]);
assert.deepEqual(braveryGrant?.grants,[]);
const masteryGrant=classLevelFeatureRequirements('Fighter',5)?.find(g=>g.name==='Fighter Weapon Mastery');
assert.equal(masteryGrant?.sourceId,'class-features:gApJtAdNb9ST4Ms9');
assert.equal(masteryGrant?.choices[0].flag,'fighterWeaponMastery');
assert.equal(classLevelFeatureRequirements('Fighter',4)?.some(g=>g.name==='Fighter Weapon Mastery'),false);
const doctrine=classLevelFeatureRequirements('Cleric',3)?.find(g=>g.name==='Second Doctrine');
assert.equal(doctrine?.sourceId,'class-features:OnfrrwCfDFCFw0tc');
assert.equal(doctrine?.grants[0].uuid,'{actor|flags.system.cleric.secondDoctrine}');
assert.equal(classLevelFeatureRequirements('Wizard',3)?.some(g=>g.name==='Bravery'),false);
assert.equal(classLevelFeatureRequirements('Unknown',3),undefined);

import {classSubclassGrantTargets} from '../src/lib/characterSourceFacts';
const secondDoctrine='class-features:OnfrrwCfDFCFw0tc';
assert.equal(classSubclassGrantTargets('Cleric','Cloistered Cleric',3,secondDoctrine)?.[0]?.childId,'class-features:sa7BWfnyCswAvBVa');
assert.equal(classSubclassGrantTargets('Cleric','Warpriest',3,secondDoctrine)?.[0]?.childId,'class-features:D34mPo29r1J3DPaX');
assert.equal(classSubclassGrantTargets('Cleric','Unknown',3,secondDoctrine),undefined);
assert.equal(classSubclassGrantTargets('Cleric','Warpriest',4,secondDoctrine),undefined);
assert.equal(classSubclassGrantTargets('Rogue','Warpriest',3,secondDoctrine),undefined);
assert.equal(classSubclassGrantTargets('Cleric','Warpriest',7,'class-features:gxNxfN9OBlQ1icus')?.[0]?.childId,'class-features:Zp81uTBItG1xlH4O');

{
 const discovery='class-features:IxxPEahbqXwIXum7';
 const fields=[
  ['Bomber','class-features:8QAFgy9U8PxEa7Dw'],
  ['Chirurgeon','class-features:qC0Iz6SlG2i9gv6g'],
  ['Mutagenist','class-features:V4Jt7eDnJBLv5bDj'],
  ['Toxicologist','class-features:6zo2PJGYoig7nFpR'],
 ] as const;
 for(const [field,id] of fields){
  const target=classSubclassGrantTargets('Alchemist',field,5,discovery);
  assert.equal(target?.length,1);
  assert.equal(target?.[0]?.childId,id);
  assert.equal(target?.[0]?.childLevel,5);
  assert.equal(classSubclassGrantTargets('Alchemist',field,4,discovery),undefined);
  assert.equal(classSubclassGrantTargets('Cleric',field,5,discovery),undefined);
 }
 assert.equal(classSubclassGrantTargets('Alchemist','Unknown',5,discovery),undefined);
 assert.equal(classSubclassGrantTargets('Alchemist','Warpriest',5,discovery),undefined);
}
