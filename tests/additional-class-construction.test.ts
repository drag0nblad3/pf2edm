import assert from 'node:assert/strict';
import {BUILDER_CLASSES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {ADDITIONAL_CLASS_OPTIONS} from '../src/data/characterBuilder/additionalClasses';
import {allClassSourceNames,classSourceFacts} from '../src/lib/characterSourceFacts';
import {sourceClassRankFloor} from '../src/lib/sourceClassProgression';
import {getClassWeaponRank} from '../src/lib/pf2eClassProgression';

assert.deepEqual(BUILDER_CLASSES.map(c=>c.name).sort(),allClassSourceNames());
for(const option of ADDITIONAL_CLASS_OPTIONS){
 const source=classSourceFacts(option.name)!;
 assert.equal(option.hpPerLevel,source.hp);
 for(let level=1;level<=8;level++){
  const draft=createRecommendedDraft(option.name,level);
  const sheet=buildCharacterSheetFromDraft(draft);
  assert.equal(sheet.className,option.name);
  assert.equal(sheet.level,level);
  const floor=sourceClassRankFloor(option.name,level)!;
  assert.equal(sheet.saves.fortitude,sheet.attributes.con+level+floor.fortitude);
  assert.equal(sheet.saves.reflex,sheet.attributes.dex+level+floor.reflex);
  assert.equal(sheet.saves.will,sheet.attributes.wis+level+floor.will);
  for(const category of ['simple','martial','advanced','unarmed'] as const)assert.equal(getClassWeaponRank(option.name,level,category,'club'),floor[category]);
 }
}
console.log('Eight additional class construction baselines through level 8');

import {directClassFeatureRecords,classLiteralFeatGrantRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {createLevelAdvancementDraft,stageDirectClassFeatures} from '../src/lib/campaigns/levelAdvancementDraft';
const guardian=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
for(const id of ['actions:4DYFJ4TUsNkgFBDb','actions:vhO1f7oTD2s3Ncg9','feats:jM72TjJ965jocBV8'])assert.equal(guardian.feats.filter(f=>f.publishedFeatSourceId===id).length,1);
assert.equal(guardian.hasShieldBlock,true);
assert.equal(directClassFeatureRecords('Guardian',1).unresolved.length,0);
assert.ok(directClassFeatureRecords('Exemplar',1).unresolved.includes('Divine Spark and Ikons'));
assert.equal(classLiteralFeatGrantRecords('Guardian',2,'class-features:U9t3cmF4eXFiF7oI'),undefined);
const guardian2={...guardian,level:2};
const draft=createLevelAdvancementDraft(guardian2)!;
const stage=stageDirectClassFeatures(guardian2,{...guardian2,level:3},draft);
assert.ok(stage.ok);
assert.equal(stage.unresolved.length,0);
assert.ok(stage.character.feats.some(f=>f.publishedFeatSourceId==='feats:I0BhPWqYf1bbzEYg'&&f.level===3));
const runesmith=buildCharacterSheetFromDraft(createRecommendedDraft('Runesmith',1));
const runeStage=stageDirectClassFeatures(runesmith,{...runesmith,level:2},createLevelAdvancementDraft(runesmith));
assert.ok(runeStage.ok);
assert.equal(runeStage.unresolved.length,0);
assert.ok(runeStage.character.feats.some(f=>f.publishedFeatSourceId==='feats:xWY5omyIcILNR7y1'&&f.level===2));

import {defaultTaggedClassChoices,validTaggedConstructionChoices,taggedClassChoiceOptions} from '../src/lib/taggedClassChoices';
import {resolveClassAdvancementChoices} from '../src/lib/campaigns/classAdvancementChoices';
import {seedAutomaticLevelDraft} from '../src/lib/campaigns/automaticLevelChoices';
const commanderDraft=createRecommendedDraft('Commander',1);
const commander=buildCharacterSheetFromDraft(commanderDraft);
assert.equal(commander.feats.filter(f=>f.traits?.includes('tactic')).length,5);
assert.ok(validTaggedConstructionChoices('Commander',1,commanderDraft.taggedClassChoices??[]));
const duplicate=defaultTaggedClassChoices('Commander',1);
duplicate[1]={...duplicate[1],value:duplicate[0].value};
assert.equal(validTaggedConstructionChoices('Commander',1,duplicate),false);
const commander6={...commander,level:6};
const commanderPlan=seedAutomaticLevelDraft(commander6)!;
assert.equal(commanderPlan.classChoices?.length,2);
const opts=taggedClassChoiceOptions('Commander',7,commander6.feats);
assert.ok(opts.every(o=>!o.options.includes(duplicate[0].value)));
assert.ok(resolveClassAdvancementChoices(commander6,7,commanderPlan.classChoices).ok);
const commanderStage=stageDirectClassFeatures(commander6,{...commander6,level:7},commanderPlan);
assert.ok(commanderStage.ok);
assert.equal(commanderStage.unresolved.length,0);
assert.equal(commanderStage.character.feats.filter(f=>f.traits?.includes('tactic')).length,7);
const exemplarChoices=defaultTaggedClassChoices('Exemplar',7);
assert.equal(exemplarChoices.length,5);
assert.ok(validTaggedConstructionChoices('Exemplar',7,exemplarChoices));
const ikonStage=directClassFeatureRecords('Exemplar',1,exemplarChoices.filter(c=>c.sourceId==='class-features:GtxSH6TudkQoKToW'));
assert.ok(!ikonStage.unresolved.includes('Divine Spark and Ikons'));
assert.equal(ikonStage.records.filter(f=>f.traits?.includes('ikon')).length,3);
assert.equal(ikonStage.records.filter(f=>f.traits?.includes('transcendence')).length,3);
assert.equal(ikonStage.records.filter(f=>f.publishedFeatSourceId==='actions:9cGJBXSJW6EpgibP').length,1);
const duplicateIkon=exemplarChoices.map(c=>c.flag==='secondIkon'?{...c,value:exemplarChoices.find(x=>x.flag==='firstIkon')!.value}:c);
assert.equal(validTaggedConstructionChoices('Exemplar',7,duplicateIkon),false);
assert.ok(buildCharacterSheetFromDraft(createRecommendedDraft('Necromancer',1)).feats.some(f=>f.publishedFeatSourceId==='class-features:4Y2Bt7bvuOeptAqS'));

const gunslinger=buildCharacterSheetFromDraft(createRecommendedDraft('Gunslinger',1));
assert.equal(gunslinger.skills.stealth.profRank,2);
assert.ok(gunslinger.feats.some(f=>f.publishedFeatSourceId==='actions:gBhWEy3ToxQeCLQm'&&f.actions===1));
assert.ok(gunslinger.feats.some(f=>f.publishedFeatSourceId==='actions:Tlrde2xh7AhesXNB'&&f.actions==='free'));
for(const group of ['firearm','crossbow'] as const){
 assert.equal(getClassWeaponRank('Gunslinger',1,'simple',group),4);
 assert.equal(getClassWeaponRank('Gunslinger',5,'martial',group),6);
 assert.equal(getClassWeaponRank('Gunslinger',1,'advanced',group),2);
 assert.equal(getClassWeaponRank('Gunslinger',5,'advanced',group),4);
}

import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {defaultOwnedRuleDisposition} from '../src/lib/rules/imports/ownedRuleAdmission';
assert.deepEqual(defaultOwnedRuleDisposition('class-features:qbTwR81TKsv4fOHk'),[]);
const armor=nativeArmorCheckProfile(guardian);
assert.ok(armor);
const protectedGuardian={id:'guardian-test',side:'pc' as const,level:1,feats:guardian.feats,wearingArmor:true,armorCheck:armor};
const strike=[{type:'slashing',amount:10}];
assert.equal(resolveDamagePackets(protectedGuardian,strike).total,9);
assert.equal(resolveDamagePackets({...protectedGuardian,level:8},strike).total,5);
assert.equal(resolveDamagePackets({...protectedGuardian,wearingArmor:false},strike).total,10);
assert.equal(resolveDamagePackets({...protectedGuardian,armorCheck:undefined},strike).total,10);
assert.equal(resolveDamagePackets({...protectedGuardian,feats:[]},strike).total,10);
assert.equal(resolveDamagePackets(protectedGuardian,[{type:'fire',amount:10}]).total,10);

const pistoleroDraft=createRecommendedDraft('Gunslinger',1);
pistoleroDraft.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:'Way of the Pistolero — intimidation'}];
const pistolero=buildCharacterSheetFromDraft(pistoleroDraft);
assert.equal(pistolero.skills.intimidation.profRank,2);
assert.ok(pistolero.feats.some(f=>f.publishedFeatSourceId==='class-features:qRLRrHf0kzaJ7xt0'&&f.extra==='intimidation'));
assert.ok(pistolero.feats.some(f=>f.publishedFeatSourceId==='actions:RADNqsvAt4gP9FOX'));
const animist=buildCharacterSheetFromDraft(createRecommendedDraft('Animist',1));
assert.ok(animist.feats.some(f=>f.publishedFeatSourceId==='feats:0CjMvMLW6kL1TO6e'));
const necromancer=buildCharacterSheetFromDraft(createRecommendedDraft('Necromancer',1));
assert.ok(necromancer.feats.some(f=>f.publishedFeatSourceId==='actions:HW8FAK8Gp9GBrFUo'));

import {reducedPreparedCapacity,validDirgeDraft} from '../src/lib/reducedPreparedCasting';
import {preparedBookRequirements,suggestPreparedBook,settlePreparedBook} from '../src/lib/campaigns/preparedBookAdvancement';
assert.ok(validDirgeDraft(createRecommendedDraft('Necromancer',1)));
const dirge=necromancer.spellcasters[0];
assert.equal(dirge.spells.filter(s=>s.isCantrip).length,8);
assert.equal(dirge.spells.filter(s=>!s.isCantrip).length,5);
assert.equal(dirge.spells.find(s=>s.name==='Harm')?.tradition,'occult');
assert.deepEqual(dirge.slotsMax,{1:1});
assert.equal(dirge.preparedCantrips?.length,5);
const bookReq=preparedBookRequirements(necromancer,2);
assert.ok(bookReq);
const picks=suggestPreparedBook(bookReq,2);
assert.ok(picks);
const bookResult=settlePreparedBook(bookReq,{...dirge,slotsMax:reducedPreparedCapacity(2)},2,picks);
assert.ok(bookResult.ok);
assert.equal(bookResult.pool.spells.filter(s=>!s.isCantrip).length,7);
assert.equal(bookResult.pool.preparedSlots?.[1].length,2);

import {animistAdvanceIds,advanceAnimistPools,newApparitionOptions} from '../src/lib/campaigns/animistAdvancement';
import {validApparitions,reconcileAnimistFeatRepertoire} from '../src/lib/animistApparitions';
import {classifyImportedFeat as classifyAnimistFeat} from '../src/lib/pf2eCompendium';
assert.ok(validApparitions(1,animist.animistApparitions));
assert.equal(animist.spellcasters.length,2);
assert.equal(animist.spellcasters[0].preparedCantrips?.length,2);
assert.deepEqual(animist.spellcasters[0].slotsMax,{1:1});
assert.deepEqual(animist.spellcasters[1].slotsMax,{1:1});
assert.equal(animist.spellcasters[1].castingType,'spontaneous');
assert.equal(animist.focusSpells.length,1);
{
 const draft=createRecommendedDraft('Animist',4);
 const baseline=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
 const granted=buildCharacterSheetFromDraft({...draft,selectedFeats:['Embodiment of the Balance','Walk the Wilds']});
 const pool=(pc:typeof baseline)=>pc.spellcasters.find(s=>s.name==='Apparition (Divine)')!;
 const names=['Heal','Harm','Animal Form'];
 for(const name of names){
  assert.equal(pool(granted).spells.filter(s=>s.name===name).length,1);
  assert.ok(pool(granted).signatureSpells?.includes(name));
 }
 assert.deepEqual(pool(granted).slotsMax,pool(baseline).slotsMax);
 assert.deepEqual(granted.spellcasters[0],baseline.spellcasters[0]);
 const picked=[{...classifyAnimistFeat('Embodiment of the Balance','Class',2),slot:'Class Feat 2'},{...classifyAnimistFeat('Walk the Wilds','Class',4),slot:'Class Feat 4'}];
 const staged={...baseline,feats:[...baseline.feats,...picked],spellcasters:baseline.spellcasters.map(s=>s===pool(baseline)?{...s,slotsUsed:{...s.slotsUsed,1:1}}:s)};
 const reconciled=reconcileAnimistFeatRepertoire(staged);
 for(const name of names)assert.equal(pool(reconciled).spells.filter(s=>s.name===name).length,1);
 assert.equal(pool(reconciled).slotsUsed[1],1);
 assert.equal(reconcileAnimistFeatRepertoire(reconciled),reconciled);
 const wrong={...staged,feats:[...baseline.feats,...picked.map(f=>({...f,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}))]};
 assert.equal(reconcileAnimistFeatRepertoire(wrong),wrong);
}
{
 const draft=createRecommendedDraft('Animist',8);
 const base=buildCharacterSheetFromDraft({...draft,selectedFeats:[]});
 const wind={...classifyAnimistFeat('Wind Seeker','Class',8),slot:'Class Feat 8'};
 const granted=reconcileAnimistFeatRepertoire({...base,feats:[...base.feats,wind]});
 const pool=(pc:typeof base)=>pc.spellcasters.find(s=>s.name==='Apparition (Divine)')!;
 assert.equal(pool(granted).spells.filter(s=>s.publishedSpellSourceId==='spells:NzXpEzcZAjuDTZjK').length,1);
 assert.ok(pool(granted).signatureSpells?.includes('Aerial Form'));
 assert.deepEqual(pool(granted).slotsMax,pool(base).slotsMax);
 assert.equal(reconcileAnimistFeatRepertoire(granted),granted);
}
const attuned=animistAdvanceIds(animist,2);
assert.ok(attuned);
const nextAnimist=advanceAnimistPools(animist,2,attuned,animist.attributes.wis);
assert.ok(nextAnimist);
assert.deepEqual(nextAnimist.spellcasters[0].slotsMax,{1:2});
assert.equal(nextAnimist.spellcasters[0].preparedSlots?.[1][1].spellName,null);
assert.deepEqual(nextAnimist.spellcasters[1].slotsMax,{1:1});
const six=buildCharacterSheetFromDraft(createRecommendedDraft('Animist',6));
assert.equal(animistAdvanceIds(six,7),undefined);
const choice=newApparitionOptions(six,7)[0].id;
const seven=animistAdvanceIds(six,7,choice);
assert.ok(seven);
assert.equal(seven.length,3);
assert.equal(advanceAnimistPools(six,7,seven,six.attributes.wis)?.spellcasters[1].proficiencyRank,4);
assert.equal(commander.lores.find(l=>l.name==='Warfare Lore')?.profRank,2);
assert.equal(necromancer.lores.find(l=>l.name==='Undead Lore')?.profRank,2);

assert.equal(advanceAnimistPools(six,7,seven,six.attributes.wis)?.focusPointsMax,2);

import {ensureDailyResources,nativeCommanderFolio} from '../src/lib/dailyResources';
const knownTactics=nativeCommanderFolio(commander)!;
assert.equal(knownTactics.length,5);
assert.equal(ensureDailyResources(commander).preparedTactics?.length,3);
const forgedTactics=ensureDailyResources({...commander,daily:{folio:['not-owned'],preparedTactics:[knownTactics[0],'not-owned']}});
assert.deepEqual(forgedTactics.folio,knownTactics);
assert.deepEqual(forgedTactics.preparedTactics,[knownTactics[0]]);
const advancedFolio=ensureDailyResources({...commanderStage.character,daily:forgedTactics});
assert.equal(advancedFolio.folio?.length,7);
assert.deepEqual(advancedFolio.preparedTactics,[knownTactics[0]]);

import {selectPrimaryApparition,primaryVessel} from '../src/lib/animistApparitions';
const attunedIds=animist.animistApparitions!;
const primaryChange=selectPrimaryApparition(animist,attunedIds[1]);
assert.ok(primaryChange);
assert.deepEqual(primaryChange.animistApparitions,[attunedIds[1],attunedIds[0]]);
assert.equal(primaryChange.focusSpells.length,animist.focusSpells.length);
assert.equal(primaryChange.focusSpells[0].publishedSpellSourceId,primaryVessel(primaryChange.animistApparitions,animist.level)?.publishedSpellSourceId);
assert.equal(selectPrimaryApparition(animist,'unowned-apparition'),undefined);
assert.equal(selectPrimaryApparition({...animist,focusSpells:[]},attunedIds[1]),undefined);
assert.ok(selectPrimaryApparition({...animist,...primaryChange},attunedIds[0]));

// Production recovery route: legal primary transfer spends one recovery
// window and restores Focus through the normal parallel rest owner.
import {createSessionRecoveryActions} from '../src/lib/campaigns/sessionRecovery';
import {newRestClock} from '../src/lib/restTracking';
import type {SessionNode} from '../src/types/pf2e';
function refocusFixture(blocked=false){
 let clock=newRestClock(),focus:Record<string,number>={[animist.id]:0},rests:Record<string,number>={},updated:typeof animist|undefined;
 const noop=()=>{};
 const actions=createSessionRecoveryActions({party:[animist],currentNode:{id:'refocus',type:'exploration',restAvailability:blocked?'none':'short_only'} as SessionNode,restClock:clock,shortRestsAtNode:rests,partyHp:{[animist.id]:animist.maxHp},partyFocus:focus,partyDaily:{},partyConditions:{},partyShieldHp:{},partyCasters:{},setRestClock:f=>{clock=typeof f==='function'?f(clock):f;},setPartyHp:noop,setPartyFocus:f=>{focus=typeof f==='function'?f(focus):f;},setPartyDaily:noop,setPartyConditions:noop,setPartyShieldHp:noop,setPartyCasters:noop,setShortRestsAtNode:f=>{rests=typeof f==='function'?f(rests):f;},setBattleMedicineImmunity:noop,setRecoveryLog:noop,setConfirmDailyRest:noop,setDailyPrep:noop,onUpdateCharacter:pc=>{updated=pc;}});
 return {actions,read:()=>({clock,focus,rests,updated})};
}
const refocus=refocusFixture();
refocus.actions.handleAnimistRefocus(animist.id,'unowned-apparition');
assert.equal(refocus.read().clock.totalMinutes,0);
refocus.actions.handleAnimistRefocus(animist.id,attunedIds[1]);
const refocused=refocus.read();
assert.equal(refocused.clock.totalMinutes,10);
assert.equal(refocused.rests.refocus,1);
assert.equal(refocused.focus[animist.id],1);
assert.deepEqual(refocused.updated?.animistApparitions,primaryChange.animistApparitions);
assert.deepEqual(refocused.updated?.spellcasters,animist.spellcasters);
assert.equal(refocused.updated?.focusPointsMax,animist.focusPointsMax);
const noRest=refocusFixture(true);
noRest.actions.handleAnimistRefocus(animist.id,attunedIds[1]);
assert.equal(noRest.read().clock.totalMinutes,0);
assert.equal(noRest.read().updated,undefined);

import {collectWeaponGroupPrecision} from '../src/lib/rules/imports/weaponGroupPrecision';
const slingerOwner={id:'slinger',side:'pc' as const,className:'Gunslinger',level:1,feats:gunslinger.feats};
const crossbow={group:'crossbow' as const,traits:[],isRanged:true,damageType:'piercing'};
assert.equal(collectWeaponGroupPrecision(slingerOwner,crossbow).flat,2);
assert.equal(collectWeaponGroupPrecision(slingerOwner,{...crossbow,traits:['repeating']}).flat,0);
assert.equal(collectWeaponGroupPrecision({...slingerOwner,feats:[]},crossbow).flat,0);
const firearm=collectWeaponGroupPrecision(slingerOwner,{...crossbow,group:'firearm'});
assert.equal(firearm.flat,0);
assert.equal(firearm.dice[0]?.sides,4);
assert.equal(firearm.dice[0]?.category,'precision');
assert.equal(collectWeaponGroupPrecision(slingerOwner,{...crossbow,isRanged:false}).flat,0);

import {classSkillRankFloors,projectClassSkillFloors} from '../src/lib/classSkillFloors';
const inventor1=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',1));
const inventor3=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',3));
const inventor7=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',7));
assert.equal(inventor1.skills.crafting.profRank,2);
assert.equal(inventor3.skills.crafting.profRank,4);
assert.equal(inventor7.skills.crafting.profRank,6);
const inventor2=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',2));
const projectedInventor=projectClassSkillFloors(inventor2,3);
assert.equal(projectedInventor.skills.crafting.profRank,4);
assert.equal(projectedInventor.skills.crafting.modifier,inventor2.skills.crafting.modifier+2);
assert.deepEqual(projectClassSkillFloors(projectedInventor,3).skills,projectedInventor.skills);
const braveExemplar=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',3));
assert.equal(braveExemplar.skills.athletics.profRank>=2,true);
assert.equal(classSkillRankFloors('Exemplar',3,[]).athletics,undefined);
assert.equal(classSkillRankFloors('Exemplar',3,braveExemplar.feats).athletics,2);

import {collectClassStrikeFlats} from '../src/lib/rules/imports/weaponGroupPrecision';
const rune7=buildCharacterSheetFromDraft(createRecommendedDraft('Runesmith',7));
const runeOwner={id:'rune7',side:'pc' as const,className:'Runesmith',level:7,feats:rune7.feats};
const strikingWeapon={group:'sword' as const,traits:[],weaponCategory:'martial' as const,striking:1 as const};
assert.deepEqual(collectClassStrikeFlats(runeOwner,strikingWeapon),[{source:'Runic Optimization',amount:2,type:'base'}]);
assert.equal(collectClassStrikeFlats(runeOwner,{...strikingWeapon,striking:0}).length,0);
assert.equal(collectClassStrikeFlats(runeOwner,{...strikingWeapon,striking:undefined}).length,0);
assert.equal(collectClassStrikeFlats(runeOwner,{...strikingWeapon,weaponCategory:'unarmed'}).length,0);
assert.equal(collectClassStrikeFlats({...runeOwner,feats:[]},strikingWeapon).length,0);
const exemplar7=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',7));
const exemplarOwner={id:'exemplar7',side:'pc' as const,className:'Exemplar',level:7,feats:exemplar7.feats};
assert.deepEqual(collectClassStrikeFlats(exemplarOwner,strikingWeapon),[{source:'Spirit Striking',amount:2,type:'spirit'}]);
assert.equal(collectClassStrikeFlats(exemplarOwner,{...strikingWeapon,weaponCategory:'advanced'}).length,0);
assert.equal(collectClassStrikeFlats({...exemplarOwner,level:6},strikingWeapon).length,0);

import {acquiredClassChoiceRanks} from '../src/lib/sourceClassProgression';
import {nativeAncestryWeaponRank} from '../src/lib/ancestryFeatEffects';
const reaperDraft=createRecommendedDraft('Necromancer',1);
reaperDraft.taggedClassChoices=reaperDraft.taggedClassChoices!.map(c=>c.flag==='fatalMethod'?{...c,value:'Reaper'}:c);
const reaper=buildCharacterSheetFromDraft(reaperDraft);
assert.ok(reaper.feats.some(f=>f.publishedFeatSourceId==='class-features:u9U4ySRgjX77gwsq'));
assert.deepEqual(acquiredClassChoiceRanks('Necromancer',1,reaper.feats),{martial:2,medium:2});
assert.deepEqual(acquiredClassChoiceRanks('Necromancer',1,necromancer.feats),{});
assert.equal(reaper.sheetDetails?.proficiencies?.armor?.medium,2);
assert.equal(nativeAncestryWeaponRank('Necromancer',1,{name:'Longsword',category:'martial',group:'sword',traits:[]},reaper.feats),2);
assert.deepEqual(acquiredClassChoiceRanks('Necromancer',10,reaper.feats),{martial:2,medium:2});
assert.equal(acquiredClassChoiceRanks('Necromancer',11,reaper.feats).martial,4);
assert.deepEqual(acquiredClassChoiceRanks('Necromancer',12,reaper.feats),{martial:4,medium:2});
assert.equal(acquiredClassChoiceRanks('Necromancer',13,reaper.feats).medium,4);
assert.deepEqual(acquiredClassChoiceRanks('Necromancer',13,necromancer.feats),{});


// Combat transaction cases are run by the same character regression entry.
import './additional-class-combat.cases';

import './commander-drill.cases';
import './guardian-class-vitality.cases';

import './animist-circle.cases';

import './inventor-innovation.cases';
