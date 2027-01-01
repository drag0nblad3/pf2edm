import './party-l6-levels.cases';
import './character-statistics.cases';
import assert from 'node:assert/strict';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { applyPf2eLevelUp, applyPf2eLevelUpDraft, previewPf2eLevelUpDraft } from '../src/lib/campaigns/characterAdvancement';
import { createLevelAdvancementDraft, saveLevelAdvancementDraft, resumeLevelAdvancementDraft, discardLevelAdvancementDraft } from '../src/lib/campaigns/levelAdvancementDraft';
import type { CharacterSheet } from '../src/types/pf2e';
const fighter=createStarterRoster().find(c=>c.className==='Fighter')!;
const pc:CharacterSheet={...fighter,source:'builder',level:2,pathbuilderBlueprint:undefined,feats:[],specials:[],spellcasters:[],maxHp:30,currentHp:20,xp:1000,skills:{...fighter.skills,arcana:{profRank:0,modifier:fighter.attributes.int}}};
const toughness=lookupCompendiumFeat('Toughness')!;
assert.ok(toughness.sourceId);
const empty=createLevelAdvancementDraft(pc)!;
const draft={...empty,skillChoices:[{kind:'skill' as const,skill:'arcana' as const}],featChoices:[{slotIndex:0,sourceId:toughness.sourceId!}]};
const saved=saveLevelAdvancementDraft(pc,draft);
const reloaded=JSON.parse(JSON.stringify(saved)) as CharacterSheet;
assert.deepEqual(resumeLevelAdvancementDraft(reloaded),draft);
assert.equal(applyPf2eLevelUp(reloaded).level,2,'Legacy caller must not bypass a saved draft');
assert.equal(discardLevelAdvancementDraft(reloaded).levelAdvancementDraft,undefined);
const before=JSON.stringify(reloaded);
const blocked=applyPf2eLevelUpDraft(reloaded,{...draft,featChoices:[]});
assert.equal(blocked.ok,false);
assert.equal(blocked.character,reloaded);
assert.equal(JSON.stringify(reloaded),before);
const preview=previewPf2eLevelUpDraft(reloaded,draft);
const result=applyPf2eLevelUpDraft(reloaded,draft);
assert.equal(result.ok,true);
if(result.ok){
 const next=result.character;
 assert.equal(next.level,3);
 assert.equal(next.levelAdvancementDraft,undefined);
 assert.equal(next.skills.arcana.profRank,2);
 assert.equal(next.skills.arcana.modifier,pc.attributes.int+5);
 assert.equal(next.feats.find(f=>f.name==='Bravery')?.publishedFeatSourceId,'class-features:GJKJafDGuX4BeAeN');
 assert.equal(next.feats.find(f=>f.name==='Toughness')?.publishedFeatSourceId,toughness.sourceId);
 assert.equal(next.maxHp,preview.newMaxHp);
 assert.equal(next.maxHp-next.currentHp,10);
 assert.equal(next.xp,0);
 assert.equal(next.levelHistory?.at(-1)?.level,3);
 assert.equal(applyPf2eLevelUpDraft(next,draft).ok,false);
 assert.deepEqual(next.weapons.map(w=>[w.potency,w.striking]),pc.weapons.map(w=>[w.potency,w.striking]));
}
assert.equal(JSON.stringify(reloaded),before);
{
 // Training a skill at a level-up brings its kit, unless the draft declines it; an expert already has theirs.
 const unkitted={...pc,equipment:pc.equipment.filter(n=>!/Toolkit/.test(n)),inventory:undefined,skills:{...pc.skills,medicine:{profRank:0 as const,modifier:0}}};
 const learn=(skill:'medicine'|'arcana',skillKits?:object)=>{const r=applyPf2eLevelUpDraft(unkitted,{...draft,skillChoices:[{kind:'skill' as const,skill}],...(skillKits?{skillKits}:{})});assert.ok(r.ok);return r;};
 const medic=learn('medicine');
 assert.ok(medic.character.equipment.includes("Healer's Toolkit")&&medic.preview.highlights.includes("Gear: Healer's Toolkit"));
 assert.ok(!learn('medicine',{healing:false}).character.equipment.includes("Healer's Toolkit"));
 assert.ok(!learn('arcana').character.equipment.some(n=>/Toolkit/.test(n)));
}
console.log('Shared explicit advancement transaction, persistence, authorization boundary, rollback and level history passed');

import {settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';
const assurance=lookupCompendiumFeat('Assurance')!,additionalLore=lookupCompendiumFeat('Additional Lore')!,training=lookupCompendiumFeat('Skill Training')!;
const target={...pc,level:3,attributes:{...pc.attributes,int:1},skills:{...pc.skills,arcana:{profRank:2 as const,modifier:6},athletics:{profRank:0 as const,modifier:2}},lores:[]};
const assure=settleAdvancementFeatChoices(target,[{slotIndex:0,sourceId:assurance.sourceId!,extra:'arcana'}]);
assert.equal(assure.ok,true);
if(assure.ok)assert.equal(assure.acquired[0].extra,'arcana');
assert.equal(settleAdvancementFeatChoices(target,[{slotIndex:0,sourceId:assurance.sourceId!,extra:'athletics'}]).ok,false);
assert.equal(settleAdvancementFeatChoices(target,[{slotIndex:0,sourceId:assurance.sourceId!}]).ok,false);
const loreGrant=settleAdvancementFeatChoices(target,[{slotIndex:0,sourceId:additionalLore.sourceId!,extra:'Sailing Lore'}]);
assert.equal(loreGrant.ok,true);
if(loreGrant.ok)assert.deepEqual(loreGrant.character.lores,[{name:'Sailing Lore',profRank:4,modifier:8}]);
const train=settleAdvancementFeatChoices(target,[{slotIndex:0,sourceId:training.sourceId!,extra:'athletics'}]);
assert.equal(train.ok,true);
if(train.ok)assert.deepEqual(train.character.skills.athletics,{profRank:2,modifier:7});
assert.equal(settleAdvancementFeatChoices(target,[{slotIndex:0,sourceId:training.sourceId!,extra:'arcana'}]).ok,false);
assert.equal(target.skills.athletics.profRank,0);

import {advancementFeatCandidates} from '../src/lib/advancementFeatChoices';
const options=advancementFeatCandidates(target,0).find(c=>c.feat.sourceId===assurance.sourceId);
assert.equal(options?.status,'choice-required');
assert.ok(options?.parameterChoices?.options.includes('arcana'));
assert.ok(!options?.parameterChoices?.options.includes('athletics'));
const fencer={...target,className:'Swashbuckler',subclass:'Fencer',skills:{...target.skills,deception:{profRank:2 as const,modifier:6},acrobatics:{profRank:2 as const,modifier:6}}};
const restricted=advancementFeatCandidates(fencer,0).find(c=>c.feat.sourceId===assurance.sourceId);
assert.ok(restricted?.parameterChoices?.options.includes('deception'));
assert.ok(restricted?.parameterChoices?.options.includes('acrobatics'));
assert.ok(!restricted?.parameterChoices?.options.includes('arcana'));
const general=advancementFeatCandidates(fencer,1).find(c=>c.feat.sourceId===assurance.sourceId);
assert.ok(general?.parameterChoices?.options.includes('arcana'));

import {mandatoryClassChoiceOptions,resolveClassAdvancementChoices,fighterWeaponChoiceDelta} from '../src/lib/campaigns/classAdvancementChoices';
import {stageDirectClassFeatures,levelAdvancementRequirements} from '../src/lib/campaigns/levelAdvancementDraft';
import {mundaneWeaponProfile} from '../src/lib/inventoryWeapon';
import {WEAPON_CATALOG} from '../src/data/characterBuilder/equipment';
const masterySource='class-features:gApJtAdNb9ST4Ms9',legendSource='class-features:F5VenhIQMDkeGvmV';
const levelFour={...pc,level:4,ancestry:'Human',heritage:'Versatile Human',fighterWeaponGroup:undefined,
 weapons:WEAPON_CATALOG.filter(w=>['longsword','battleaxe'].includes(w.id)).map(w=>mundaneWeaponProfile(w,'wpn-b-'+w.id,'Fighter',4,pc.attributes,4,false))};
const mastery={sourceId:masterySource,flag:'fighterWeaponMastery',value:'sword'};
assert.ok(mandatoryClassChoiceOptions(levelFour,5)[0].options.includes('sword'));
assert.equal(resolveClassAdvancementChoices(levelFour,5,[]).ok,false);
assert.equal(resolveClassAdvancementChoices(levelFour,5,[{...mastery,value:'forged'}]).ok,false);
assert.equal(resolveClassAdvancementChoices(levelFour,5,[{...mastery,sourceId:legendSource}]).ok,false);
assert.equal(resolveClassAdvancementChoices({...levelFour,className:'Rogue'},5,[mastery]).ok,false);
assert.deepEqual(fighterWeaponChoiceDelta(levelFour,levelFour.weapons[0],5,'sword'),{attack:3,damage:0});
assert.deepEqual(fighterWeaponChoiceDelta(levelFour,levelFour.weapons[1],5,'sword'),{attack:1,damage:0});
const masteryDraft={...createLevelAdvancementDraft(levelFour)!,classChoices:[mastery]};
assert.equal(levelAdvancementRequirements(levelFour,masteryDraft)?.classChoices[0].sourceId,masterySource);
const featureStage=stageDirectClassFeatures(levelFour,{...levelFour,level:5,fighterWeaponGroup:'sword'},masteryDraft);
assert.equal(featureStage.ok,true);
if(featureStage.ok){
 assert.equal(featureStage.unresolved.length,0);
 assert.equal(featureStage.character.feats.find(f=>f.publishedFeatSourceId===masterySource)?.extra,'sword');
}
assert.equal(stageDirectClassFeatures(levelFour,{...levelFour,level:5,fighterWeaponGroup:'axe'},masteryDraft).ok,false);
const twelfth={...levelFour,level:12,fighterWeaponGroup:'sword' as const};
const legend={sourceId:legendSource,flag:'weaponLegend',value:'axe'};
assert.equal(resolveClassAdvancementChoices(twelfth,13,[legend]).ok,true);
assert.deepEqual(fighterWeaponChoiceDelta(twelfth,twelfth.weapons[0],13,'axe'),{attack:1,damage:0});
assert.deepEqual(fighterWeaponChoiceDelta(twelfth,twelfth.weapons[1],13,'axe'),{attack:5,damage:2});

import {getClassWeaponRank} from '../src/lib/pf2eClassProgression';
assert.equal(getClassWeaponRank('Fighter',19,'martial','axe','sword'),8);
assert.equal(getClassWeaponRank('Fighter',19,'advanced','axe','sword'),6);
assert.equal(getClassWeaponRank('Fighter',18,'martial','axe','sword'),6);
assert.deepEqual(fighterWeaponChoiceDelta({...levelFour,level:18,fighterWeaponGroup:'sword'},levelFour.weapons[1],19,'sword'),{attack:3,damage:2});
const completeMasteryDraft={...masteryDraft,boosts:['str','dex','con','wis'] as const,skillChoices:[{kind:'skill' as const,skill:'arcana' as const}]};
const masteryCandidate=advancementFeatCandidates({...levelFour,level:5},0).find(c=>c.status==='eligible'&&c.feat.sourceId);
assert.ok(masteryCandidate?.feat.sourceId,'At least one eligible Human ancestry feat must exist');
const complete={...completeMasteryDraft,boosts:[...completeMasteryDraft.boosts],featChoices:[{slotIndex:0,sourceId:masteryCandidate!.feat.sourceId!}]};
const upgraded=applyPf2eLevelUpDraft(levelFour,complete);
assert.equal(upgraded.ok,true);
if(upgraded.ok){
 assert.equal(upgraded.character.fighterWeaponGroup,'sword');
 assert.equal(upgraded.character.feats.find(f=>f.publishedFeatSourceId===masterySource)?.extra,'sword');
 assert.equal(upgraded.character.weapons[0].attackBonus-levelFour.weapons[0].attackBonus,3+upgraded.character.attributes.str-levelFour.attributes.str);
 assert.equal(upgraded.character.weapons[1].attackBonus-levelFour.weapons[1].attackBonus,1+upgraded.character.attributes.str-levelFour.attributes.str);
 assert.deepEqual(upgraded.character.weapons.map(w=>[w.potency,w.striking]),levelFour.weapons.map(w=>[w.potency,w.striking]));
}
assert.equal(applyPf2eLevelUpDraft(levelFour,{...complete,classChoices:[]}).ok,false);
assert.equal(applyPf2eLevelUpDraft({...levelFour,weapons:[{...levelFour.weapons[0],id:'opaque',equipmentSourceId:undefined}]},complete).ok,false);

const doctrineParent='class-features:OnfrrwCfDFCFw0tc';
for(const [subclass,child] of [['Warpriest','class-features:D34mPo29r1J3DPaX'],['Cloistered Cleric','class-features:sa7BWfnyCswAvBVa']] as const){
 const cleric={...pc,className:'Cleric',subclass,feats:[],level:2};
 const clericDraft=createLevelAdvancementDraft(cleric)!;
 const projected={...cleric,level:3};
 const settled=stageDirectClassFeatures(cleric,projected,clericDraft);
 assert.equal(settled.ok,true);
 if(settled.ok){
  assert.equal(settled.unresolved.length,0);
  assert.equal(settled.character.feats.filter(f=>f.publishedFeatSourceId===doctrineParent).length,1);
  assert.equal(settled.character.feats.filter(f=>f.publishedFeatSourceId===child).length,1);
  const replay=stageDirectClassFeatures(cleric,settled.character,clericDraft);
  assert.equal(replay.ok,true);
  if(replay.ok)assert.equal(replay.character.feats.length,settled.character.feats.length);
  const conflicting={...projected,feats:[{...settled.character.feats.find(f=>f.publishedFeatSourceId===child)!,publishedFeatSourceId:'class-features:foreign'}]};
  const rejected=stageDirectClassFeatures(cleric,conflicting,clericDraft);
  assert.equal(rejected.ok,true);
  if(rejected.ok){
   assert.ok(rejected.unresolved.some(g=>g.sourceId===doctrineParent));
   assert.ok(!rejected.character.feats.some(f=>f.publishedFeatSourceId===doctrineParent));
  }
 }
 assert.equal(cleric.feats.length,0);
}
const unknownCleric={...pc,className:'Cleric',subclass:'Unknown',feats:[],level:2};
const unresolvedDoctrine=stageDirectClassFeatures(unknownCleric,{...unknownCleric,level:3},createLevelAdvancementDraft(unknownCleric)!);
assert.equal(unresolvedDoctrine.ok,true);
if(unresolvedDoctrine.ok)assert.ok(unresolvedDoctrine.unresolved.some(g=>g.sourceId===doctrineParent));

import {fullListAdvancementPool} from '../src/lib/campaigns/preparedSpellAdvancement';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {applyClassSpellRules,ensurePreparedSlots} from '../src/lib/spellcasting';
for(const subclass of ['Warpriest','Cloistered Cleric']){
 const built=applyClassSpellRules(buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',2),subclassName:subclass,selectedFeats:[]}));
 const prior=ensurePreparedSlots(built.spellcasters[0]);
 assert.ok(prior.preparedSlots?.[1]?.length);
 const spent={...prior,preparedSlots:{1:prior.preparedSlots![1].map((s,i)=>({...s,expended:i===0||i===3}))},slotsUsed:{1:2}};
 const actor={...built,spellcasters:[spent]};
 assert.ok(fullListAdvancementPool(actor,3));
 const pick={...createLevelAdvancementDraft(actor)!,skillChoices:[{kind:'lore' as const,name:'Architecture'}],featChoices:[{slotIndex:0,sourceId:toughness.sourceId!}]};
 const settled=applyPf2eLevelUpDraft(actor,pick);
 assert.equal(settled.ok,true);
 if(settled.ok){
  const caster=settled.character.spellcasters[0];
  assert.equal(caster.slotsMax[1],3);
  assert.equal(caster.slotsMax[2],6);
  assert.deepEqual(caster.preparedSlots?.[1],spent.preparedSlots[1].filter(s=>!s.font));
  assert.deepEqual(caster.preparedSlots?.[2]?.filter(s=>!s.font),[{spellName:null,expended:false},{spellName:null,expended:false}]);
  assert.equal(caster.preparedSlots?.[2]?.filter(s=>s.font&&s.expended).length,1);
  assert.equal(caster.slotsUsed[1],1);
  assert.equal(caster.slotsUsed[2],1);
  assert.equal(settled.character.feats.filter(f=>f.publishedFeatSourceId===doctrineParent).length,1);
  assert.equal(caster.spells.filter(s=>s.rank===2&&!s.isFocus).length,spent.spells.filter(s=>s.rank===2&&!s.isFocus).length);
 }
 assert.equal(fullListAdvancementPool({...actor,spellcasters:[{...spent,slotsUsed:{1:0}}]},3),undefined);
}
const druid=buildCharacterSheetFromDraft({...createRecommendedDraft('Druid',2),selectedFeats:[]});
const druidCaster=ensurePreparedSlots(druid.spellcasters[0]);
const druidActor={...druid,spellcasters:[druidCaster]};
assert.ok(fullListAdvancementPool(druidActor,3));
const druidPick={...createLevelAdvancementDraft(druidActor)!,skillChoices:[{kind:'lore' as const,name:'Architecture'}],featChoices:[{slotIndex:0,sourceId:toughness.sourceId!}]};
const advancedDruid=applyPf2eLevelUpDraft(druidActor,druidPick);
assert.equal(advancedDruid.ok,true);
if(advancedDruid.ok)assert.deepEqual(advancedDruid.character.spellcasters[0].preparedSlots?.[2],[{spellName:null,expended:false},{spellName:null,expended:false}]);

for(const [className,level,parent,child] of [
 ['Magus',19,'class-features:VmPIJomEdmgGrCMS','actions:ip3twMLbinlNAl64'],
 ['Rogue',19,'class-features:SUUdWG0t33VKa5q4','actions:Rlp7ND33yYfxiEWi'],
 ['Kineticist',3,'class-features:jyCEC3eC4B6YaGoy','actions:low5ORd87QeA9Oug'],
 ['Swashbuckler',3,'class-features:Jtn7IugykXDlIoZq','actions:EfjoIuDmtUn4yiow'],
 ['Necromancer',3,'class-features:lnWtf7Pm9mfDNbdu','actions:9KkkDjNz5HMtutwA'],
 ['Thaumaturge',9,'class-features:VdwNvQwq9sHflEwe','actions:HAmGozJwLAal5v82'],
] as const){
 const actor={...pc,className,level:level-1,feats:[]};
 const draft=createLevelAdvancementDraft(actor)!;
 const staged=stageDirectClassFeatures(actor,{...actor,level},draft);
 assert.equal(staged.ok,true);
 if(!staged.ok)continue;
 assert.ok(!staged.unresolved.some(g=>g.sourceId===parent),className);
 assert.equal(staged.character.feats.filter(f=>f.publishedFeatSourceId===parent).length,1);
 assert.equal(staged.character.feats.filter(f=>f.publishedFeatSourceId===child).length,1);
 assert.equal(staged.character.feats.find(f=>f.publishedFeatSourceId===child)?.category,'Feature');
 const again=stageDirectClassFeatures(actor,staged.character,draft);
 assert.equal(again.ok,true);
 if(again.ok)assert.equal(again.character.feats.length,staged.character.feats.length);
 assert.equal(actor.feats.length,0);
}

import {advancementParameterOptions,validateAdvancementParameter,applyAdvancementParameter} from '../src/lib/advancementFeatParameters';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const virtuoso=lookupCompendiumFeat('Virtuosic Performer')!;
const performanceOwner={...target,skills:{...target.skills,performance:{profRank:2 as const,modifier:6}}};
assert.ok(advancementParameterOptions(performanceOwner,virtuoso)?.options.includes('singing'));
assert.equal(advancementParameterOptions({...performanceOwner,skills:{...performanceOwner.skills,performance:{profRank:0,modifier:1}}},virtuoso)?.options.length,0);
assert.equal(validateAdvancementParameter(performanceOwner,virtuoso,'singing').ok,true);
assert.equal(validateAdvancementParameter(performanceOwner,virtuoso,'acrobatics').ok,false);
assert.equal(validateAdvancementParameter(performanceOwner,virtuoso,undefined).ok,false);
const performerGrant=settleAdvancementFeatChoices(performanceOwner,[{slotIndex:0,sourceId:virtuoso.sourceId!,extra:'singing'}]);
assert.equal(performerGrant.ok,true);
if(performerGrant.ok){
 assert.equal(performerGrant.acquired[0].extra,'singing');
 assert.deepEqual(advancementParameterOptions(performerGrant.character,virtuoso)?.options,[]);
}
// Legacy published archetype skill content may not be offered by the
// campaign's selection filter. Exercise the exact parameter contract directly.
const beat=lookupCompendiumFeat('Know the Beat');
if(beat){
 const guardFeat={...classifyImportedFeat('Zephyr Guard Dedication','Archetype',2),publishedFeatSourceId:'feats:UyyrFtPWOo0qvXOv',sourceLink:undefined};
 const guardOwner={...target,feats:[guardFeat]};
 assert.equal(advancementParameterOptions(guardOwner,beat)?.options.length,4);
 assert.deepEqual(advancementParameterOptions(target,beat)?.options,[]);
 assert.equal(validateAdvancementParameter(guardOwner,beat,'Dragon Lore').ok,false);
 const chosen={...classifyImportedFeat(beat.n,'Archetype',3,'Legal Lore'),id:'beat-choice-fixture',slot:'Advancement 3 skill',publishedFeatSourceId:beat.sourceId,sourceLink:undefined};
 const acquired=applyAdvancementParameter({...guardOwner,feats:[guardFeat,chosen]},beat,chosen);
 assert.deepEqual(acquired?.lores,[{name:'Legal Lore',profRank:2,modifier:6}]);
}
