import assert from 'node:assert/strict';
import {necromancerSelection,necromancerDirgeChoices} from '../src/lib/rules/spellcasting/necromancerAcquisition';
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
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {applyPf2eLevelUp,previewPf2eLevelUp,applyPf2eLevelUpDraft} from '../src/lib/campaigns/characterAdvancement';
import type {CharacterSheet,CampaignState,SaveKey} from '../src/types/pf2e';
import {createCombinedCampaignCharacter,validateCombinedCampaignAcquisitions} from '../src/lib/rules/integration/combinedCampaignAcquisitions';
import {advanceCustomSessionCharacter} from '../src/lib/campaigns/sessionLaunch';
import catalog from '../src/data/compendium/reviewed-restricted-spell-sources.json';

// Executable readiness census, not a claim that recommended creation drafts
// are complete RAW builds. Follow real consecutive actors; never manufacture
// a higher-level sheet to skip a blocked lower-level acquisition.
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
const PREVIOUS_VERIFIED_LEVEL=6;
const names=allClassSourceNames();
assert.equal(names.length,29);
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
  // Exercise the existing production acquisition boundary. Approval is a
  // test-only trusted review fixture, not an automatic GM approval in play.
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
  const settlement=settleCampaignLevelUp(restored,restored.roster[0]);
  assert.ok(settlement.ok,className+' L'+target+' after reload: '+(!settlement.ok?settlement.reason:''));
  const upgraded=commitCampaignLevelUp(restored,actor.id,undefined,undefined,timestamp);
  assert.notEqual(upgraded,restored,className+' reviewed choices failed after reload');
  const next=upgraded.roster[0];
  assert.equal(next.id,actor.id);
  assert.equal(next.className,className);
  assert.equal(next.level,target);
  assert.equal(next.maxHp,review.preview.newMaxHp);
  assert.equal(next.xp,0);
  assert.equal(next.levelAdvancementDraft,undefined);
  assert.equal(next.levelHistory?.at(-1)?.level,target);
  assert.equal(upgraded.downtimeLog?.[0]?.activityType,'level_up');
  assert.deepEqual(next.weapons.map(w=>[w.potency,w.striking]),actor.weapons.map(w=>[w.potency,w.striking]),className+' unintended rune progression');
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
   const guardian=initializeCombatants([next],encounter,[]).find(c=>c.side==='pc')!;
   assert.equal(guardian.wornArmorCategory,'medium');
   assert.equal(dyingMaximum(guardian),5);
   assert.ok(projectPacketDefenses(guardian).resistances.some(r=>r.type==='physical'&&r.value===2));
   assert.ok(!projectPacketDefenses({...guardian,wornArmorCategory:'light'}).resistances.some(r=>r.type==='physical'));
   const injured={...guardian,currentHp:1,conditions:[{name:'Wounded' as const,value:1}]};
   const hit=applyCombatDamage([injured],{targetId:injured.id,rawDamage:10,damageType:'slashing',isCrit:true},injured.id,()=>10).state[0];
   assert.equal(hit.currentHp,0);
   assert.equal(getConditionValue(hit,'Dying'),2);
   assert.ok(hit.daily?.classFeatureDailyUses?.includes(TOUGH_TO_KILL));
   assert.equal(hit.defeated,false);
   const second=settleDyingRecovery(hit,'failure').actor;
   assert.equal(getConditionValue(second,'Dying'),3);
   const restedDaily=refreshDailyResources(next,hit.daily);
   assert.ok(!restedDaily.classFeatureDailyUses?.includes(TOUGH_TO_KILL));
   const recovered=settleDyingRecovery({...hit,daily:restedDaily},'failure').actor;
   assert.equal(getConditionValue(recovered,'Dying'),2);
   assert.ok(recovered.daily?.classFeatureDailyUses?.includes(TOUGH_TO_KILL));
   assert.equal(dyingMaximum({...guardian,feats:guardian.feats?.filter(f=>f.publishedFeatSourceId!==TOUGH_TO_KILL)}),4);
  }
  if(className==='Commander'){
   const lore=next.lores.find(l=>l.name==='Warfare Lore');
   assert.ok(lore&&lore.profRank>=(target>=7?6:target>=3?4:2));
   assert.equal(next.feats.filter(f=>f.id.startsWith('commander-tactic:')).length,target>=7?7:5);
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
assert.equal(results.length,29);
// A regression guard for the first previously verified native slice. New
// blockers remain visible in the table, but established coverage cannot shrink.
const supported=results.filter(r=>BUILDER_CLASSES.some(c=>c.name===r.className));
assert.equal(supported.length,25);
for(const row of supported)assert.ok(row.reached>=PREVIOUS_VERIFIED_LEVEL,row.className+' regressed before level 6: '+row.reason);
for(const row of supported)assert.equal(row.reached,TARGET_LEVEL,row.className+' level-eight progression failed: '+row.reason);
const verifiedTransitions=results.reduce((sum,r)=>sum+r.verified,0);
const nativePossibleTransitions=supported.length*(TARGET_LEVEL-1);
const nativeVerifiedThroughTarget=supported.filter(r=>r.reached===TARGET_LEVEL).length;
console.log('Native consecutive advancement census (recommended level-one builds; levels 2–8)');
console.table(results);
console.log(JSON.stringify({kind:'native-advancement-readiness',classes:results,targetLevel:TARGET_LEVEL,verifiedTransitions,possibleTransitions:names.length*(TARGET_LEVEL-1),nativePossibleTransitions,nativeVerifiedThroughTarget}));

// Audit the saved-plan compatibility path independently. Gaps remain visible
// rather than counting a higher displayed level as a complete advancement.
const iconics:{name:string;className:string;unfilled:number;firstGap:number|null;details:string[]}[]=[];
for(const hero of createStarterRoster(1)){
 let actor:CharacterSheet=hero;
 const details:string[]=[];
 let firstGap:number|null=null;
 let unfilled=0;
 for(let target=2;target<=TARGET_LEVEL;target++){
  const preview=previewPf2eLevelUp(actor);
  const gaps=preview.highlights.filter(h=>h.startsWith('Unfilled '));
  if(target<=PREVIOUS_VERIFIED_LEVEL)assert.equal(gaps.length,0,hero.name+' previously verified elective slots regressed');
  if(gaps.length){firstGap??=target;unfilled+=gaps.length;details.push(...gaps.map(g=>'L'+target+': '+g));}
  const next=applyPf2eLevelUp(actor);
  assert.equal(next.level,target,hero.name+' compatibility forecast');
  actor=next;
 }
 iconics.push({name:hero.name,className:hero.className,unfilled,firstGap,details});
}
assert.equal(iconics.length,14);
console.log('Iconic early elective gaps (not a full class-feature or spell audit)');
console.table(iconics);
console.log(JSON.stringify({kind:'iconic-elective-readiness',targetLevel:TARGET_LEVEL,iconics}));

// Source-bound passive runtime fixtures, independent of builder readiness.
{
 const owner=initializeCombatants([buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1))],
  {id:'class-passives',title:'Passives',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]},[]).find(c=>c.side==='pc')!;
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
  assert.ok(initial.pool.spells.some(s=>s.name==='Sure Strike'));
  assert.ok(initial.loreNames.includes('Battlegrounds Lore'));
  const spent={...initial.pool,slotsUsed:{1:1}};
  const next=projectAnimistAttunement({...owner,level:7},{attunedIds:[witness,steward,custodian],primaryId:steward});
  assert.ok(next);
  if(next){
   assert.equal(next.focusCapacity,2);
   assert.equal(next.pool.proficiencyRank,4);
   assert.equal(next.pool.slotsMax[4],1);
   assert.equal(preserveApparitionExpenditure(spent,next.pool)?.slotsUsed[1],1);
  }
 }
 assert.equal(projectAnimistAttunement(owner,{attunedIds:[witness,witness],primaryId:witness}),undefined);
 assert.equal(projectAnimistAttunement({...owner,feats:[]},choice),undefined);
}

// Native Necromancer starting dirge and independent fatal method choices.
{
 const draft=createRecommendedDraft('Necromancer',1);
 assert.ok(necromancerSelection(draft.subclassName));
 assert.equal(necromancerDirgeChoices(draft.selectedCantrips,0).length,8);
 assert.equal(necromancerDirgeChoices(draft.selectedRank1Spells,1).length,4);
 const pc=buildCharacterSheetFromDraft(draft);
 const pool=pc.spellcasters[0];
 assert.deepEqual(pool.slotsMax,{1:1});
 assert.equal(pool.preparedCantrips?.length,5);
 assert.equal(pool.spells.filter(s=>s.rank===0).length,8);
 assert.equal(pool.spells.filter(s=>s.rank===1).length,5);
 assert.ok(pool.spells.some(s=>s.publishedSpellSourceId==='spells:wdA52JJnsuQWeyqz'));
 assert.equal(pc.focusPointsMax,2);
 assert.ok(pc.lores.some(l=>l.name==='Undead Lore'&&l.profRank===2));
 assert.ok(preparedBookRequirements(pc,2));
 const reaper=buildCharacterSheetFromDraft({...draft,subclassName:'Reaper — Bone'});
 assert.equal(getClassWeaponRank('Necromancer',1,'martial','sword',undefined,reaper.subclass),2);
 assert.equal(getClassWeaponRank('Necromancer',1,'martial','sword',undefined,pc.subclass),0);
 assert.ok(pc.focusSpells.every(s=>s.manualOnly));
}
