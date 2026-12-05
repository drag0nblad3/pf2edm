import assert from 'node:assert/strict';
import {ARCHIVE_ANCESTRIES,ARCHIVE_HERITAGES,archiveAncestry} from '../src/data/characterBuilder/ancestryArchive';
import {BUILDER_ANCESTRIES} from '../src/data/characterBuilder/ancestries';
import {ancestryStartingLanguages,ancestryLanguagePlan,resolveAncestryVision,matchesAncestryFeat} from '../src/lib/ancestryFeatSlots';
import {defaultAncestrySize} from '../src/lib/rules/combat/gridGeometry';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
assert.equal(BUILDER_ANCESTRIES.length,ARCHIVE_ANCESTRIES.length);
assert.equal(BUILDER_ANCESTRIES[0].name,'Human');
assert.equal(BUILDER_ANCESTRIES[0].heritages[0].name,'Versatile Human');
for(const source of ARCHIVE_ANCESTRIES){
 const builder=BUILDER_ANCESTRIES.find(x=>x.sourceId===source.id)!;
 assert.ok(builder);assert.equal(builder.hp,source.hp);assert.equal(builder.speedFt,source.speedFt);assert.equal(builder.freeBoosts,source.freeBoosts);assert.deepEqual(builder.fixedBoosts,source.fixedBoosts);assert.equal(builder.flaw,source.flaw);
 assert.equal(defaultAncestrySize(source.name),source.size);assert.equal(resolveAncestryVision(source.name,''),source.vision);assert.deepEqual(ancestryStartingLanguages(source.name),source.languages);
 for(const h of ARCHIVE_HERITAGES.filter(h=>h.ancestry===source.name||h.ancestry===null))assert.ok(builder.heritages.some(x=>x.sourceId===h.id),source.name+' / '+h.name);
 for(const h of builder.heritages.filter(h=>h.sourceId)){const raw=ARCHIVE_HERITAGES.find(x=>x.id===h.sourceId)!;assert.ok(raw.ancestry===null||raw.ancestry===source.name);}
 assert.equal(new Set(builder.heritages.map(h=>h.name)).size,builder.heritages.length);
 const picks=(['str','dex','con','int','wis','cha'] as const).filter(k=>!source.fixedBoosts.includes(k)).slice(0,source.freeBoosts);
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:source.name,heritageName:builder.heritages[0].name,ancestryFreeBoosts:picks,selectedFeats:[]});
 assert.deepEqual(sheet.ancestryTraits,source.traits);assert.ok(sheet.ancestryManualReview?.every(n=>!sheet.specials.includes(n)));assert.equal(sheet.ancestry,source.name);assert.equal(sheet.size,archiveHeritageSize(source.name,builder.heritages[0].name)??source.size);assert.equal(sheet.heritage,builder.heritages[0].name);assert.ok(Number.isFinite(sheet.maxHp));assert.ok(sheet.languages.includes(source.languages[0]));
}
assert.equal(archiveAncestry('Gnoll')?.name,'Kholo');assert.equal(defaultAncestrySize('Jotunborn'),'Large');assert.equal(defaultAncestrySize('Dragonet'),'Tiny');assert.equal(defaultAncestrySize('Kashrishi'),'Small');
assert.ok(ancestryLanguagePlan('Tengu','',2).options.length>0);
assert.equal(matchesAncestryFeat(['dragonblood'],'Tengu','Dragonblood'),true);
assert.equal(matchesAncestryFeat(['elf'],'Tengu','Cavern Elf'),false);
console.log('All archive ancestry base projections and builder probes passed');

import {heritageNaturalWeapons} from '../src/lib/ancestryHeritageRules';
import rows from '../src/data/characterBuilder/ancestryNaturalStrikes.json';
const mods={str:1,dex:4,con:0,int:0,wis:0,cha:0};
for(const row of rows){
 const ancestry=row.ancestry??'Human',heritage=row.heritage??'';
 const weapons=heritageNaturalWeapons(ancestry,heritage,1,mods,2,0,true);
 const weapon=weapons.find(w=>w.id==='ancestry-heritage-'+row.id)!;
 assert.ok(weapon,row.sourceId);assert.equal(weapon.damageDie,row.die);assert.equal(weapon.damageType,row.type);assert.equal(weapon.group,row.group);assert.equal(weapon.attackHands,0);assert.ok(weapon.traits.includes('unarmed'));
 const ranged=!!('range' in row&&row.range);const finesse=row.traits.includes('finesse');
 assert.equal(weapon.attackBonus,(ranged||finesse?4:1)+3);assert.equal(weapon.damageBonus,ranged?0:finesse?4:1);
 if(row.ancestry)assert.ok(!heritageNaturalWeapons('Human',heritage,1,mods,2,0).some(w=>w.id===weapon.id));
}
assert.ok(!heritageNaturalWeapons('Nagaji','Sacred Nagaji',1,mods,2,0).some(w=>w.name==='Fangs'));
assert.ok(heritageNaturalWeapons('Nagaji','Sacred Nagaji',1,mods,2,0).some(w=>w.name==='Tail'));
assert.ok(!heritageNaturalWeapons('Anadi','',1,mods,2,0).some(w=>w.name==='Fangs'));
assert.ok(!heritageNaturalWeapons('Human','Beastkin',1,mods,2,0).some(w=>w.name==='Jaws'));
console.log('Reviewed ancestry natural Strike rules passed');

import {HERITAGE_PASSIVES,archiveHeritageSize,archiveHeritageLandSpeed} from '../src/data/characterBuilder/ancestryArchive';
import {ancestryHeritageResistances,heritageAncestryHp,fixedHeritageSkills,fixedHeritageFeats,replaceableHeritageSkills} from '../src/lib/ancestryHeritageRules';
import {ancestryTrainingPlan} from '../src/lib/ancestryFeatEffects';
import {projectHeritageDiehard} from '../src/lib/rules/integration/ancestryAuthority';
for(const row of HERITAGE_PASSIVES){
 const a=row.ancestry??'Human',h=row.heritage;
 if(row.size)assert.equal(archiveHeritageSize(a,h),row.size);
 if(row.landSpeed)assert.equal(archiveHeritageLandSpeed(a,h,25),row.landSpeed);
 if(row.hp)assert.equal(heritageAncestryHp(a,h,6),row.hp.value);
 if(row.skills)assert.deepEqual(fixedHeritageSkills(a,h),row.skills.map(x=>x.skill));
 if(row.feats)assert.deepEqual(fixedHeritageFeats(a,h),row.feats);
 if(row.resistances)assert.deepEqual(ancestryHeritageResistances({ancestry:a,heritage:h,level:8}),row.resistances.map(x=>({type:x.type,value:typeof x.value==='number'?x.value:4})));
 if(row.ancestry&&row.ancestry!=='Human')assert.equal(archiveHeritageSize('Human',h),undefined);
}
assert.equal(ancestryTrainingPlan(['athletics'],fixedHeritageSkills('Android','Laborer Android'),[],replaceableHeritageSkills('Android','Laborer Android')).replacements,1);
assert.equal(ancestryTrainingPlan(['survival'],fixedHeritageSkills('Orc','Winter Orc'),[],replaceableHeritageSkills('Orc','Winter Orc')).replacements,0);
assert.equal(projectHeritageDiehard({id:'s',ancestry:'Skeleton',heritage:'Sturdy Skeleton',level:1})?.sourceId,'heritages:P8Rl3dUsq8AzXLHC');
assert.equal(projectHeritageDiehard({id:'s',ancestry:'Human',heritage:'Sturdy Skeleton',level:1}),undefined);
const horns=heritageNaturalWeapons('Minotaur','Littlehorn Minotaur',1,mods,2,0).find(w=>w.name==='Horns')!;
assert.equal(horns.damageDie,6);assert.ok(horns.traits.includes('agile'));
console.log('Structured heritage passive projections passed');
