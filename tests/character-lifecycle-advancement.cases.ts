import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import type {CharacterSheet} from '../src/types/pf2e';
import {ordinaryFullListCapacity,fullListAdvancementPool,settleFullListPreparedAdvance} from '../src/lib/campaigns/preparedSpellAdvancement';
import {advanceCharacterSpellcasting} from '../src/lib/campaigns/characterSpellAdvancement';
import {getClassProgressionProfile} from '../src/lib/pf2eClassProgression';
import {applyClassSpellRules,ensurePreparedSlots} from '../src/lib/spellcasting';
import {weaponAttributeAdvancement} from '../src/lib/inventoryWeapon';

// Every ordinary full-list rank boundary, including Font growth at 5 and 15.
for(const className of ['Druid','Cleric'] as const){
 let actor=applyClassSpellRules(buildCharacterSheetFromDraft({...createRecommendedDraft(className,1),selectedFeats:[]}));
 const first=ensurePreparedSlots(actor.spellcasters[0]);
 const prepared=first.preparedSlots![1].map((s,i)=>({...s,expended:i===0||i===2&&!!s.font}));
 actor={...actor,spellcasters:[{...first,preparedSlots:{1:prepared},slotsUsed:{1:prepared.filter(s=>s.expended).length}}]};
 const zero={str:0,dex:0,con:0,int:0,wis:0,cha:0};
 const limit=20;
 for(let level=2;level<=limit;level++){
  const prior=fullListAdvancementPool(actor,level);
  assert.ok(prior,className+' admission '+level);
  const projected=advanceCharacterSpellcasting(actor,level,getClassProgressionProfile(className),undefined,actor.attributes,zero,0,[],true).updatedSpellcasters[0];
  const settled=settleFullListPreparedAdvance(prior,projected,level);
  assert.ok(settled,className+' settlement '+level);
  const rank=Math.ceil(level/2),font=className==='Cleric'?(level>=15?6:level>=5?5:4):0;
  assert.equal(settled.slotsMax[rank],ordinaryFullListCapacity(level)[rank]+font);
  assert.equal(settled.preparedSlots![1].filter(s=>!s.font&&s.expended).length,1);
  assert.equal(Object.values(settled.preparedSlots!).flat().filter(s=>s.font&&s.expended).length,className==='Cleric'?1:0);
  assert.equal(Object.values(settled.slotsUsed).reduce((sum,n)=>sum+n,0),className==='Cleric'?2:1);
  actor={...actor,level,spellcasters:[settled]};
 }
 assert.equal(actor.spellcasters[0].slotsMax[10],className==='Cleric'?7:1);
 if(className==='Cleric')assert.equal(actor.spellcasters[0].preparedSlots?.[10]?.filter(s=>s.font).length,6);
 else assert.equal(fullListAdvancementPool(actor,19),undefined);
}
assert.deepEqual(ordinaryFullListCapacity(3),{1:3,2:2});
assert.deepEqual(ordinaryFullListCapacity(20),{1:3,2:3,3:3,4:3,5:3,6:3,7:3,8:3,9:3,10:1});

// Preserve imported weapon residuals while switching to the better finesse
// attribute; positive propulsive damage changes only at even Strength.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4));
 const actor={...base,attributes:{...base.attributes,str:4,dex:2}};
 const weapon={...base.weapons[0],isRanged:false,traits:['finesse'],attackAttribute:'str' as const};
 assert.deepEqual(weaponAttributeAdvancement(actor,weapon,{...actor.attributes,str:5}),{attackAttribute:'str',attack:1,damage:1});
 assert.deepEqual(weaponAttributeAdvancement(actor,weapon,{...actor.attributes,dex:5}),{attackAttribute:'dex',attack:1,damage:0});
 const bow={...weapon,isRanged:true,traits:['propulsive'],attackAttribute:'dex' as const};
 assert.equal(weaponAttributeAdvancement(actor,bow,{...actor.attributes,str:5}).damage,0);
 assert.equal(weaponAttributeAdvancement(actor,bow,{...actor.attributes,str:6}).damage,1);
 const thrown={...bow,traits:['thrown 20 ft.']};
 assert.equal(weaponAttributeAdvancement(actor,thrown,{...actor.attributes,str:5}).damage,1);
 const advanced=applyPf2eLevelUp({...actor,weapons:[{...weapon,id:'opaque-finesse'}]},['str','dex','con','wis']);
 assert.equal(advanced.weapons[0].attackAttribute,'str');
 assert.equal(advanced.weapons[0].damageBonus,weapon.damageBonus+(advanced.attributes.str-actor.attributes.str));
}

import {planAutomaticPf2eLevelUp,applyAutomaticPf2eLevelUp,applyPf2eLevelUpDraft} from '../src/lib/campaigns/characterAdvancement';
import {createLevelAdvancementDraft,saveLevelAdvancementDraft} from '../src/lib/campaigns/levelAdvancementDraft';

// Automatic intent must round-trip through explicit settlement, acquire
// all source entitlements, preserve ownership, and not modify the old actor.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const actor:CharacterSheet={...base,feats:[],specials:[],spellcasters:[],xp:1000};
 const snapshot=JSON.stringify(actor);
 const plan=planAutomaticPf2eLevelUp(actor);
 assert.ok(plan.ok);
 assert.deepEqual(planAutomaticPf2eLevelUp(actor),plan);
 if(plan.ok){
  const manual=applyPf2eLevelUpDraft(actor,plan.draft);
  const auto=applyAutomaticPf2eLevelUp(actor);
  assert.ok(manual.ok&&auto.ok);
  assert.equal(auto.character.level,3);
  assert.deepEqual(auto.character.feats,manual.character.feats);
  assert.deepEqual(auto.character.skills,manual.character.skills);
  assert.deepEqual(auto.character.weapons,manual.character.weapons);
  assert.ok(auto.character.feats.some(f=>f.name==='Bravery'));
  assert.equal(plan.draft.featChoices.length,1);
  assert.equal(plan.draft.skillChoices.length,1);
  assert.equal(applyPf2eLevelUpDraft(auto.character,plan.draft).ok,false);
 }
 assert.equal(JSON.stringify(actor),snapshot);
 const saved=saveLevelAdvancementDraft(actor,createLevelAdvancementDraft(actor)!);
 assert.equal(planAutomaticPf2eLevelUp(saved).ok,false);
 const blocked=applyAutomaticPf2eLevelUp({...actor,level:20});
 assert.equal(blocked.ok,false);
}

import {sourceClassRankFloor,sourceClassRankDeltas,sourceWeaponSpecializationLevels} from '../src/lib/sourceClassProgression';
import {allClassSourceNames} from '../src/lib/characterSourceFacts';
import {getClassWeaponRank,getStandardSlotsForRankAtLevel} from '../src/lib/pf2eClassProgression';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-class-static-ranks.mjs','--check']);
for(const name of allClassSourceNames()){
 const first=sourceClassRankFloor(name,1);
 assert.ok(first,name);
 for(let level=2;level<=20;level++){
  const previous=sourceClassRankFloor(name,level-1),next=sourceClassRankFloor(name,level),deltas=sourceClassRankDeltas(name,level-1,level);
  assert.ok(previous&&next&&deltas,name+' '+level);
  for(const key of ['simple','martial','advanced','unarmed','unarmored','light','medium','heavy','fortitude','reflex','will','perception','spellcasting','classDC']){
   assert.ok([0,2,4,6,8].includes(next[key]),name+' '+key+' '+level);
   assert.equal(deltas[key],next[key]-previous[key]);
  }
 }
}
for(const name of ['Guardian','Commander','Exemplar','Runesmith']){
 const profile=getClassProgressionProfile(name);
 assert.equal(profile.isFullCaster,false);
 assert.equal(profile.isBoundedCaster,false);
 assert.equal(getStandardSlotsForRankAtLevel(20,10,profile),0);
 assert.equal(getClassWeaponRank(name,5,'martial','sword'),4);
 assert.equal(getClassWeaponRank(name,13,'martial','sword'),6);
}
assert.equal(sourceClassRankFloor('Guardian',5)?.heavy,4);
assert.equal(sourceClassRankFloor('Guardian',5)?.unarmored,2);
assert.equal(sourceClassRankFloor('Guardian',15)?.heavy,8);
assert.equal(sourceClassRankFloor('Commander',17)?.heavy,6);
assert.equal(sourceClassRankFloor('Runesmith',19)?.classDC,8);
assert.deepEqual(sourceWeaponSpecializationLevels('Summoner'),[13]);
assert.deepEqual(sourceWeaponSpecializationLevels('Exemplar'),[]);

import {preparedBookRequirements,suggestPreparedBook,settlePreparedBook} from '../src/lib/campaigns/preparedBookAdvancement';
for(const className of ['Wizard','Witch','Magus'] as const){
 const draft=createRecommendedDraft(className,1);
 let actor=buildCharacterSheetFromDraft({...draft,...(className==='Wizard'?{subclassName:'School of Unified Magical Theory' as const,wizardThesis:'Spell Substitution' as const}:{}),selectedFeats:[]});
 // Recommended Unified Theory is distinct from a curriculum school: ensure
 // its additional known rank-one spell is included in the creation fixture.
 // Retain the pre-Impossible-Magic compatibility fixture: missing marker is legacy.
 const initial=ensurePreparedSlots(className==='Magus'?{...actor.spellcasters[0],magusSlotModel:undefined}:actor.spellcasters[0]);
 const known=initial.spells;
 const knownNames=new Set(known.map(s=>s.name));
 if(className==='Wizard'&&known.filter(s=>s.rank===1).length<6){
  const extra=listCompendiumSpells(s=>s.r===1&&s.tr.includes('arcane')&&!!s.sourceId&&!s.fo&&(!s.ra||s.ra==='common')&&!knownNames.has(s.n))
   .map(s=>resolveSpellEntry(s.n,1,'arcane',1)).find(s=>!!s.publishedSpellSourceId);
  assert.ok(extra);
  initial.spells=[...known,extra];
 }
 initial.preparedSlots={1:initial.preparedSlots![1].map((s,i)=>({...s,expended:i===0}))};
 initial.slotsUsed={1:1};
 actor={...actor,spellcasters:[initial]};
 for(let level=2;level<=(className==='Magus'?6:20);level++){
  const req=preparedBookRequirements(actor,level);
  assert.ok(req,className+' book admission '+level);
  const choices=suggestPreparedBook(req,level);
  assert.ok(choices,className+' book choices '+level);
  const count=req.pool.spells.length;
  const projected={...req.pool,slotsMax:req.capacity};
  const settled=settlePreparedBook(req,projected,level,choices);
  assert.ok(settled.ok,className+' book settlement '+level);
  assert.equal(settled.pool.spells.length,count+2);
  assert.equal(Object.values(settled.pool.slotsUsed).reduce((a,b)=>a+b,0),1);
  if(className!=='Magus'||level<5)assert.ok(settled.pool.preparedSlots![1][0].expended);
  if(className==='Magus'&&level>=5)assert.equal(settled.pool.preparedSlots![1],undefined);
  assert.equal(settlePreparedBook(req,projected,level,{ordinarySourceIds:[choices.ordinarySourceIds[0],choices.ordinarySourceIds[0]]}).ok,false);
  actor={...actor,level,spellcasters:[settled.pool]};
 }
}

import {listCompendiumSpells} from '../src/lib/pf2eRulesCompendium';

import {resolveSpellEntry} from '../src/lib/pf2eCompendium';

import {advancementParameterOptions,validateAdvancementParameter} from '../src/lib/advancementFeatParameters';
import {advancementFeatCandidates,advancementFeatSlots,settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {classifyImportedFeat as acquireKnowledgeFeat} from '../src/lib/pf2eCompendium';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const feat=lookupCompendiumFeat('Automatic Knowledge')!;
 const actor={...base,feats:[acquireKnowledgeFeat('Assurance','Skill',1,'society'),acquireKnowledgeFeat('Assurance','Skill',1,'athletics')],skills:{...base.skills,society:{...base.skills.society,profRank:4 as const},athletics:{...base.skills.athletics,profRank:4 as const}}};
 assert.deepEqual(advancementParameterOptions(actor,feat)?.options,['society']);
 assert.equal(validateAdvancementParameter(actor,feat,'society').ok,true);
 assert.equal(validateAdvancementParameter(actor,feat,'athletics').ok,false);
 assert.equal(validateAdvancementParameter({...actor,feats:[]},feat,'society').ok,false);
 const slot=advancementFeatSlots(actor.className,actor.level)!.findIndex(s=>s.kind==='skill');
 assert.equal(advancementFeatCandidates(actor,slot,[feat])[0]?.status,'choice-required');
 const classSlot=advancementFeatSlots(actor.className,actor.level)!.findIndex(s=>s.kind==='class');
 const settled=settleAdvancementFeatChoices(actor,[{slotIndex:classSlot,sourceId:lookupCompendiumFeat('Sudden Charge')!.sourceId!},{slotIndex:slot,sourceId:feat.sourceId!,extra:'society'}]);
 assert.ok(settled.ok);
 const acquired=settled.acquired.find(f=>f.publishedFeatSourceId===feat.sourceId);
 assert.ok(acquired);
 assert.equal(acquired.extra?.toLowerCase(),'society');
 assert.ok(acquired.slot);
 const owned={...actor,feats:[...actor.feats,acquireKnowledgeFeat('Automatic Knowledge','Skill',2,'society')]};
 assert.equal(validateAdvancementParameter(owned,feat,'society').ok,false);
}

{
 // Fresh native prepared class sheets must enter the campaign with an explicit
 // ledger, without visiting the daily preparation screen first.
 for(const className of ['Druid','Magus','Witch','Cleric'] as const){
  const pc=buildCharacterSheetFromDraft(createRecommendedDraft(className,1));
  const sc=pc.spellcasters.find(s=>s.castingSource==='class')!;
  assert.ok(sc?.preparedSlots,className+' fresh preparation ledger');
  assert.ok(Array.isArray(sc.preparedCantrips));
  for(const [rank,max] of Object.entries(sc.slotsMax)){
   const slots:NonNullable<CharacterSheet['spellcasters'][number]['preparedSlots']>[number]=sc.preparedSlots![Number(rank)];
   assert.equal(slots.length,max,className+' initial slot capacity');
   assert.equal(slots.filter(s=>s.expended).length,0);
   assert.equal(sc.slotsUsed[Number(rank)]??0,0);
  }
  if(className==='Druid'||className==='Cleric')assert.ok(fullListAdvancementPool(pc,2),className+' fresh advancement admission');
  else assert.ok(preparedBookRequirements(pc,2),className+' fresh book admission');
 }
 // Do not fabricate a school approval merely by initializing ordinary slots.
 const wizard=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',1));
 assert.ok(wizard.spellcasters[0].preparedSlots);
 assert.equal(wizard.spellcasters[0].curriculum,undefined);
 assert.equal(preparedBookRequirements(wizard,2),undefined);
}

import {mandatoryClassChoiceOptions} from '../src/lib/campaigns/classAdvancementChoices';
import {settleChampionBlessing} from '../src/lib/campaigns/championBlessingAdvancement';
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Champion',2));
 const choice=mandatoryClassChoiceOptions(pc,3).find(c=>c.flag==='blessing');
 assert.ok(choice?.options.includes('shield'));
 assert.ok(choice?.options.includes('swiftness'));
 const projected={...pc,level:3,shield:{...pc.shield!,currentHp:pc.shield!.maxHp-4}};
 const shield=settleChampionBlessing(pc,projected,'shield');
 assert.ok(shield);
 assert.equal(shield.character.championBlessing?.kind,'shield');
 assert.equal(shield.character.shield!.maxHp-shield.character.shield!.currentHp,4);
 assert.equal(shield.child.publishedFeatSourceId,'class-features:QQP0mu0cyWIwNUh9');
 const swift=settleChampionBlessing(pc,projected,'swiftness');
 assert.ok(swift);
 assert.equal(swift.character.shield,projected.shield);
 assert.equal(swift.child.publishedFeatSourceId,'class-features:Z6E1O8X7CFcyczB1');
 const armament=choice!.options.find(v=>v.startsWith('armament:'));
 assert.ok(armament);
 const arm=settleChampionBlessing(pc,projected,armament);
 assert.ok(arm);
 assert.equal(arm.character.championBlessing?.kind,'armament');
 assert.ok(arm.character.weapons.find(w=>w.id===armament.slice(9))?.propertyRunes.some(r=>r.name==='Ghost Touch'));
 assert.equal(settleChampionBlessing(pc,projected,'armament:unowned'),undefined);
 assert.equal(settleChampionBlessing(pc,{...projected,shield:{...projected.shield!,hardness:99}},'shield'),undefined);
}

import {ownedDamageDefenses} from '../src/lib/rules/imports/ownedDamageDefenses';
{
 // Toxicologist Field Discovery's sole unconditional Resistance rule
 // should be admitted by the generic owned-defense registry, not a second
 // hard-coded resistance contribution.
 const feature={id:'field-discovery-toxicologist',name:'Field Discovery (Toxicologist)',category:'Feature' as const,
 level:5,actions:'passive' as const,publishedFeatSourceId:'class-features:6zo2PJGYoig7nFpR',ruleStatus:'resolved' as const,summary:'',sourceBook:'Pathfinder Player Core 2'};
 const owner={id:'toxicologist-probe',side:'pc' as const,level:5,feats:[feature]};
 assert.ok(ownedDamageDefenses(owner).resistances.some(r=>r.type==='poison'&&r.value===2));
 assert.ok(ownedDamageDefenses({...owner,level:10}).resistances.some(r=>r.type==='poison'&&r.value===5));
 assert.equal(ownedDamageDefenses({...owner,level:4}).resistances.length,0);
 assert.equal(ownedDamageDefenses({...owner,feats:[]}).resistances.length,0);
}

import {kineticistForkOptions,settleKineticistFork} from '../src/lib/campaigns/kineticistThresholdAdvancement';
import {knownKineticElements} from '../src/lib/playerRules';
{
 const actor=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Fire Gate'});
 const options=kineticistForkOptions(actor);
 assert.ok(options.length>0);
 assert.ok(options.every(o=>!o.startsWith('Fork: Fire')));
 const chosen=options[0];
 const result=settleKineticistFork(actor,{...actor,level:5},chosen);
 assert.ok(result);
 const elements=knownKineticElements([result.character.subclass??'',...result.character.specials]);
 assert.ok(elements.includes('fire'));
 assert.equal(elements.length,2);
 assert.equal(result.children.length,2);
 assert.equal(result.children[1].slot,"Gate's Threshold 5");
 assert.ok(result.children.every(c=>!!c.publishedFeatSourceId));
 assert.equal(settleKineticistFork(actor,{...actor,level:5},'forged'),undefined);
 assert.equal(kineticistForkOptions({...actor,level:3}).length,0);
}

import {secondImplementOptions,settleSecondImplement} from '../src/lib/campaigns/secondImplementAdvancement';
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Thaumaturge',4));
 const options=secondImplementOptions(pc);
 assert.ok(options.includes('Chalice'));
 assert.ok(options.includes('Wand (Fire)'));
 const picked=settleSecondImplement(pc,{...pc,level:5},'Wand (Fire)');
 assert.ok(picked);
 assert.deepEqual(picked.character.secondImplement,{kind:'wand',wandType:'fire'});
 assert.equal(picked.character.thaumaturgeImplementWeaponId,pc.thaumaturgeImplementWeaponId);
 assert.equal(picked.children.length,2);
 assert.equal(settleSecondImplement(pc,{...pc,level:5},'Weapon'),undefined);
 assert.equal(secondImplementOptions({...pc,subclass:'Chalice Implement',specials:['Chalice Implement']}).includes('Chalice'),false);
}

import {kineticistThresholdOptions} from '../src/lib/campaigns/kineticistThresholdAdvancement';
import {resolveDamagePackets} from '../src/lib/damagePackets';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Fire Gate'});
 const expand=kineticistThresholdOptions(pc).find(v=>v.startsWith('Expand: Fire resistance'));
 assert.ok(expand);
 const result=settleKineticistFork(pc,{...pc,level:5},expand);
 assert.ok(result);
 assert.deepEqual(result.character.specials,pc.specials);
 const junction=result.children.find(f=>f.publishedFeatSourceId==='class-features:jx70hPakuTgB3lM5')!;
 assert.equal(junction.extra,'resistance:fire');
 const parent={...junction,id:'threshold-parent-test',name:"Gate's Threshold",publishedFeatSourceId:'class-features:vEiENk0IzuzRQesp',extra:expand};
 const owner={id:'junction-probe',side:'pc' as const,className:'Kineticist',level:5,playerSubclass:'Fire Gate',
  kineticAuraActive:true,feats:[parent,junction],weaknesses:[],resistances:[],immunities:[]};
 assert.equal(resolveDamagePackets(owner,[{type:'fire',amount:12}]).total,7);
 assert.equal(resolveDamagePackets(owner,[{type:'cold',amount:12}]).total,7);
 assert.equal(resolveDamagePackets(owner,[{type:'acid',amount:12}]).total,12);
 assert.equal(resolveDamagePackets({...owner,kineticAuraActive:false},[{type:'fire',amount:12}]).total,12);
 assert.equal(resolveDamagePackets({...owner,feats:[junction]},[{type:'fire',amount:12}]).total,12);
}

// Terrain Stalker retains distinct terrain choices and requires trained Stealth.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const feat=lookupCompendiumFeat('Terrain Stalker')!;
 const actor={...base,feats:[],skills:{...base.skills,stealth:{...base.skills.stealth,profRank:2 as const}}};
 assert.deepEqual(advancementParameterOptions(actor,feat)?.options,['rubble','snow','underbrush']);
 const skillSlot=advancementFeatSlots(actor.className,2)!.findIndex(s=>s.kind==='skill');
 const classSlot=advancementFeatSlots(actor.className,2)!.findIndex(s=>s.kind==='class');
 const selected=settleAdvancementFeatChoices(actor,[{slotIndex:classSlot,sourceId:lookupCompendiumFeat('Sudden Charge')!.sourceId!},{slotIndex:skillSlot,sourceId:feat.sourceId!,extra:'rubble'}]);
 assert.ok(selected.ok);
 assert.equal(selected.acquired.find(f=>f.publishedFeatSourceId===feat.sourceId)?.extra,'rubble');
 const chosen={...actor,feats:[acquireKnowledgeFeat('Terrain Stalker','Skill',1,'rubble')]};
 assert.deepEqual(advancementParameterOptions(chosen,feat)?.options,['snow','underbrush']);
 assert.equal(validateAdvancementParameter(chosen,feat,'rubble').ok,false);
}
