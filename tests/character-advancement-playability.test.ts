import {applySaveFeatures} from '../src/lib/rules/combat/statistics';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import assert from 'node:assert/strict';
import './character-advancement-necromancer.cases';
import './character-advancement-commander-authority.cases';
import {ownedCommanderTacticNames} from '../src/lib/commanderTactics';
import {preparedBookRequirements} from '../src/lib/campaigns/preparedBookAdvancement';
import {projectAnimistAttunement,preserveApparitionExpenditure,animistApparitionOptions} from '../src/lib/rules/spellcasting/animistAttunement';
import {nativeLiteralClassGrants,acquiredClassFeatureEdges,passiveClassEdgeFeat} from '../src/lib/compendium/classFeatureIdentity';
import {mandatoryClassSkillRank,advanceChosenSkills,skillIncreaseChoiceSlots} from '../src/lib/skillAdvancement';
import {collectOwnedWeaponSteps} from '../src/lib/rules/integration/weaponStepRules';
import {ownedFixedWeaponDamage} from '../src/lib/rules/imports/strikeDamageRiders';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {getClassWeaponRank} from '../src/lib/pf2eClassProgression';
import {allClassSourceNames,classAdvancementEntitlements} from '../src/lib/characterSourceFacts';
import {BUILDER_CLASSES,buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {advancementSlotLabel} from '../src/lib/advancementFeatChoices';
import {createCampaignState} from '../src/data/campaigns/factory';
import {CUSTOM_CAMPAIGN_ID} from '../src/data/campaigns/definitions';
import {reviewCampaignLevelUp,commitCampaignLevelUp,persistCampaignLevelDraft,settleCampaignLevelUp} from '../src/lib/campaigns/campaignLevelUp';
import {applyPf2eLevelUpDraft} from '../src/lib/campaigns/characterAdvancement';
import type {CharacterSheet,CampaignState,SaveKey} from '../src/types/pf2e';
import {createCombinedCampaignCharacter,validateCombinedCampaignAcquisitions} from '../src/lib/rules/integration/combinedCampaignAcquisitions';
import {advanceCustomSessionCharacter} from '../src/lib/campaigns/sessionLaunch';
import catalog from '../src/data/compendium/reviewed-restricted-spell-sources.json';

// Follow consecutive real advancement transactions; report blocked levels.
import {magusStudiousBookGrants,remasteredMagusSlotCapacity} from '../src/lib/rules/spellcasting/magusSpellcasting';
import {inheritedEffectSaveDegree} from '../src/lib/rules/imports/inheritedCheckEffects';

import {TOUGH_TO_KILL,guardianDiehardGrant} from '../src/lib/rules/integration/guardianVitality';
import {initializeCombatants,getConditionValue} from '../src/lib/combatEngine';
import {dyingMaximum,settleDyingRecovery} from '../src/lib/rules/integration/dyingState';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {projectPacketDefenses} from '../src/lib/damagePackets';
import {refreshDailyResources} from '../src/lib/dailyResources';
import type {CombatEncounterData} from '../src/types/pf2e';

// Gunslinger weapon ranks are separate from ordinary martial training.
for(const group of ['firearm','crossbow'] as const){
 for(const level of [1,4,5,8]){
  const mastery=level>=5;
  assert.equal(getClassWeaponRank('Gunslinger',level,'simple',group),mastery?6:4);
  assert.equal(getClassWeaponRank('Gunslinger',level,'martial',group),mastery?6:4);
  assert.equal(getClassWeaponRank('Gunslinger',level,'advanced',group),mastery?4:2);
 }
}
for(const level of [1,4,5,8]){
 const rank=level>=5?4:2;
 assert.equal(getClassWeaponRank('Gunslinger',level,'simple','knife'),rank);
 assert.equal(getClassWeaponRank('Gunslinger',level,'martial','sword'),rank);
 assert.equal(getClassWeaponRank('Gunslinger',level,'unarmed','brawling'),rank);
 assert.equal(getClassWeaponRank('Gunslinger',level,'advanced','sword'),0);
}

const TARGET_LEVEL=8;
const allNames=allClassSourceNames();
assert.equal(new Set(allNames).size,allNames.length);
assert.deepEqual([...BUILDER_CLASSES.map(c=>c.name)].sort(),[...allNames].sort(),'Every published class has a native builder');
// Every class-specific assertion below remains in the focused run. Fighter
// supplies the shared martial transaction, Sorcerer spontaneous casting,
// and Alchemist its different resource model. The full census remains
// available locally, on explicit dispatch and on progression-source changes.
const focusedNames=['Fighter','Wizard','Gunslinger','Guardian','Commander','Thaumaturge','Magus','Monk','Sorcerer','Alchemist','Rogue'];
const scope=process.env.CHARACTER_ADVANCEMENT_SCOPE??'full';
assert.ok(scope==='full'||scope==='focused','Invalid advancement scope');
for(const name of focusedNames)assert.ok(allNames.includes(name),name);
const names=scope==='full'?allNames:allNames.filter(name=>focusedNames.includes(name));
const results:{className:string;reached:number;verified:number;blockedAt:number|null;reason:string}[]=[];
const timestamp='2026-12-09T00:00:00.000Z';
for(const className of names){
 if(!BUILDER_CLASSES.some(c=>c.name===className)){
  results.push({className,reached:0,verified:0,blockedAt:1,reason:'No matching native builder class'});
  continue;
 }
 const creationDraft=createRecommendedDraft(className,1);
 let state:CampaignState={...createCampaignState(CUSTOM_CAMPAIGN_ID),activeSessionId:null,roster:[],activePartyIds:[],variantRules:{freeArchetype:false}};
 let actor:CharacterSheet;
 if(className==='Wizard'){
  // Test-only review approval through the production acquisition boundary.
  const school=catalog.schools.find(s=>s.name===creationDraft.subclassName&&s.curriculum!==null)!;
  assert.ok(school);
  const pick={kind:'curriculum' as const,schoolId:school.id,revision:catalog.revision};
  assert.equal(createCombinedCampaignCharacter(state,creationDraft,pick,()=>undefined).ok,false);
  const created=createCombinedCampaignCharacter(state,creationDraft,pick,a=>a);
  assert.ok(created.ok,created.ok?'':created.reason);
  state=created.state;actor=created.character;
  const unapproved={...state,restrictedSpellJournal:undefined};
  const ready={...actor,xp:1000,pendingLevelUp:true};
  assert.equal(reviewCampaignLevelUp({...unapproved,roster:[ready]},ready).ok,false);
  assert.equal(advanceCustomSessionCharacter({...unapproved,roster:[ready]},ready,2),ready);
 }else actor=buildCharacterSheetFromDraft(creationDraft);
 assert.equal(actor.className,className,'Builder must not substitute another class');
 assert.equal(actor.level,1);
 if(className==='Gunslinger'){
  assert.equal(actor.subclass,'Way of the Sniper');
  for(const id of ['class-features:QWXvksGJhOjXbBqi','actions:gBhWEy3ToxQeCLQm','actions:Tlrde2xh7AhesXNB'])assert.ok(actor.feats.some(f=>f.publishedFeatSourceId===id));
  assert.ok(actor.feats.some(f=>f.name==='Covered Reload'&&f.actions===1));
  const encounter:CombatEncounterData={id:'gunslinger-precision',title:'Precision',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
  const slinger=initializeCombatants([actor],encounter,[]).find(c=>c.side==='pc')!;
  const crossbow=slinger.weapons.find(w=>w.group==='crossbow')!;
  assert.ok(crossbow);
  const target={...slinger,id:'precision-target',side:'enemy' as const,x:2};
  const precision=(owner:typeof slinger,w:typeof crossbow,critical=false)=>planStrikeDamage(owner,target,w,[owner,target],1,critical,false,false,undefined,()=>4).precisionDmg;
  assert.equal(precision(slinger,crossbow),2);
  assert.equal(precision(slinger,crossbow,true),4);
  assert.equal(precision(slinger,{...crossbow,group:'firearm'}),4);
  assert.equal(precision(slinger,{...crossbow,traits:[...crossbow.traits,'repeating']}),0);
  assert.equal(precision({...slinger,feats:[]},crossbow),0);
 }
 let reached=1,verified=0,blockedAt:number|null=null,reason='';
 for(let target=2;target<=TARGET_LEVEL;target++){
  actor={...actor,xp:1000,pendingLevelUp:true};
  const campaign={...state,roster:[actor]};
  const original=JSON.stringify(campaign);
  const review=reviewCampaignLevelUp(campaign,actor);
  assert.equal(JSON.stringify(campaign),original,className+' review mutated live state');
  if(!review.ok){
   blockedAt=target;reason=review.reason;
   assert.ok(reason.trim(),className+' blocked without reason');
   assert.equal(commitCampaignLevelUp(campaign,actor.id,undefined,undefined,timestamp),campaign);
   break;
  }
  assert.equal(review.mode,'automatic');
  assert.ok(review.draft,className+' no serializable choices');
  const saved=persistCampaignLevelDraft(campaign,actor.id,review.draft);
  assert.equal(saved.roster[0].level,actor.level);
  const restored=JSON.parse(JSON.stringify(saved)) as typeof campaign;
  // Commit already invokes the same settlement. Only replay the expensive
  // standalone settlement for diagnostics if the actual commit fails.
  const upgraded=commitCampaignLevelUp(restored,actor.id,undefined,undefined,timestamp);
  if(upgraded===restored){
   const settlement=settleCampaignLevelUp(restored,restored.roster[0]);
   assert.fail(className+' L'+target+' commit after reload: '+(!settlement.ok?settlement.reason:'settled without committing'));
  }
  const next=upgraded.roster[0];
  assert.equal(next.id,actor.id);
  assert.equal(next.className,className);
  assert.equal(next.level,target);
  if(target<=4){
   // Verify mandatory grants survive campaign commit independently of elective slots.
   for(const edge of acquiredClassFeatureEdges(className,target).filter(e=>e.level===target)){
    const matches=next.feats.filter(f=>f.category==='Feature'&&f.publishedFeatSourceId===edge.id&&f.level===target);
    assert.equal(matches.length,1,className+' L'+target+' '+edge.sourceName+' missing or duplicated');
   }
   if(className==='Monk'){
    const owner={side:'pc' as const,className,level:target,feats:next.feats,conditions:[]};
    const shot={...next.weapons[0],isRanged:true,traits:['unarmed'],propertyRunes:[]};
    assert.equal(strikeDamageSource(owner,shot)?.magical===true,target>=3);
    assert.notEqual(strikeDamageSource(owner,{...shot,traits:[]})?.magical,true);
   }
  }
  assert.equal(next.maxHp,review.preview.newMaxHp);
  assert.equal(next.xp,0);
  assert.equal(next.levelAdvancementDraft,undefined);
  assert.equal(next.levelHistory?.at(-1)?.level,target);
  assert.equal(upgraded.downtimeLog?.[0]?.activityType,'level_up');
  // A stance feat taken at this level brings its own attack; every weapon already owned keeps its runes.
  assert.deepEqual(next.weapons.filter(w=>actor.weapons.some(o=>o.id===w.id)).map(w=>[w.potency,w.striking]),actor.weapons.map(w=>[w.potency,w.striking]),className+' unintended rune progression');
  const slots=classAdvancementEntitlements(className,target)!.featSlots;
  for(const [index,slot] of slots.entries()){
   const label=advancementSlotLabel(target,index,slot);
   const acquired=next.feats.filter(f=>f.slot===label);
   assert.equal(acquired.length,1,className+' '+label);
   assert.ok(acquired[0].publishedFeatSourceId,className+' missing source identity');
  }
  assert.equal(commitCampaignLevelUp(upgraded,actor.id,undefined,review.draft,timestamp),upgraded,'Stale draft replay');
  assert.equal(JSON.stringify(campaign),original);
  if(className==='Guardian'&&target===3){
   const parent=next.feats.find(f=>f.publishedFeatSourceId===TOUGH_TO_KILL);
   assert.ok(parent&&parent.category==='Feature');
   const grant=guardianDiehardGrant(next);
   assert.ok(grant&&!grant.slot);
   const encounter:CombatEncounterData={id:'guardian-vitality',title:'Guardian vitality',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
   assert.equal(next.daily?.ownedPools?.find(p=>p.sourceId===TOUGH_TO_KILL)?.current,1,'newly acquired pool must be committed at advancement');
   const guardian=initializeCombatants([next],encounter,[]).find(c=>c.side==='pc')!;
   assert.equal(guardian.daily?.ownedPools?.find(p=>p.sourceId===TOUGH_TO_KILL)?.current,1);
   assert.equal(guardian.wornArmorCategory,'medium');
   assert.equal(dyingMaximum(guardian),5);
   assert.ok(projectPacketDefenses(guardian).resistances.some(r=>r.type==='physical'&&r.value===2));
   // Use actual light armor, not a changed display label.
   const lightSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Guardian',3),armorId:'leather'});
   const lightGuardian=initializeCombatants([lightSheet],encounter,[]).find(c=>c.side==='pc')!;
   assert.equal(lightGuardian.wornArmorCategory,'light');
   assert.ok(lightGuardian.armorCheck&&lightGuardian.armorCheck.sourceId!==guardian.armorCheck?.sourceId);
   assert.ok(!projectPacketDefenses(lightGuardian).resistances.some(r=>r.type==='physical'));
   const injured={...guardian,currentHp:1,conditions:[{name:'Wounded' as const,value:1}]};
   const hit=applyCombatDamage([injured],{targetId:injured.id,rawDamage:10,damageType:'slashing',isCrit:true},injured.id,()=>10).state[0];
   assert.equal(hit.currentHp,0);
   assert.equal(getConditionValue(hit,'Dying'),2);
   assert.equal(hit.daily?.ownedPools?.find(p=>p.sourceId===TOUGH_TO_KILL)?.current,0);
   assert.equal(hit.defeated,false);
   const second=settleDyingRecovery(hit,'failure').actor;
   assert.equal(getConditionValue(second,'Dying'),3);
   const restedDaily=refreshDailyResources(next,hit.daily);
   assert.equal(restedDaily.ownedPools?.find(p=>p.sourceId===TOUGH_TO_KILL)?.current,1);
   const recovered=settleDyingRecovery({...hit,daily:restedDaily},'failure').actor;
   assert.equal(getConditionValue(recovered,'Dying'),2);
   assert.equal(recovered.daily?.ownedPools?.find(p=>p.sourceId===TOUGH_TO_KILL)?.current,0);
   assert.equal(dyingMaximum({...guardian,feats:guardian.feats?.filter(f=>f.publishedFeatSourceId!==TOUGH_TO_KILL)}),4);
  }
  if(className==='Commander'){
   const lore=next.lores.find(l=>l.name==='Warfare Lore');
   assert.ok(lore&&lore.profRank>=(target>=7?6:target>=3?4:2));
   assert.equal(ownedCommanderTacticNames(next).length,target>=7?7:5);
   assert.deepEqual(next.daily?.preparedTactics,actor.daily?.preparedTactics);
   assert.equal(next.daily?.folio?.length,target>=7?7:5);
  }
  if(className==='Thaumaturge'&&target===7){
   const parent=next.feats.find(f=>f.publishedFeatSourceId==='class-features:Obm4ItMIIr0whYeO');
   assert.ok(parent?.extra);
   assert.equal(next.feats.filter(f=>f.id.startsWith('implement-adept:')).length,1);
   const choice=review.draft.classChoices?.find(c=>c.sourceId===parent.publishedFeatSourceId);
   assert.ok(choice);
   assert.equal(applyPf2eLevelUpDraft(actor,{...review.draft,classChoices:[{...choice,value:'Unowned implement'}]}).ok,false);
  }
  if(className==='Magus'){
   const pool=next.spellcasters[0];
   assert.equal(pool.magusSlotModel,'impossible-magic');
   assert.deepEqual(pool.slotsMax,remasteredMagusSlotCapacity(target));
   if(target>=7){
    const grants=magusStudiousBookGrants(next.subclass,target);
    assert.ok(grants&&grants.length===2);
    for(const grant of grants)assert.equal(pool.spells.filter(s=>s.publishedSpellSourceId===grant.publishedSpellSourceId).length,1);
    assert.ok(next.feats.some(f=>f.publishedFeatSourceId==='class-features:6HCI2iHyBZAr7a4P'));
   }
  }
  if(className==='Monk'&&target===7){
   const sourceId='class-features:1K6m6AVmn3r8XZ9d';
   const selected=review.draft.classChoices?.find(c=>c.sourceId===sourceId);
   assert.ok(selected);
   const save=selected.value as SaveKey;
   assert.equal(next.sheetDetails?.proficiencies?.saves?.[save],6);
   assert.equal(next.saves[save],actor.saves[save]+3);
   assert.equal(inheritedEffectSaveDegree(next,save,'success').degree,'criticalSuccess');
   assert.equal(inheritedEffectSaveDegree(next,save,'failure').degree,'failure');
   for(const alternative of ['fortitude','reflex','will'] as const){
    const manual=applyPf2eLevelUpDraft(actor,{...review.draft,classChoices:[{...selected,value:alternative}]});
    assert.ok(manual.ok,manual.ok?'':manual.reason);
    assert.equal(manual.character.sheetDetails?.proficiencies?.saves?.[alternative],6);
    for(const tested of ['fortitude','reflex','will'] as const)
     assert.equal(inheritedEffectSaveDegree(manual.character,tested,'success').degree,tested===alternative?'criticalSuccess':'success');
   }
   assert.equal(applyPf2eLevelUpDraft(actor,{...review.draft,classChoices:[{...selected,value:'ac'}]}).ok,false);
   assert.equal(inheritedEffectSaveDegree({...next,feats:next.feats.filter(f=>f.publishedFeatSourceId!==sourceId)},save,'success').degree,'success');
  }
  if(className==='Wizard'){
   assert.ok(validateCombinedCampaignAcquisitions(upgraded).ok,'Wizard approval and roster must remain consistent');
   assert.deepEqual(upgraded.restrictedSpellJournal,campaign.restrictedSpellJournal);
   assert.ok(next.spellcasters[0].curriculum);
   assert.equal(next.spellcasters[0].curriculum!.ownerId,actor.id);
  }
  state=upgraded;actor=next;reached=target;verified++;
 }
 results.push({className,reached,verified,blockedAt,reason});
}
assert.deepEqual(results.map(r=>r.className),names);
// A regression guard for the first previously verified native slice. New
// blockers remain visible in the table, but established coverage cannot shrink.
const supported=results.filter(r=>BUILDER_CLASSES.some(c=>c.name===r.className));
assert.equal(supported.length,names.length,'Every published class must have a native builder');

const verifiedTransitions=results.reduce((sum,r)=>sum+r.verified,0);
const nativePossibleTransitions=supported.length*(TARGET_LEVEL-1);
const nativeVerifiedThroughTarget=supported.filter(r=>r.reached===TARGET_LEVEL).length;
console.log('Native consecutive advancement '+scope+' coverage (recommended level-one builds; levels 2–8)');
console.table(results);
for(const row of supported)assert.equal(row.reached,TARGET_LEVEL,row.className+' level-eight progression failed: '+row.reason);
console.log(JSON.stringify({kind:'native-advancement-readiness',scope,totalPublishedClasses:allNames.length,classes:results,targetLevel:TARGET_LEVEL,verifiedTransitions,possibleTransitions:names.length*(TARGET_LEVEL-1),nativePossibleTransitions,nativeVerifiedThroughTarget}));

// Source-bound passive runtime fixtures, independent of builder readiness.
{
 const owner=initializeCombatants([buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1))],
  {id:'class-passives',title:'Passives',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]},[]).find(c=>c.side==='pc')!;
 const brave={...owner,level:3,hasBravery:true};
 assert.equal(applySaveFeatures(brave,'will','success',{traits:['Fear']}),'criticalSuccess');
 assert.equal(applySaveFeatures(brave,'reflex','success',{traits:['fear']}),'success');
 assert.equal(applySaveFeatures(brave,'will','failure',{traits:['fear']}),'failure');
 // Every fighter has Bravery from level 3, so the one without it is level 2.
 assert.equal(applySaveFeatures({...brave,level:2,hasBravery:false},'will','success',{traits:['fear']}),'success');
 const feat=(name:string,id:string,level:number)=>({id,name,publishedFeatSourceId:id,level,category:'Feature' as const,actions:'passive' as const,ruleStatus:'resolved' as const,summary:''});
 const weapon={...owner.weapons[0],id:'simple-test',weaponCategory:'simple' as const,group:'knife' as const,damageType:'piercing',damageDice:1,damageDie:4,damageBonus:0,traits:[],propertyRunes:[],striking:0 as const};
 const target={...owner,id:'class-target',side:'enemy' as const,x:2};
 const exemplar={...owner,className:'Exemplar',level:7,heldWeaponHands:{[weapon.id]:1 as const},feats:[feat('Humble Strikes','class-features:tmTlnyVxo6zPqJvh',1),feat('Spirit Striking','class-features:cAuV9xgPTwZ26Nj0',7),feat('Unassailable Soul','class-features:ScUPQN2FDfr9shQj',7)]};
 assert.equal(collectOwnedWeaponSteps(exemplar,target,weapon).some(r=>r.mode==='upgrade'),true);
 assert.equal(collectOwnedWeaponSteps({...exemplar,heldWeaponHands:{}},target,weapon).length,0);
 assert.equal(collectOwnedWeaponSteps(exemplar,target,{...weapon,weaponCategory:'martial'}).length,0);
 assert.equal(collectOwnedWeaponSteps({...exemplar,feats:[]},target,weapon).length,0);
 assert.equal(inheritedEffectSaveDegree(exemplar,'will','success').degree,'criticalSuccess');
 assert.equal(inheritedEffectSaveDegree(exemplar,'fortitude','success').degree,'success');
 assert.equal(inheritedEffectSaveDegree({...exemplar,feats:[]},'will','success').degree,'success');
 assert.deepEqual(ownedFixedWeaponDamage(exemplar,weapon).map(r=>[r.type,r.amount]),[['spirit',2]]);
 const runesmith={...exemplar,className:'Runesmith',feats:[feat('Runic Optimization','class-features:fEhjpcmxclOQVRYv',7)]};
 assert.deepEqual(ownedFixedWeaponDamage(runesmith,weapon),[]);
 assert.deepEqual(ownedFixedWeaponDamage(runesmith,{...weapon,striking:1}).map(r=>[r.type,r.amount]),[['piercing',2]]);
 assert.deepEqual(ownedFixedWeaponDamage(runesmith,{...weapon,striking:2}).map(r=>r.amount),[3]);
 assert.deepEqual(ownedFixedWeaponDamage({...runesmith,feats:[]},{...weapon,striking:1}),[]);
}

// Mandatory Inventor Crafting floors are projected before elective skill choices.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1)).skills;
 const attrs={str:0,dex:0,con:0,int:0,wis:0,cha:0};
 const skills={...base,crafting:{...base.crafting,profRank:2 as const,modifier:4}};
 assert.equal(mandatoryClassSkillRank('Inventor','crafting',2,2),2);
 assert.equal(mandatoryClassSkillRank('Inventor','crafting',3,2),4);
 assert.equal(mandatoryClassSkillRank('Inventor','crafting',7,4),6);
 assert.equal(mandatoryClassSkillRank('Inventor','crafting',7,8),8);
 assert.equal(mandatoryClassSkillRank('Fighter','crafting',7,2),2);
 const slots=skillIncreaseChoiceSlots('Inventor',skills,3)!;
 assert.ok(slots.length>0);
 assert.ok(!slots[0].candidates.includes('crafting'));
 const pick=slots[0].candidates[0];
 assert.ok(pick);
 const result=advanceChosenSkills('Inventor',skills,2,3,attrs,[pick]);
 assert.ok(result.ok);
 if(result.ok){
  assert.equal(result.skills.crafting.profRank,4);
  assert.equal(result.skills.crafting.modifier,7);
 }
}

// Literal acquisition: bonus skill feats and actions do not occupy electives.
{
 const owned=(name:string,level:number)=>acquiredClassFeatureEdges(name,level).flatMap(e=>{const f=passiveClassEdgeFeat(e);return f?[f]:[];});
 const inventor=nativeLiteralClassGrants('Inventor',1,owned('Inventor',1));
 assert.ok(inventor.some(f=>f.publishedFeatSourceId==='feats:XR95taODq1sq82Du'&&f.category==='Skill'&&!f.slot));
 assert.ok(inventor.some(f=>f.publishedFeatSourceId==='actions:3D9kGfwg4LUZBR9A'&&f.actions===1));
 const rune=nativeLiteralClassGrants('Runesmith',2,owned('Runesmith',2));
 assert.ok(rune.some(f=>f.publishedFeatSourceId==='feats:xWY5omyIcILNR7y1'&&f.category==='Skill'&&!f.slot));
 assert.ok(rune.some(f=>f.publishedFeatSourceId==='actions:WcpJPssJB98lsdI5'&&f.actions===1));
 assert.equal(nativeLiteralClassGrants('Runesmith',2,[]).length,0);
 assert.equal(nativeLiteralClassGrants('Inventor',1,[...owned('Inventor',1),...inventor]).length,0);
}
// Source-owned Animist projection; no cross-pool preparation or slot refund.
{
 const feats=acquiredClassFeatureEdges('Animist',7).flatMap(e=>{const f=passiveClassEdgeFeat(e);return f?[f]:[];});
 const owner={className:'Animist',level:1,attributes:{str:0,dex:1,con:2,int:0,wis:4,cha:0},feats};
 const witness='class-features:k9P2mXRjyy5X24rH',steward='class-features:ILGq8LQBnwsAz2jK',custodian='class-features:EyRHVD4h2eZYIsk5';
 const choice={attunedIds:[witness,steward],primaryId:witness};
 assert.equal(animistApparitionOptions().length,13);
 const initial=projectAnimistAttunement(owner,choice);
 assert.ok(initial);
 if(initial){
  assert.equal(initial.pool.castingType,'spontaneous');
  assert.equal(initial.pool.slotsMax[1],1);
  assert.equal(initial.vessel.publishedSpellSourceId,'spells:X4On99Nti8gjWywG');
  assert.ok(initial.pool.spells.some(s=>s.name==='Sure Strike'&&s.tradition==='divine'&&s.publishedSpellSourceId==='spells:Gb7SeieEvd0pL2Eh'));
  assert.ok(initial.pool.spells.some(s=>s.name==='Ignition'&&s.tradition==='divine'&&s.publishedSpellSourceId==='spells:6DfLZBl8wKIV03Iq'));
  assert.ok(initial.loreNames.includes('Battlegrounds Lore'));
  const spent={...initial.pool,slotsUsed:{1:1}};
  const next=projectAnimistAttunement({...owner,level:7},{attunedIds:[witness,steward,custodian],primaryId:steward});
  assert.ok(next);
  if(next){
   assert.equal(next.focusCapacity,2);
   // Peaceful Bubble is left out of the game; the rest of that apparition still works.
   assert.ok(!next.pool.spells.some(s=>s.name==='Peaceful Bubble'));
   assert.equal(next.pool.proficiencyRank,4);
   assert.equal(next.pool.slotsMax[4],1);
   for(const {id} of animistApparitionOptions())if(id!==witness&&id!==steward)assert.ok(projectAnimistAttunement({...owner,level:7},{attunedIds:[witness,steward,id],primaryId:id}),id);
   assert.equal(preserveApparitionExpenditure(spent,next.pool)?.slotsUsed[1],1);
  }
 }
 assert.equal(projectAnimistAttunement(owner,{attunedIds:[witness,witness],primaryId:witness}),undefined);
 assert.equal(projectAnimistAttunement({...owner,feats:[]},choice),undefined);
}

