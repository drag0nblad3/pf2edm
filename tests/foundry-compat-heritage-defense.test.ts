import assert from 'node:assert/strict';
import {heritageAthleticsModifiers,heritageAthleticsDegree,heritageManeuverDefense} from './support/heritageChecks';
import type {Combatant} from '../src/types/pf2e';
import {resolveRolledEffectSave,maneuverDefenseDC,resolveAthleticsDefenseDC} from '../src/lib/rules/combat/statistics';
import {ancestryFallingDamage} from '../src/lib/ancestryHeritageRules';
const pc=(playerAncestry:string,playerHeritage:string)=>({id:'pc',sourceCharacterId:'pc',side:'pc',playerAncestry,playerHeritage,level:1,feats:[],conditions:[],saves:{fortitude:5,reflex:5,will:5},skills:{},skillRanks:{},freeHands:1,hasCatFall:false} as unknown as Combatant);
const rows=[["Bugbear","Koblak Bugbear","H16ph8CHJG0fpyqA",["emotion"],"success","criticalSuccess"],["Fleshwarp","Discarded Fleshwarp","OtqOC3ElpF444qMe",["transmutation"],"success","criticalSuccess"],["Sprite","Dijiang","TXBsQbzDg1AjJnop",["emotion"],"failure","success"],["Fetchling","Resolute Fetchling","VAo6NnrCEAAOUSkc",["emotion"],"success","criticalSuccess"],["Fleshwarp","Technological Fleshwarp","n2DKA0OQQcfvZRly",["emotion"],"success","criticalSuccess"],["Tengu","Jinxed Tengu","g4FRxyuHndZu4KTo",["curse","misfortune"],"success","criticalSuccess"],["Poppet","Wishborn Poppet","w5801ArZQCU8IXnU",["emotion","fear"],"success","criticalSuccess"]] as const;
for(const [ancestry,heritage,sourceId,traits,from,to] of rows){
 const actor=pc(ancestry,heritage),nat=from==='failure'?8:12;
 for(const trait of traits){
  const result=resolveRolledEffectSave(actor,'will',nat,15,[trait]);
  assert.equal(result.rawDegree,from,sourceId);
  assert.equal(result.degree,to,sourceId);
  assert.equal(resolveRolledEffectSave({...actor,side:'enemy'},'will',nat,15,[trait]).degree,from);
  assert.equal(resolveRolledEffectSave(actor,'will',nat,15,['fire']).degree,from);
 }
}
for(const [a,h] of [['Ghoran','Strong Oak'],['Nagaji','Sacred Nagaji'],['Tripkee','Stickytoe Tripkee']]){
 const actor=pc(a,h);
 assert.equal(maneuverDefenseDC(actor,'reflex','trip')-maneuverDefenseDC({...actor,playerHeritage:'other'},'reflex','trip'),2);
 assert.equal(heritageManeuverDefense(actor,'escape').length,0);
 if(a==='Tripkee')assert.equal(maneuverDefenseDC(actor,'reflex','disarm')-maneuverDefenseDC({...actor,playerHeritage:'other'},'reflex','disarm'),2);
 else assert.equal(resolveAthleticsDefenseDC(actor,'fortitude','grapple')-resolveAthleticsDefenseDC(actor,'fortitude'),2);
}
const wind=pc('Tripkee','Windweb Tripkee');
assert.equal(ancestryFallingDamage(wind,30),0);
assert.equal(ancestryFallingDamage({...wind,freeHands:0},30),15);
assert.equal(ancestryFallingDamage({...wind,side:'enemy'},30),15);
for(const [a,h] of [['Azarketi','River Azarketi'],['Shoony','Paddler Shoony']]){
 const actor=pc(a,h);
 assert.equal(heritageAthleticsDegree(actor,'swim','success'),'criticalSuccess');
 assert.equal(heritageAthleticsDegree(actor,'climb','success'),'success');
}
const lethoci=pc('Kashrishi','Lethoci');
assert.equal(heritageAthleticsDegree(lethoci,'swim','criticalFailure'),'failure');
assert.equal(heritageAthleticsModifiers(lethoci,'swim')[0]?.value,2);
assert.equal(heritageAthleticsModifiers(lethoci,'climb').length,0);
const dream=pc('Faun','Dreaming Faun');
assert.equal(resolveRolledEffectSave(dream,'will',10,15,['dream']).total,7);
console.log('Source-owned heritage save degrees, maneuver defenses, fall prevention and swim contributions passed');

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {applySaveFeatures,resolveWillDefenseDC,resolveEffectSave} from '../src/lib/rules/combat/statistics';
const cat:Combatant={...pc('Catfolk','Clawed Catfolk'),level:5,feats:[{...classifyImportedFeat('Well-Groomed','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(resolveEffectSave(cat,'fortitude',['disease']).total,7);
assert.equal(resolveEffectSave(cat,'fortitude',['poison']).total,5);
assert.equal(applySaveFeatures(cat,'fortitude','success',{traits:['disease']}),'criticalSuccess');
assert.equal(applySaveFeatures(cat,'fortitude','criticalFailure',{traits:['disease']}),'criticalFailure');
const courage:Combatant={...pc('Goloma','Vigilant Goloma'),feats:[{...classifyImportedFeat('Goloma Courage','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(resolveEffectSave(courage,'will',['fear']).total,6);
assert.equal(resolveEffectSave(courage,'fortitude',['fear']).total,5);
assert.equal(applySaveFeatures(courage,'fortitude','success',{traits:['fear']}),'criticalSuccess');
assert.equal(resolveWillDefenseDC(courage,'demoralize'),17);
assert.equal(resolveWillDefenseDC(courage,'coerce'),15);
assert.equal(applySaveFeatures(pc('Merfolk','Sailfish Merfolk'),'reflex','success',{traits:['water']}),'criticalSuccess');
assert.equal(applySaveFeatures(pc('Merfolk','Sailfish Merfolk'),'reflex','success',{traits:['cold']}),'success');

const combined:Combatant={...pc('Hobgoblin','Dhampir'),level:5,feats:[
 {...classifyImportedFeat('Cantorian Reinforcement','Ancestry',1),slot:'Ancestry Feat 1'},
 {...classifyImportedFeat('Necromantic Physiology','Ancestry',5),slot:'Ancestry Feat 5'},
]};
assert.equal(applySaveFeatures(combined,'fortitude','criticalFailure',{traits:['disease']}),'failure');
assert.equal(applySaveFeatures(combined,'fortitude','failure',{traits:['disease']}),'failure');
assert.equal(applySaveFeatures(combined,'fortitude','criticalFailure',{traits:['poison']}),'criticalFailure');

import {ancestryIllusionModifiers} from '../src/lib/ancestryFeatEffects';
const emotionalDefenseRows=[
 ['Android','Emotionless','feats:eEVZ19G2BAnHQZpa',['emotion','fear']],
 ['Elf','Forlorn','feats:AogIo1gHLdz7DyHx',['emotion']],
 ['Kashrishi','Emotional Partitions','feats:ojykhaQkT8IU7ouc',['emotion']],
 ['Leshy','Undaunted','feats:1RygexXEjCKuR3Ps',['emotion']],
 ['Nagaji','Cold Minded','feats:w1UrOqEYVuJDgRZZ',['emotion']],
] as const;
for(const [ancestry,feat,id,traits] of emotionalDefenseRows){
 const root={...classifyImportedFeat(feat,'Ancestry',1),slot:'Ancestry Feat 1'};
 assert.equal(root.publishedFeatSourceId,id);
 const actor={...pc(ancestry,'Other'),feats:[root]};
 for(const trait of traits){
  assert.equal(resolveEffectSave(actor,'will',[trait]).total,6,feat);
  assert.equal(applySaveFeatures(actor,'will','success',{traits:[trait]}),'criticalSuccess',feat);
 }
 assert.equal(resolveEffectSave(actor,'will',['fire']).total,5);
 assert.equal(applySaveFeatures({...actor,feats:[]},'will','success',{traits:['emotion']}),'success');
}
const fetchling={...pc('Fetchling','Other'),feats:[{...classifyImportedFeat('Hard to Fool','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(resolveEffectSave(fetchling,'will',['shadow']).total,6);
assert.equal(resolveEffectSave(fetchling,'reflex',['shadow']).total,5);
assert.equal(ancestryIllusionModifiers(fetchling,'perception',['illusion'])[0]?.value,1);
assert.equal(ancestryIllusionModifiers(fetchling,'perception',['shadow']).length,0);
const grim={...pc('Gnome','Umbral Gnome'),feats:[{...classifyImportedFeat('Grim Insight','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(applySaveFeatures(grim,'will','success',{traits:['fear']}),'criticalSuccess');
const morph={...pc('Human','Reflection'),feats:[{...classifyImportedFeat('Morph-Risen','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(resolveEffectSave(morph,'fortitude',['morph']).total,6);
assert.equal(applySaveFeatures(morph,'fortitude','success',{traits:['morph']}),'success'); // hostility not supplied
const noble={...pc('Human','Sylph'),level:5,feats:[{...classifyImportedFeat('Noble Resolve','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(resolveEffectSave(noble,'will',['mental']).total,6);
assert.equal(resolveEffectSave(noble,'fortitude',['mental']).total,5);
const ward={...pc('Human','Duskwalker'),level:5,feats:[{...classifyImportedFeat('Ward Against Corruption','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(resolveEffectSave(ward,'fortitude',['death']).total,6);
assert.equal(resolveEffectSave(ward,'fortitude',[],[],['undead']).total,6);
assert.equal(resolveEffectSave(ward,'fortitude',['disease'],[],['sahkil']).total,7);
assert.equal(resolveEffectSave(ward,'fortitude',['fire'],[],['fiend']).total,5);
assert.equal(resolveEffectSave({...ward,level:4},'fortitude',['death']).total,5);

const windPillow={...pc('Human','Sylph'),feats:[{...classifyImportedFeat('Wind Pillow','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(ancestryFallingDamage(windPillow,30),10);
assert.equal(ancestryFallingDamage({...windPillow,feats:[]},30),15);

import {ancestrySwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {ancestryClimbSpeed} from '../src/lib/ancestryMovement';
import {ignoresAncestryTerrain} from '../src/lib/ancestryFeatEffects';
import {resolveVersatileChoices} from '../src/lib/versatileHeritageChoices';
import {nativeBuilderSpeedBonus} from '../src/lib/rules/integration/reviewedDerivedSpeed';
import type {GridTile} from '../src/types/pf2e';
const acquired=(name:string,level:number)=>({...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level});
for(const [ancestry,heritage,feat,level,expected] of [
 ['Gremlin','Fuath Gremlin','Sea Gremlin',5,15],
 ['Gremlin','Haniver Gremlin','Sea Gremlin',5,25],
 ['Nymph','Naiad Nymph','Swift Waters',5,15],
 ['Nymph','Oceanid Nymph','Swift Waters',5,30],
 ['Human','Dragonblood','Aqueous Dragonblood',1,15],
] as const){
 const mover={...pc(ancestry,heritage),level,speedFt:30,feats:[acquired(feat,level)]};
 assert.equal(ancestrySwimSpeed(mover),expected,feat+heritage);
 assert.equal(ancestrySwimSpeed({...mover,sourceCharacterId:undefined}),undefined);
}
const summiting={...pc('Human','Dragonblood'),feats:[acquired('Summiting Dragonblood',1)]};
assert.equal(ancestryClimbSpeed(summiting),20);
const sublime=acquired('Sublime Mobility',1);
assert.ok(resolveVersatileChoices('Nephilim',[sublime],{}).issues.length);
const climber={...pc('Human','Nephilim'),feats:[sublime],versatileChoices:resolveVersatileChoices('Nephilim',[sublime],{sublimeMobility:'climb'}).choices};
assert.equal(ancestryClimbSpeed(climber),10);
assert.equal(ancestrySwimSpeed(climber),undefined);
const swimmer={...climber,versatileChoices:resolveVersatileChoices('Nephilim',[sublime],{sublimeMobility:'swim'}).choices};
assert.equal(ancestryClimbSpeed(swimmer),undefined);
assert.equal(ancestrySwimSpeed(swimmer),10);
const stone={terrain:'difficult',ancestryTerrainCause:'stone'} as GridTile;
const foliage={terrain:'difficult',naturalTerrain:'forest',ancestryTerrainCause:'foliage'} as GridTile;
const earth={...pc('Human','Dragonblood'),level:5,feats:[acquired('Terra Dragonblood',1),acquired('Earthbond',5)]};
assert.equal(ignoresAncestryTerrain(earth,stone),true);
assert.equal(ignoresAncestryTerrain(earth,foliage),false);
assert.equal(maneuverDefenseDC(earth,'fortitude','shove')-maneuverDefenseDC({...earth,feats:[]},'fortitude','shove'),2);
assert.equal(ignoresAncestryTerrain({...pc('Human','Oread'),feats:[acquired('Steady on Stone',1)]},stone),true);
assert.equal(ignoresAncestryTerrain({...pc('Tripkee','Other'),feats:[acquired('Jungle Strider',1)]},foliage),true);
assert.equal(ignoresAncestryTerrain({...pc('Vanara','Other'),level:5,feats:[acquired('Jungle Runner',5)]},foliage),true);
assert.equal(nativeBuilderSpeedBonus([acquired('Swift',1)]),5);
assert.equal(nativeBuilderSpeedBonus([acquired('Swift',1),acquired('Nimble Elf',1)]),5);

import {heritagePersistentRecoveryDC,characterAncestryResistances} from '../src/lib/ancestryHeritageRules';
const savvy={...pc('Dwarf','Rock Dwarf'),feats:[acquired('Fire Savvy',1)]};
assert.equal(heritagePersistentRecoveryDC(savvy,'fire'),10);
assert.equal(heritagePersistentRecoveryDC(savvy,'bleed'),15);
assert.equal(heritagePersistentRecoveryDC({...savvy,feats:[]},'fire'),15);
const blast={ancestry:'Dwarf',heritage:'Rock Dwarf',level:5,feats:[acquired('Blast Resistance',5)],versatileChoices:undefined};
assert.ok(characterAncestryResistances(blast).some(r=>r.type==='fire'&&r.value===3));
assert.ok(characterAncestryResistances(blast).some(r=>r.type==='sonic'&&r.value===3));
assert.equal(characterAncestryResistances({...blast,level:4}).some(r=>r.type==='sonic'),false);
const brawn={...pc('Centaur','Other'),feats:[acquired('Practiced Brawn',1)]};
assert.equal(heritageAthleticsModifiers(brawn,'shove')[0]?.value,1);
assert.equal(heritageAthleticsModifiers(brawn,'force-open')[0]?.value,1);
assert.equal(heritageAthleticsModifiers(brawn,'trip').length,0);
assert.equal(heritageAthleticsDegree(brawn,'shove','success'),'criticalSuccess');
assert.equal(heritageAthleticsDegree(brawn,'trip','success'),'success');
const button={...pc('Poppet','Other'),feats:[acquired('Shiny Button Eyes',1)]};
assert.equal(ancestryIllusionModifiers(button,'perception',['visual','illusion'])[0]?.value,1);
assert.equal(ancestryIllusionModifiers(button,'perception',['illusion']).length,0);
assert.equal(ancestryIllusionModifiers(button,'will',['visual','illusion']).length,0);

import {ancestryLuckOptions,spendAncestryDailyUse,selectAncestryLuckRoll} from '../src/lib/ancestryReactions';
import {ancestryEscapeDegree} from '../src/lib/ancestryCombatPassives';
import {resolveCombatSkillCheck,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
const luckyCat={...pc('Catfolk','Other'),id:'comb-pc-pc',level:5,feats:[acquired("Cat's Luck",1),acquired('Lucky Break',5)]};
for(const save of ['fortitude','reflex','will'] as const)
 assert.deepEqual(ancestryLuckOptions(luckyCat,{kind:'save',save},'failure'),["Cat's Luck"]);
for(const skill of ['acrobatics','athletics'] as const)
 assert.deepEqual(ancestryLuckOptions(luckyCat,{kind:'skill',skill},'criticalFailure'),["Cat's Luck"]);
assert.deepEqual(ancestryLuckOptions(luckyCat,{kind:'skill',skill:'stealth'},'failure'),[]);
assert.deepEqual(ancestryLuckOptions({...luckyCat,level:4},{kind:'save',save:'will'},'failure'),[]);
assert.deepEqual(ancestryLuckOptions({...luckyCat,feats:[luckyCat.feats[1]]},{kind:'save',save:'will'},'failure'),[]);
assert.deepEqual(ancestryLuckOptions({...luckyCat,daily:spendAncestryDailyUse(undefined,"Cat's Luck")},{kind:'skill',skill:'athletics'},'failure'),[]);
assert.deepEqual(ancestryLuckOptions(luckyCat,{kind:'save',save:'will'},'failure',true),[]);
assert.equal(selectAncestryLuckRoll("Cat's Luck",12,4,n=>n>=10?'success':'failure'),12);
for(const [heritage,name,bonusOnly,upgrade] of [
 ['Ardande','Grove-Harbored','wood','poison'],
 ['Sylph','Wind Tempered','electricity','air'],
] as const){
 const actor={...pc('Human',heritage),feats:[acquired(name,1)]};
 const check=resolveRolledEffectSave(actor,'reflex',10,15,[bonusOnly]);
 assert.equal(check.total,6);assert.equal(check.degree,'success');
 assert.equal(resolveRolledEffectSave(actor,'reflex',10,15,[upgrade]).degree,'criticalSuccess');
 assert.equal(resolveRolledEffectSave({...actor,feats:[]},'reflex',10,15,[upgrade]).degree,'success');
}
for(const [ancestry,heritage,feat,level,condition,traits,expectedBonus] of [
 ['Elf','Cavern Elf','Ancestral Suspicion',5,'Controlled',[],2],
 ['Human','Changeling','Called',5,'Controlled',['mental'],1],
 ['Dwarf','Rock Dwarf','Blast Resistance',5,'Deafened',[],0],
 ['Halfling','Other','Unfettered Halfling',1,'Grabbed',[],0],
] as const){
 const actor={...pc(ancestry,heritage),level,feats:[acquired(feat,level)]};
 const result=resolveRolledEffectSave(actor,'will',10,15,traits,[],undefined,{movement:{inflictedConditions:[condition]}});
 assert.equal(result.total,5+expectedBonus,feat);
 assert.equal(result.degree,'criticalSuccess',feat);
 assert.equal(resolveRolledEffectSave(actor,'will',10,15,traits).degree,'success',feat+' no explicit outcome');
}
assert.equal(resolveRolledEffectSave(brawn,'fortitude',10,15,[],[],undefined,{movement:{inflictedConditions:['Fatigued']}}).total,6);
assert.equal(resolveRolledEffectSave(brawn,'will',10,15,[],[],undefined,{movement:{inflictedConditions:['Fatigued']}}).total,5);
const scopedBrawn={...brawn,skills:{...brawn.skills,athletics:5}};
assert.equal(resolveTargetedCombatSkillCheck(scopedBrawn,'athletics',{level:1},'shove').total,6);
const scorched={...pc('Tanuki','Other'),feats:[acquired('Scorched on the Crackling Mountain',1)]};
assert.equal(heritagePersistentRecoveryDC(scorched,'fire'),10);
for(const [ancestry,feat,level,swim] of [['Orc','Athletic Might',5,true],['Shisk','Spelunker',1,false]] as const){
 const actor={...pc(ancestry,'Other'),level,feats:[acquired(feat,level)]};
 assert.equal(heritageAthleticsDegree(actor,'climb','success'),'criticalSuccess');
 assert.equal(heritageAthleticsDegree(actor,'swim','success'),swim?'criticalSuccess':'success');
}
const muse={...pc('Human','Nephilim'),feats:[acquired('Musetouched',1)],skills:{...brawn.skills,acrobatics:5}};
assert.equal(resolveCombatSkillCheck(muse,'acrobatics',[],'escape').total,6);
assert.equal(resolveCombatSkillCheck(muse,'acrobatics',[],'tumble-through').total,5);
assert.equal(ancestryEscapeDegree(muse,'criticalFailure'),'failure');
assert.equal(ancestryEscapeDegree(muse,'success'),'criticalSuccess');
assert.equal(ancestryEscapeDegree(muse,'failure'),'failure');
const litheness={...pc('Fetchling','Other'),level:5,feats:[acquired('Lightless Litheness',5)]};
assert.equal(ancestryEscapeDegree(litheness,'success'),'criticalSuccess');
assert.equal(ancestryEscapeDegree({...litheness,level:4},'success'),'success');
assert.equal(ancestryEscapeDegree({...pc('Halfling','Other'),feats:[acquired('Unfettered Halfling',1)]},'success'),'criticalSuccess');

for(const [ancestry,heritage,feat,level,traits,condition,bonus] of [
 ['Hobgoblin','Other','Stone Face',1,['fear'],'',1],
 ['Human','Beastkin','Animalistic Resistance',5,['poison'],'',2],
 ['Faun','Other','Everflowing Revelry',1,[],'Sickened',2],
 ['Elf','Cavern Elf','Elven Verve',1,[],'Slowed',1],
 ['Human','Nephilim','Proteankin',1,[],'Controlled',1],
 ['Dragonet','Other','Dragonet Resistances',1,['sleep'],'',2],
 ['Dragonet','Other','Dragonet Resistances',1,[],'Paralyzed',2],
] as const){
 const actor={...pc(ancestry,heritage),level,feats:[acquired(feat,level)]};
 const context={movement:{inflictedConditions:condition?[condition]:[]}};
 assert.equal(resolveRolledEffectSave(actor,'will',10,15,traits,[],undefined,context).total,5+bonus,feat);
 assert.equal(resolveRolledEffectSave({...actor,feats:[]},'will',10,15,traits,[],undefined,context).total,5,feat+' unowned');
 assert.equal(resolveRolledEffectSave(actor,'will',10,15,['fire']).total,5,feat+' unrelated');
}

import {heritageRecoveryCheckDC} from '../src/lib/ancestryHeritageRules';
const orcRecovery={...pc('Orc','Other'),level:5,feats:[acquired('Scar-Thick Skin',5),acquired('Defy Death',5)]};
assert.equal(heritagePersistentRecoveryDC(orcRecovery,'bleed'),10);
assert.equal(heritagePersistentRecoveryDC(orcRecovery,'fire'),15);
assert.equal(heritageRecoveryCheckDC(orcRecovery,2,false),11);
assert.equal(heritageRecoveryCheckDC(orcRecovery,2,true),10);
assert.equal(heritageRecoveryCheckDC({...orcRecovery,level:4},2,true),11);

for(const [ancestry,heritage,name,level,type,value] of [
 ['Shisk','Other','Inured to the Heat',5,'fire',4],
 ['Human','Sylph','Stormsoul',1,'electricity',1],
 ['Human','Sylph','Fumesoul',1,'poison',1],
 ['Human','Sylph','Fumesoul',5,'poison',2],
 ['Human','Undine','Rimesoul',1,'cold',1],
 ['Poppet','Other','Nothing but Fluff',5,'precision',2],
] as const){
 const sheet={ancestry,heritage,level,feats:[acquired(name,level)],versatileChoices:undefined};
 assert.ok(characterAncestryResistances(sheet).some(r=>r.type===type&&r.value===value),name);
 assert.equal(characterAncestryResistances({...sheet,feats:[]}).some(r=>r.type===type&&r.value===value),false);
}
const advocate={...pc('Human','Other'),feats:[acquired("Devil's Advocate",1)]};
assert.equal(resolveEffectSave(advocate,'will',[],[],['devil']).total,7);
assert.equal(resolveEffectSave(advocate,'will',['devil'],[]).total,5);

const keenNoseActor={...pc('Minotaur','Other'),feats:[acquired('Keen Nose',1)]};
assert.equal(resolveRolledEffectSave(keenNoseActor,'fortitude',10,15,['olfactory'],[],undefined,{movement:{inflictedConditions:['Sickened']}}).total,6);
assert.equal(resolveRolledEffectSave(keenNoseActor,'fortitude',10,15,['olfactory']).total,5);
assert.equal(resolveRolledEffectSave(keenNoseActor,'fortitude',10,15,['poison'],[],undefined,{movement:{inflictedConditions:['Sickened']}}).total,5);
const haughtyActor={...pc('Human','Other'),feats:[acquired('Haughty Obstinacy',1)]};
assert.equal(applySaveFeatures(haughtyActor,'will','success',{traits:['mental'],inflictedConditions:['Controlled']}),'criticalSuccess');
assert.equal(applySaveFeatures(haughtyActor,'will','success',{traits:['mental']}),'success');
const boundActor={...pc('Azarketi','Other'),feats:[acquired('Alghollthu Bound',1)]};
const boundContext={movement:{inflictedConditions:['Controlled']}};
assert.equal(resolveRolledEffectSave(boundActor,'will',10,15,['mental'],[],['fiend'],boundContext).total,7);
assert.equal(resolveRolledEffectSave(boundActor,'will',10,15,['mental'],[],['fiend'],boundContext).degree,'criticalSuccess');
assert.equal(resolveRolledEffectSave(boundActor,'will',10,15,['mental'],[],['alghollthu'],boundContext).total,3);
assert.equal(applySaveFeatures(boundActor,'will','success',{traits:['mental'],originTraits:['alghollthu'],inflictedConditions:['Controlled']}),'success');
assert.equal(resolveRolledEffectSave(boundActor,'will',10,15,['mental'],[],undefined,boundContext).total,5);

import {ancestryTargetDamage,ancestryEscapeModifiers} from '../src/lib/ancestryCombatPassives';
const retributionActor={...pc('Azarketi','Other'),feats:[acquired('Striking Retribution',1)]};
assert.equal(ancestryTargetDamage(retributionActor,{traits:['alghollthu']},2)[0]?.value,2);
assert.equal(ancestryTargetDamage(retributionActor,{traits:['aberration']},2).length,0);
const scaleActor={...pc('Kobold','Other'),level:5,feats:[acquired('Tip the Scales',5)]};
assert.equal(ancestryEscapeModifiers(scaleActor,'escape')[0]?.value,1);
assert.equal(ancestryEscapeModifiers(scaleActor,'trip').length,0);
assert.equal(ancestryEscapeModifiers({...scaleActor,level:4},'escape').length,0);

import {runChosenAncestryResistanceCases} from './ancestry-resistance-choices.cases';
runChosenAncestryResistanceCases(acquired,earth);

import {resolveCombatPerceptionCheck} from '../src/lib/rules/combat/statistics';
const strix={...pc('Strix','Other'),feats:[acquired('Strix Defender',1)],perception:5,skills:{intimidation:5,diplomacy:5,survival:5} } as Combatant;
for(const [skill,value] of [['intimidation',6],['survival',6],['diplomacy',3]] as const){
 assert.equal(resolveCombatSkillCheck(strix,skill,[],'rolled-skill',undefined,{traits:['human']}).total,value);
 assert.equal(resolveCombatSkillCheck(strix,skill,[],'rolled-skill',undefined,{traits:['humanoid']}).total,5);
}
assert.equal(resolveCombatPerceptionCheck(strix,{targetTraits:['human']}).total,6);
assert.equal(resolveCombatPerceptionCheck(strix,{targetTraits:['human'],initiative:true}).total,5);
assert.equal(resolveEffectSave(strix,'will',[],[],['human']).total,5);
assert.equal(ancestryTargetDamage(strix,{traits:['human']},2)[0]?.value,1);
assert.equal(ancestryTargetDamage({...strix,feats:[]},{traits:['human']},2).length,0);
assert.equal(ancestryTargetDamage(strix,{traits:['humanoid']},2).length,0);
const ocean={...pc('Athamaru','Other'),feats:[acquired('Ocean Wariness',1)]};
for(const action of ['coerce','demoralize','make-an-impression','request'] as const){
 assert.equal(resolveWillDefenseDC(ocean,action),16);
 assert.equal(resolveWillDefenseDC({...ocean,feats:[]},action),15);
}
assert.equal(resolveEffectSave(ocean,'will',['mental']).total,5);
const stoneFace={...pc('Hobgoblin','Other'),feats:[acquired('Stone Face',1)]};
assert.equal(resolveWillDefenseDC(stoneFace,'coerce'),17);
assert.equal(resolveWillDefenseDC(stoneFace,'request'),15);
