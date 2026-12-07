import {versatileActorTraits,versatileHeritageAllowed} from '../src/data/characterBuilder/versatileHeritages';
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
 assert.equal(defaultAncestrySize(source.name),source.size);assert.equal(resolveAncestryVision(source.name,''),source.vision);assert.deepEqual([...ancestryStartingLanguages(source.name)].sort(),[...source.languages].sort(),source.name+" languages (main lists Common first)");
 for(const h of ARCHIVE_HERITAGES.filter(h=>h.ancestry===source.name||h.ancestry===null&&versatileHeritageAllowed(source.name,h.name)))assert.ok(builder.heritages.some(x=>x.sourceId===h.id),source.name+' / '+h.name);
 for(const h of builder.heritages.filter(h=>h.sourceId)){const raw=ARCHIVE_HERITAGES.find(x=>x.id===h.sourceId)!;assert.ok(raw.ancestry===null||raw.ancestry===source.name);}
 assert.equal(new Set(builder.heritages.map(h=>h.name)).size,builder.heritages.length);
 const picks=(['str','dex','con','int','wis','cha'] as const).filter(k=>!source.fixedBoosts.includes(k)).slice(0,source.freeBoosts);
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:source.name,heritageName:builder.heritages[0].name,ancestryFreeBoosts:picks,selectedFeats:[]});
 assert.deepEqual(sheet.ancestryTraits,versatileActorTraits(source.name,builder.heritages[0].name,source.traits));assert.ok(sheet.ancestryManualReview?.every(n=>!sheet.specials.includes(n)));assert.equal(sheet.ancestry,source.name);assert.equal(sheet.size,archiveHeritageSize(source.name,builder.heritages[0].name)??source.size);assert.equal(sheet.heritage,builder.heritages[0].name);assert.ok(Number.isFinite(sheet.maxHp));assert.ok(sheet.languages.includes(source.languages[0]));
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

import {heritageSaveModifiers,heritageSaveDegree,ancestryFallingDamage,heritageAthleticsModifiers,heritageAthleticsDegree,heritageInnateCaster,resolveHeritageMagic} from '../src/lib/ancestryHeritageRules';
const actor=(playerAncestry:string,playerHeritage:string)=>({side:'pc' as const,sourceCharacterId:'reviewed-owner',playerAncestry,playerHeritage,hasCatFall:false,skillRanks:{}});
for(const [a,h,traits,value] of [
 ['Tripkee','Thickskin Tripkee',['poison'],1],
 ['Nagaji','Venomshield Nagaji',['poison'],1],
 ['Nymph','Dryad Nymph',['disease'],1],
 ['Ratfolk','Sewer Rat',['disease'],1],
 ['Fleshwarp','Created Fleshwarp',['disease'],2],
 ['Vanara','Wajaghand Vanara',['emotion'],1],
 ['Tanuki','Even-Tempered Tanuki',['emotion'],1],
 ['Faun','Dreaming Faun',['sleep'],2],
 ['Leshy','Chrysanthemum Leshy',['poison'],1],
] as const){
 const pc=actor(a,h);
 assert.equal(heritageSaveModifiers(pc,traits,'fortitude')[0]?.value,value);
 assert.equal(heritageSaveModifiers(pc,['fire'],'fortitude').length,0);
 assert.equal(heritageSaveModifiers(actor('Human',h),traits,'fortitude').length,0);
 assert.equal(heritageSaveModifiers({...pc,masterCombatantId:'other'},traits,'fortitude').length,0);
}
assert.equal(heritageSaveModifiers(actor('Goblin','Dokkaebi Goblin'),['illusion'],'will')[0]?.value,1);
assert.equal(heritageSaveModifiers(actor('Goblin','Dokkaebi Goblin'),['illusion'],'reflex').length,0);
assert.equal(heritageSaveModifiers(actor('Centaur','Ponygait Centaur'),[],'reflex')[0]?.value,1);
assert.equal(heritageSaveModifiers(actor('Centaur','Ponygait Centaur'),[],'will').length,0);
assert.equal(heritageSaveDegree(actor('Tanuki','Even-Tempered Tanuki'),'failure',['emotion']),'criticalFailure');
assert.equal(heritageSaveDegree(actor('Tanuki','Even-Tempered Tanuki'),'success',['emotion']),'criticalSuccess');
assert.equal(heritageSaveDegree(actor('Vanara','Wajaghand Vanara'),'success',['emotion']),'criticalSuccess');
assert.equal(heritageSaveDegree(actor('Ratfolk','Sewer Rat'),'success',['poison']),'criticalSuccess');
for(const [a,h] of [['Surki','Elytron Surki'],['Poppet','Stuffed Poppet'],['Awakened Animal','Flying Animal'],['Tengu','Skyborn Tengu']]){
 assert.equal(ancestryFallingDamage(actor(a,h),60),0);
 assert.ok(ancestryFallingDamage(actor('Human',h),60)>0);
}
assert.equal(heritageAthleticsModifiers(actor('Goblin','Tailed Goblin'),'climb')[0]?.value,2);
assert.equal(heritageAthleticsModifiers(actor('Goblin','Tailed Goblin'),'swim').length,0);
assert.equal(heritageAthleticsDegree(actor('Lizardfolk','Cliffscale Lizardfolk'),'climb','success'),'criticalSuccess');
assert.equal(heritageAthleticsDegree(actor('Lizardfolk','Cliffscale Lizardfolk'),'swim','success'),'success');
for(const [a,h,tradition,spell] of [['Goblin','Dokkaebi Goblin','occult','Figment'],['Kholo','Witch Kholo','occult','Figment'],['Goloma','Vigilant Goloma','arcane','Detect Magic']] as const){
 const profile=heritageInnateCaster(a,h,undefined,1,3,2);
 assert.equal(profile?.tradition,tradition);assert.equal(profile?.spells[0]?.name,spell);
 assert.equal(heritageInnateCaster('Human',h,undefined,1,3,2),undefined);
}
assert.equal(resolveHeritageMagic('Shisk','Spellkeeper Shisk').complete,false);
assert.equal(resolveHeritageMagic('Automaton','Mage Automaton',{cantrip:'Detect Magic'}).complete,true);
console.log('Expanded heritage scoped saves, falling, climbing and innate acquisition passed');

import {ancestryFeatWeapons,ancestryFeatInnateCasters,versatileFeatSaveModifiers,ancestryFeatSaveDegree,ancestryFeatBonusGrants} from '../src/lib/ancestryFeatEffects';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {nativeBuilderSpeedBonus} from '../src/lib/rules/integration/reviewedDerivedSpeed';
import {vitalSpellMode} from '../src/lib/spellEffects';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
const owned=(name:string)=>({...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'});
assert.ok(versatileActorTraits('Human','Aiuvarin (Half-Elf)',['humanoid','human']).includes('elf'));
assert.ok(versatileActorTraits('Human','Dromaar (Half-Orc)',['humanoid','human']).includes('orc'));
assert.ok(versatileActorTraits('Human','Nephilim',['humanoid','human']).includes('nephilim'));
assert.equal(versatileHeritageAllowed('Skeleton','Beastkin'),false);
assert.equal(matchesAncestryFeat(['beastkin'],'Skeleton','Beastkin'),false);
assert.equal(matchesAncestryFeat(['geniekin'],'Human','Talos'),true);
assert.equal(resolveAncestryVision('Human','Changeling',["Hag's Sight"]),'darkvision');
assert.equal(resolveAncestryVision('Human','Dhampir',['Eyes of Night']),'darkvision');
assert.equal(resolveAncestryVision('Human','Nephilim',['Nephilim Eyes']),'darkvision');
assert.equal(resolveAncestryVision('Human','Duskwalker',['Gravesight']),'darkvision');
assert.equal(resolveAncestryVision('Human','Dragonblood',['Draconic Sight']),'low-light');
assert.equal(resolveAncestryVision('Elf','Dragonblood',['Draconic Sight']),'darkvision');
assert.ok(ancestryLanguagePlan('Halfling','Dragonblood',1,['Draconic']).selected.includes('Draconic'));
assert.equal(heritageSaveDegree(actor('Human','Dragonblood'),'success',['fear']),'criticalSuccess');
assert.equal(heritageSaveDegree(actor('Human','Dragonblood'),'success',['emotion']),'success');
assert.equal(ancestryFeatWeapons([owned('Hag Claws')],1,mods,2,0,false,'Human','Changeling')[0]?.damageDie,4);
assert.equal(ancestryFeatWeapons([owned('Hag Claws')],1,mods,2,0,false,'Human','Dhampir').length,0);
assert.deepEqual(ancestryFeatWeapons([owned('Slag May')],1,mods,2,0,false,'Human','Changeling')[0]?.damageSourceInventory?.materials,['cold-iron']);
assert.equal(ancestryFeatWeapons([owned('Fangs')],1,mods,2,0,false,'Human','Dhampir')[0]?.damageDie,6);
assert.equal(ancestryFeatWeapons([owned('Smashing Tail')],1,mods,2,0,false,'Human','Nephilim')[0]?.damageType,'bludgeoning');
assert.equal(ancestryFeatInnateCasters([owned('Virga May')],'Human','Changeling',undefined,undefined,1,3,2)[0]?.spells[0]?.name,'Electric Arc');
assert.equal(ancestryFeatInnateCasters([owned('Moon May')],'Human','Changeling',undefined,undefined,1,3,2)[0]?.spells[0]?.name,'Guidance');
assert.equal(ancestryFeatBonusGrants([owned('Vestigial Wings')]).length,2);
assert.equal(nativeBuilderSpeedBonus([owned('Nimble Hooves'),owned('Nimble Elf')]),5);
const neph={...actor('Human','Nephilim'),level:1,feats:[owned('Lawbringer')]};
assert.equal(versatileFeatSaveModifiers(neph,'will',['emotion'])[0]?.value,1);
assert.equal(ancestryFeatSaveDegree(neph,'success',['emotion']),'criticalSuccess');
assert.equal(versatileFeatSaveModifiers({...neph,playerHeritage:'Dhampir'},'will',['emotion']).length,0);
const draft={...createRecommendedDraft('Fighter',1),heritageName:'Dhampir',selectedFeats:[]};
const dhampir=buildCharacterSheetFromDraft(draft);
const encounter={id:'dhampir-test',title:'Dhampir',subtitle:'Fixture',description:'Fixture',severity:'Low' as const,xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright' as const,enemies:[]};
const vampire=initializeEncounterWithExploration([dhampir],encounter,[]).combatants[0];
assert.equal(vampire.voidHealing,true);assert.ok(vampire.traits?.includes('dhampir'));assert.ok(!vampire.traits?.includes('undead'));
assert.equal(vitalSpellMode('heal',vampire,true),'damage');assert.equal(vitalSpellMode('harm',vampire,true),'heal');
console.log('Versatile heritage acquisition, traits, scoped effects, and void healing routing passed');

import {resolveVersatileChoices,draconicResistance,allowedExemplars} from '../src/lib/versatileHeritageChoices';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
const dragonFeats=[owned('Draconic Resistance')];
assert.ok(resolveVersatileChoices('Dragonblood',dragonFeats,{}).issues.length);
assert.equal(draconicResistance('Dragonblood',dragonFeats,{exemplar:'cinder'},5)?.value,2);
assert.deepEqual(draconicResistance('Dragonblood',dragonFeats,{exemplar:'cinder'},5,['dragon']),{type:'fire',value:4});
assert.equal(draconicResistance('Dragonblood',dragonFeats,{exemplar:'adamantine'},5),undefined);
assert.equal(draconicResistance('Dragonblood',dragonFeats,{exemplar:'adamantine',resistance:'cold'},5)?.type,'cold');
assert.ok(allowedExemplars([owned('Arcane Dragonblood')]).every(e=>e.tradition==='arcane'));
assert.equal(draconicResistance('Nephilim',dragonFeats,{exemplar:'cinder'},5),undefined);
assert.equal(ancestryFeatWeapons([owned('Draconic Aspect')],1,mods,2,0,false,'Human','Dragonblood',{draconicAspect:'Tail'})[0]?.damageDie,6);
assert.equal(ancestryFeatWeapons([owned('Bestial Manifestation')],1,mods,2,0,false,'Human','Nephilim',{bestialManifestation:'Hoof'})[0]?.damageType,'bludgeoning');
assert.equal(ancestryFeatWeapons([owned('Draconic Aspect')],1,mods,2,0,false,'Human','Dragonblood',{}).length,0);
const ghostActor={...actor('Human','Duskwalker'),conditions:[],level:1,feats:[owned('Ghost Hunter')]};
const claw=ancestryFeatWeapons([owned('Hag Claws')],1,mods,2,0,false,'Human','Changeling')[0];
assert.equal(strikeDamageSource(ghostActor,claw,{targetTraits:['incorporeal'],magicalLight:false})?.magical,true);
assert.equal(strikeDamageSource(ghostActor,{...claw,potency:1},{targetTraits:['incorporeal']})?.ghostTouch,true);
assert.equal(strikeDamageSource(ghostActor,claw,{targetTraits:['humanoid'],magicalLight:false})?.magical,false);
console.log('Versatile choice acquisition and target-aware damage source passed');

import {dragonbloodBreathSpec,planDragonbloodBreath,spendDragonbloodBreath,canDragonbloodBreath} from '../src/lib/rules/integration/dragonbloodBreath';
const breathActor={...vampire,playerHeritage:'Dragonblood',voidHealing:false,versatileChoices:{exemplar:'cinder'},feats:[owned('Breath of the Dragon (Dragonblood)')],classDC:18,spellcasters:[],actionsRemaining:3,x:1,y:1,conditions:[]};
const breathAlly={...vampire,id:'ally',x:2,y:1};
const breathEnemy={...vampire,id:'enemy',side:'enemy' as const,x:3,y:1};
const breathState=[breathActor,breathAlly,breathEnemy];
const breath=planDragonbloodBreath(breathState,breathActor.id,breathActor.id,1,{x:4,y:1},encounter,new Map());
assert.ok(breath);assert.equal(breath.spec.dc,18);assert.equal(breath.spec.damageType,'fire');assert.equal(breath.spec.dice,1);
assert.ok(breath.targets.some(t=>t.id==='ally'));assert.ok(breath.targets.some(t=>t.id==='enemy'));assert.ok(!breath.targets.some(t=>t.id===breathActor.id));
const afterBreath=spendDragonbloodBreath(breathState,breath,1,3)[0];assert.equal(afterBreath.actionsRemaining,1);assert.equal(afterBreath.abilityResources?.entries[0].readyRound,4);
assert.equal(breathState[0].abilityResources,undefined);
assert.throws(()=>spendDragonbloodBreath(breathState,breath,1,5));
assert.equal(canDragonbloodBreath(afterBreath,3,encounter.id),false);assert.equal(canDragonbloodBreath(afterBreath,4,encounter.id),true);
assert.equal(canDragonbloodBreath(afterBreath,4,'foreign-encounter'),false);
assert.equal(planDragonbloodBreath([afterBreath,breathAlly,breathEnemy],afterBreath.id,afterBreath.id,3,{x:4,y:1},encounter,new Map()),undefined);
assert.equal(dragonbloodBreathSpec({...breathActor,level:5})?.dice,3);
assert.equal(dragonbloodBreathSpec({...breathActor,versatileChoices:{exemplar:'brine'}})?.range,30);
assert.equal(dragonbloodBreathSpec({...breathActor,versatileChoices:{}}),undefined);
assert.equal(planDragonbloodBreath(breathState,breathActor.id,'ally',1,{x:4,y:1},encounter,new Map()),undefined);
console.log('Dragonblood breath geometry, action payment, scaling and recharge passed');

import {beastkinJaws,planBeastkinShape} from '../src/lib/rules/integration/beastkinShape';
import {weaponReady} from '../src/lib/playerRules';
const hybrid={...vampire,playerHeritage:'Beastkin',versatileChoices:{inherentAnimal:'wolf'},beastkinForm:'hybrid' as const,voidHealing:false,actionsRemaining:3,conditions:[]};
const jaws=beastkinJaws(1,mods,2,0,false);
assert.equal(jaws.damageDie,4);assert.equal(jaws.attackBonus,7);assert.equal(weaponReady(hybrid,jaws),true);
const humanoid=planBeastkinShape([hybrid],hybrid.id,hybrid.id,'humanoid')?.[0];
assert.ok(humanoid);assert.equal(humanoid.actionsRemaining,2);assert.equal(weaponReady(humanoid,jaws),false);
assert.equal(planBeastkinShape([humanoid],humanoid.id,humanoid.id,'humanoid'),undefined);
assert.equal(planBeastkinShape([humanoid],humanoid.id,'other','hybrid'),undefined);
assert.equal(planBeastkinShape([humanoid],humanoid.id,humanoid.id,'hybrid')?.[0].beastkinForm,'hybrid');
assert.ok(resolveVersatileChoices('Beastkin',[],{}).issues.length);
console.log('Beastkin ordinary Change Shape and hybrid-only jaws passed');

import {elfAtavismHeritage} from '../src/lib/versatileHeritageChoices';
import {heritageMagicSkillModifiers} from '../src/lib/ancestryHeritageRules';
const elfFeat=[owned('Elf Atavism')];
assert.equal(elfAtavismHeritage('Aiuvarin (Half-Elf)',elfFeat,{elfAtavism:'Cavern Elf'}),'Cavern Elf');
assert.equal(elfAtavismHeritage('Human',elfFeat,{elfAtavism:'Cavern Elf'}),undefined);
assert.equal(elfAtavismHeritage('Aiuvarin',[],{elfAtavism:'Cavern Elf'}),undefined);
assert.deepEqual(ancestryHeritageResistances({ancestry:'Human',heritage:'Aiuvarin',level:5,feats:elfFeat,versatileChoices:{elfAtavism:'Arctic Elf'}}),[{type:'cold',value:2}]);
assert.equal(heritageMagicSkillModifiers({...actor('Human','Aiuvarin'),feats:elfFeat,versatileChoices:{elfAtavism:'Seer Elf'}},'identify-magic')[0]?.value,1);
assert.equal(ancestryFallingDamage({...actor('Human','Nephilim'),feats:[owned('Plumekith')]},60),Math.floor(ancestryFallingDamage(actor('Human','Nephilim'),60)/2));
assert.equal(projectHeritageDiehard({id:'neph',ancestry:'Human',heritage:'Nephilim',level:1,feats:[owned('Grimspawn')]})?.featId,owned('Grimspawn').id);
assert.equal(projectHeritageDiehard({id:'neph',ancestry:'Human',heritage:'Nephilim',level:1,feats:[]}),undefined);
console.log('Elf Atavism supported benefits and Grimspawn acquisition passed');

import {nightlyRestHp,nightlyConditionReduction} from '../src/lib/restTracking';
import {dyingMaximum} from '../src/lib/rules/integration/dyingState';
import {mergeAncestryLores,versatileFeatLanguages} from '../src/lib/ancestryFeatEffects';
const grimSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),heritageName:'Nephilim',selectedFeats:['Grimspawn']});
assert.ok(grimSheet.feats.some(f=>f.name==='Diehard'&&f.slot==='Grimspawn grant'));
const grimActor=initializeEncounterWithExploration([grimSheet],encounter,[]).combatants[0];
assert.equal(grimActor.heritageDiehard?.sourceId,'feats:nyhQ9xB0rkoAoNbf');
assert.equal(dyingMaximum(grimActor),5);
assert.equal(dyingMaximum({...grimActor,feats:[]}),4);
assert.equal(dyingMaximum({...grimActor,playerHeritage:'Changeling'}),4);
const dream={...dhampir,heritage:'Changeling',level:3,attributes:{...dhampir.attributes,con:2},feats:[owned('Dream May')]};
assert.equal(nightlyRestHp(dream),12);assert.equal(nightlyConditionReduction(dream),2);
assert.equal(nightlyRestHp({...dream,heritage:'Dhampir'}),6);
assert.equal(nightlyConditionReduction({...dream,feats:[]}),1);
assert.equal(heritageAthleticsDegree({...actor('Human','Changeling'),level:1,feats:[owned('Brine May')]},'swim','success'),'criticalSuccess');
assert.equal(ancestryFallingDamage({...actor('Human','Nephilim'),level:1,feats:[owned('Plumekith')]},60),Math.floor(ancestryFallingDamage(actor('Human','Nephilim'),60)/2));
assert.deepEqual(versatileFeatLanguages([owned('Angelkin')],'Nephilim'),['Empyrean']);
assert.deepEqual(versatileFeatLanguages([owned('Idyllkin')],'Nephilim'),['Fey']);
assert.deepEqual(versatileFeatLanguages([owned('Angelkin')],'Human'),[]);
assert.equal(mergeAncestryLores([], [owned('Hellspawn')],5,2)[0]?.profRank,2);
assert.equal(strikeDamageSource(ghostActor,{...claw,isRanged:true},{targetTraits:['incorporeal']})?.magical,true);
assert.equal(strikeDamageSource(ghostActor,{...claw,isRanged:true,potency:1},{targetTraits:['incorporeal']})?.ghostTouch,true);
assert.equal(strikeDamageSource(ghostActor,{...claw,isRanged:true},{targetTraits:['humanoid']}),undefined);
console.log('Primary ancestry recovery, lineage, dying threshold and ranged source slices passed');

import {callowMayOffGuard} from '../src/lib/rules/combat/statistics';
import {expectedAncestryAuthority,ancestryAuthorityIssue} from '../src/lib/rules/integration/ancestryAuthority';
const cuteSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),ancestryName:'Leshy',heritageName:'Leaf Leshy',selectedFeats:['Harmlessly Cute']});
cuteSheet.explorationActivity='Deception Initiative (GM)';
const cuteInit=initializeEncounterWithExploration([cuteSheet],encounter,[]);
assert.equal(cuteInit.initiativeObservations[0].statistic,'deception');
assert.equal(cuteInit.initiativeObservations[0].result.base,cuteSheet.skills.deception.modifier);
assert.ok(cuteInit.initiativeObservations[0].result.trace.some(t=>t.modifier.source==='Harmlessly Cute'&&t.modifier.value===1));
assert.equal(cuteInit.combatants[0].initiativeStatistic,'deception');
const callow={...vampire,playerHeritage:'Changeling',initiativeStatistic:'deception' as const,firstRoundActive:true,feats:[owned('Callow May')]};
const unacted={...breathEnemy,firstRoundActive:true,firstTurnStarted:false};
assert.equal(callowMayOffGuard(callow,unacted),true);
assert.equal(callowMayOffGuard(callow,{...unacted,firstTurnStarted:true}),false);
assert.equal(callowMayOffGuard({...callow,initiativeStatistic:'stealth'},unacted),false);
assert.equal(callowMayOffGuard({...callow,playerHeritage:'Dhampir'},unacted),false);
const beastSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),heritageName:'Beastkin',versatileChoices:{inherentAnimal:'wolf'},selectedFeats:[]});
const beastActor=initializeEncounterWithExploration([beastSheet],encounter,[]).combatants[0],beastAuthority=expectedAncestryAuthority([beastSheet]);
assert.equal(ancestryAuthorityIssue(beastActor,beastAuthority),undefined);
assert.equal(ancestryAuthorityIssue({...beastActor,versatileChoices:{inherentAnimal:'bear'}},beastAuthority),'Versatile choices differ from owning sheet');
assert.equal(ancestryAuthorityIssue({...beastActor,abilityResources:{...afterBreath.abilityResources!,ownerId:beastActor.id}},beastAuthority),'Invalid Dragonblood breath cooldown');
assert.equal(ancestryAuthorityIssue({...vampire,beastkinForm:'hybrid'},expectedAncestryAuthority([dhampir])),'Invalid Beastkin form');
console.log('Explicit Deception initiative and versatile checkpoint authority passed');
