import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {EIDOLON_PRESETS,NATIVE_EIDOLON_SOURCE_IDS,createEidolon,rescaleCompanionToLevel} from '../src/lib/pf2eCompanions';
import {createRecommendedDraft,buildCharacterSheetFromDraft,builderLockedSkills,builderFreeSkillBudget} from '../src/lib/pf2eBuilderData';
import {freshBuilderRankBase} from '../src/lib/characterBuilderDefaults';
import {parsePathbuilderJson,sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(root);
assert.equal(archive.manifest.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
const record=(file:string,id:string)=>{
 const info=archive.manifest.packs.flatMap((p:any)=>p.source?.files??[]).find((f:any)=>f.file===file);
 const bytes=fs.readFileSync(root+file);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256);
 const row=bytes.toString('utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s)).find(r=>r.id===id);
 assert.ok(row,id);return row;
};
const cls=record('classes-001.jsonl','classes:YtOm245r8GFSFYeD');
const feature=record('class-features-001.jsonl','class-features:QiMlJ33kNEoyh1M0');
const expertise=record('class-features-001.jsonl','class-features:pda6iUaU9waXId5Q');
assert.equal(cls.system.items['4mev6'].level,3);
assert.equal(resolveReference(cls.system.items['4mev6'].uuid,archive).targetId,feature.id);
assert.equal(feature.system.subfeatures.proficiencies.perception.rank,2);
assert.ok(feature.system.description.value.includes("Your proficiency rank in Perception and your eidolon's proficiency rank in Perception increase to expert."));
assert.equal(cls.system.items['oig4n'].level,5);
assert.equal(resolveReference(cls.system.items['oig4n'].uuid,archive).targetId,expertise.id);
assert.ok(expertise.system.description.value.includes('Their proficiency rank for unarmed attacks increases to expert.'));
const encounter:CombatEncounterData={id:'eidolon-progression',title:'Eidolon',subtitle:'Fixture',description:'Linked native companions',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const preset of EIDOLON_PRESETS){
 const source=record('class-features-001.jsonl',NATIVE_EIDOLON_SOURCE_IDS[preset.subtype]);
 const rules=source.system.rules as {key:string;path?:string;value?:unknown;choices?:{value:{skill:string;tradition:string}}[]}[];
 const skills=rules.filter(r=>r.key==='ActiveEffectLike'&&r.path?.startsWith('system.skills.')&&r.value===1).map(r=>{
  if(r.path!.includes('{item|'))return rules.find(r=>r.key==='ChoiceSet')?.choices?.find(c=>c.value.tradition===preset.tradition)?.value.skill;
  return r.path!.split('.')[2];
 });
 assert.deepEqual([...preset.summonerSkills].sort(),skills.sort(),preset.subtype+' source skill grants');
 const traditionRule=rules.find(r=>r.path==='flags.system.eidolon.tradition');
 assert.ok(traditionRule);
 // The archive's rule for the ooze says occult, but its printed entry is arcane and teaches Arcana.
 if(preset.subtype!=='Ooze Eidolon'&&typeof traditionRule.value==='string'&&!traditionRule.value.startsWith('{'))assert.equal(preset.tradition,traditionRule.value);
 const seed=createEidolon(preset.subtype,1,30);
 for(const level of [1,2,3,4,5,10,11,13,20]){
  const eid=createEidolon(preset.subtype,level,30);
  const perceptionRank=level>=3?4:2;
  const def=level+(level>=19?6:level>=11?4:2);
  const attack=level+(level>=13?6:level>=5?4:2);
  const potency=level>=10?2:level>=2?1:0;
  assert.equal(eid.perception,preset.mental.wis+level+perceptionRank);
  // Strength 4, Dexterity 2: a +2 item bonus to AC.
  assert.equal(eid.ac,14+def+potency);
  assert.deepEqual(eid.saves,{fortitude:preset.mental.con+level+(level>=11?6:4),reflex:2+level+(level>=9?4:2),will:preset.mental.wis+level+(level>=15?6:4)});
  assert.deepEqual(eid.skills,{athletics:4+level+2,acrobatics:2+level+2,intimidation:preset.mental.cha+level+2});
  assert.ok(eid.weapons.every(w=>w.attackBonus===4+attack+potency));
  const scaled=rescaleCompanionToLevel(JSON.parse(JSON.stringify(seed)),level,50,20);
  assert.equal(scaled.id,seed.id);
  assert.equal(scaled.perception,eid.perception);
  assert.equal(scaled.maxHp,50);
 }
 for(const level of [1,2,3,4,5]){
  const draft={...createRecommendedDraft('Summoner',level),subclassName:preset.subtype,attachCompanion:true,companionKind:'eidolon' as const,companionSubtype:preset.subtype,selectedFeats:[],trainedSkills:[]};
  const sheet=buildCharacterSheetFromDraft(draft);
  const locked=builderLockedSkills(draft),preview=freshBuilderRankBase(draft);
  for(const skill of preset.summonerSkills){
   assert.ok(locked.has(skill),preset.subtype+' '+skill);
   assert.equal(sheet.skills[skill].profRank,2,preset.subtype+' '+skill+' trained only');
   assert.equal(preview.skills[skill],2);
  }
  assert.equal(sheet.spellcasters[0].tradition,preset.tradition);
  assert.equal(builderFreeSkillBudget(draft,0),3+3-locked.size);
  const eid=sheet.companions!.find(c=>c.kind==='eidolon')!;
  const actor=initializeCombatants([JSON.parse(JSON.stringify(sheet)) as CharacterSheet],encounter,[]).find(c=>c.id==='comb-comp-'+eid.id)!;
  assert.equal(sheet.perception,sheet.attributes.wis+level+(level>=3?4:2));
  assert.equal(actor.perception,preset.mental.wis+level+(level>=3?4:2));
  if(preset.subtype!=='Construct Eidolon'){
   assert.equal(actor.eidolonFeatureSourceId,NATIVE_EIDOLON_SOURCE_IDS[preset.subtype]);
   const proof=expectedEidolonArmor([sheet]);
   assert.equal(proof.get(actor.id)?.featureSourceId,actor.eidolonFeatureSourceId);
   assert.equal(expectedEidolonArmor([{...sheet,subclass:'Construct Eidolon'}]).get(actor.id)?.featureSourceId,undefined);
  }
  // Encounter AC replaces the factory's estimated rune with actual owner potency.
  assert.equal(actor.ac,eid.ac-(level>=2?1:0));
 }
}
const imported=parsePathbuilderJson({build:{name:'Summoner',class:'Summoner',level:5,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},proficiencies:{perception:4},weapons:[]}},undefined,undefined,{auditEquipmentWealth:false});
const first=imported.companions!.find(c=>c.kind==='eidolon')!;
for(const level of [1,2,3,4,5]){
 const sheet=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(imported)),level);
 const eid=sheet.companions!.find(c=>c.kind==='eidolon')!;
 assert.equal(eid.id,first.id);
 assert.equal(eid.perception,EIDOLON_PRESETS[0].mental.wis+level+(level>=3?4:2));
}
console.log('Pinned Shared Vigilance, the native eidolon presets, defense isolation, rescale, builder and import encounter projections passed.');

import {CONSTRUCT_HEART,eidolonNatureSaveModifiers} from '../src/lib/rules/integration/eidolonFeatures';
import {expectedEidolonArmor,eidolonArmorAuthorityIssue} from '../src/lib/rules/imports/eidolonEquipment';
import {resolveEffectiveSave,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {persistentRecoveryDC,settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',3),subclassName:'Construct Eidolon',attachCompanion:true,companionKind:'eidolon',companionSubtype:'Construct Eidolon',selectedFeats:[]});
 const state=initializeCombatants([pc],encounter,[]);
 const eid=state.find(a=>a.companionKind==='eidolon')!,master=state.find(a=>a.id===eid.masterCombatantId)!;
 assert.equal(eid.eidolonFeatureSourceId,CONSTRUCT_HEART);
 const expected=expectedEidolonArmor([pc]);
 assert.equal(eidolonArmorAuthorityIssue(state,expected),undefined);
 assert.ok(eidolonArmorAuthorityIssue(state.map(a=>a.id===master.id?{...a,eidolonFeatureSourceId:CONSTRUCT_HEART}:a),expected));
 const ordinary=resolveEffectiveSave(eid,'fortitude').total;
 const unowned={...eid,eidolonFeatureSourceId:undefined};
 for(const trait of ['death','disease','poison','spirit']){
  assert.equal(resolveRolledEffectSave(eid,'fortitude',10,15,[trait]).total,resolveRolledEffectSave(unowned,'fortitude',10,15,[trait]).total+2);
  assert.equal(eidolonNatureSaveModifiers(master,[trait]).length,0);
 }
 assert.equal(resolveRolledEffectSave(eid,'fortitude',10,15,['mental']).total,ordinary);
 assert.equal(resolveRolledEffectSave(eid,'fortitude',10,15,[],[],['spirit']).total,ordinary);
 assert.equal(resolveRolledEffectSave(eid,'fortitude',10,15,[],[],[],{movement:{inflictedConditions:['Fatigued','Sickened']}}).total,ordinary+2);
 assert.equal(resolveRolledEffectSave(eid,'fortitude',10,15,['poison'],[{source:'other circumstance',type:'circumstance',value:3}]).total,resolveRolledEffectSave(unowned,'fortitude',10,15,['poison'],[{source:'other circumstance',type:'circumstance',value:3}]).total);
 assert.equal(persistentRecoveryDC(eid,'bleed'),10);
 assert.equal(persistentRecoveryDC(eid,'fire'),15);
 assert.equal(persistentRecoveryDC(master,'bleed'),15);
 const bleed={name:'Persistent Damage' as const,damageType:'bleed',damageFormula:'1d4'};
 assert.equal(settlePersistentRecovery({...eid,conditions:[bleed]},[bleed],()=>10).actor.conditions.length,0);
 assert.equal(settlePersistentRecovery({...eid,conditions:[bleed]},[bleed],()=>9).actor.conditions.length,1);
}

import {HALLOWED_STRIKES,hallowedStrike,eidolonStrikeRider} from '../src/lib/rules/integration/eidolonFeatures';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {strikeLethality,getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {resolveDamagePackets} from '../src/lib/damagePackets';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',1),subclassName:'Angel Eidolon',attachCompanion:true,companionKind:'eidolon',companionSubtype:'Angel Eidolon',selectedFeats:[]});
 const state=initializeCombatants([pc],encounter,[]);
 const angel=state.find(a=>a.companionKind==='eidolon')!,master=state.find(a=>a.id===angel.masterCombatantId)!;
 assert.equal(angel.eidolonFeatureSourceId,HALLOWED_STRIKES);
 const w=angel.weapons[0];
 const enemy={...master,id:'unholy-enemy',side:'enemy' as const,traits:['unholy'],conditions:[],weaknesses:[]};
 const ordinary={...enemy,traits:[]};
 const weak={...ordinary,weaknesses:[{type:'holy',value:3}]};
 assert.ok(hallowedStrike(angel,w));
 assert.equal(hallowedStrike(master,w),false);
 assert.equal(hallowedStrike(angel,{...w,id:'not-owned'}),false);
 assert.equal(eidolonStrikeRider(angel,w,enemy)?.type,'spirit');
 assert.equal(eidolonStrikeRider(angel,w,weak)?.amount,1);
 assert.equal(eidolonStrikeRider(angel,w,ordinary),undefined);
 assert.equal(strikeLethality(w,true,angel).penalty,0);
 assert.equal(strikeLethality(w,true,master).penalty,-2);
 assert.equal(getEffectiveAttackBonus(angel,w,enemy,0,{nonlethal:true}).bonus,getEffectiveAttackBonus(angel,w,enemy,0).bonus);
 const damage=planStrikeDamage(angel,enemy,w,[angel,enemy],1,false,false,false,undefined,()=>1);
 assert.equal(damage.hallowedOnly,true);
 assert.deepEqual(damage.extraPackets,[{type:'spirit',amount:1}]);
 const crit=planStrikeDamage(angel,enemy,w,[angel,enemy],1,true,false,false,undefined,()=>1);
 assert.deepEqual(crit.extraPackets,[{type:'spirit',amount:2}]);
 const source=strikeDamageSource(angel,w);
 assert.equal(source?.sanctification,'holy');
 assert.equal(strikeDamageSource(angel,w,{mixed:true}),undefined);
 const resolved=resolveDamagePackets(weak,[{type:w.damageType,amount:4},{type:'spirit',amount:1}],undefined,source);
 assert.equal(resolved.total,8);
}

import {DRAGON_BREATH,DRAGON_EIDOLON,validDragonBreathChoice,dragonBreathTypesFor,dragonEidolonTraditions,dragonEidolonSkills} from '../src/lib/rules/integration/eidolonBreathChoice';
import {eidolonDragonBreathSpec,canEidolonDragonBreath} from '../src/lib/rules/integration/eidolonDragonBreath';
import {routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
{
 const choice={shape:'line',damageType:'force'} as const;
 assert.ok(validDragonBreathChoice(choice));assert.equal(validDragonBreathChoice({shape:'line',damageType:'spirit'}),false);
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',3),subclassName:'Dragon Eidolon',attachCompanion:true,companionKind:'eidolon',companionSubtype:'Dragon Eidolon',dragonBreathChoice:choice,selectedFeats:[]});
 const comp=pc.companions!.find(c=>c.kind==='eidolon')!;
 assert.deepEqual(comp.dragonBreathChoice,choice);
 assert.deepEqual(rescaleCompanionToLevel(comp,4,50,20).dragonBreathChoice,choice);
 const live=initializeCombatants([pc],encounter,[]);
 const dragon={...live.find(c=>c.companionKind==='eidolon')!,x:2,y:2,zFt:0,heroPoints:0};
 const master={...live.find(c=>c.id===dragon.masterCombatantId)!,x:1,y:6,zFt:0,actionsRemaining:3,heroPoints:0};
 assert.equal(dragon.eidolonFeatureSourceId,DRAGON_EIDOLON);
 const foe={...master,id:'dragon-test-enemy',side:'enemy' as const,x:4,y:2,currentHp:50,maxHp:50,conditions:[],saves:{fortitude:-10,reflex:-10,will:-10},immunities:[],weaknesses:[],resistances:[],reactionAvailable:false};
 const state=[master,dragon,foe];
 const spec=eidolonDragonBreathSpec(state,dragon)!;
 assert.equal(spec.range,60);assert.equal(spec.dice,2);assert.equal(spec.damageType,'force');
 assert.equal(canEidolonDragonBreath(state,dragon,master.id,1,encounter.id),true);
 assert.equal(canEidolonDragonBreath(state,dragon,dragon.id,1,encounter.id),false);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:master.id};
 const result=routePlayerSaveAbility(initialCombatantSnapshot(state),'eidolon-breath-test',dragon.id,{kind:'breath',aim:{x:4,y:2}},g,{next:()=>0.5});
 assert.equal(result.kind,'native');
 if(result.kind==='native'){
  assert.equal(result.result.status,'completed');
  const next=result.result.snapshot.state;
  assert.equal(next.find(a=>a.id===master.id)?.actionsRemaining,1);
  assert.equal(next.find(a=>a.id===dragon.id)?.abilityResources?.entries.find(e=>e.key===DRAGON_BREATH)?.readyRound,4);
  assert.equal(next.find(a=>a.id===foe.id)?.currentHp,34);
  assert.equal(canEidolonDragonBreath(next,next.find(a=>a.id===dragon.id)!,master.id,1,encounter.id),false);
 }
}

import {BEAST_EIDOLON,ownsBeastCharge,beastChargeBonus,planSuddenCharge} from '../src/lib/rules/integration/suddenCharge';
import {suddenChargeRequest,dispatchCombatAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
{
 const source=record('class-features-001.jsonl',BEAST_EIDOLON);
 assert.match(source.system.description.value,/Beast.s Charge/i);
 assert.equal(beastChargeBonus([['1,2','2,2','3,2'],['3,2','4,2','5,2']]),1);
 assert.equal(beastChargeBonus([['1,2','2,2'],['2,2','3,2','4,2']]),0);
 assert.equal(beastChargeBonus([['1,2','2,2','3,2'],['3,2','3,3','3,4','3,5']]),0);
 assert.equal(beastChargeBonus([['1,2','2,2','3,2'],['3,2','2,2','1,2']]),0);
 assert.equal(beastChargeBonus([['1,2','2,3','3,4'],['3,4','4,5']]),1);
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',1),subclassName:'Beast Eidolon',attachCompanion:true,companionKind:'eidolon',companionSubtype:'Beast Eidolon',selectedFeats:[]});
 const live=initializeCombatants([pc],encounter,[]);
 const beast={...live.find(c=>c.companionKind==='eidolon')!,x:1,y:2,zFt:0,heroPoints:0,flourishUsed:true};
 const master={...live.find(c=>c.id===beast.masterCombatantId)!,x:1,y:8,zFt:0,actionsRemaining:3,heroPoints:0};
 const foe={...master,id:'beast-test-enemy',side:'enemy' as const,x:6,y:2,currentHp:100,maxHp:100,conditions:[],ac:10,reactionAvailable:false,weaknesses:[],resistances:[],immunities:[]};
 const state=[master,beast,foe];
 const tileMap=new Map(),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:master.id}};
 const choice={actorId:beast.id,first:{x:3,y:2},second:{x:5,y:2},strike:{targetId:foe.id,weaponId:beast.weapons[1].id}};
 assert.equal(ownsBeastCharge(beast),true);
 assert.equal(ownsBeastCharge(master),false);
 const plan=planSuddenCharge(state,choice,g,true);
 assert.ok(plan.ok,JSON.stringify(plan));
 if(plan.ok)assert.equal(beastChargeBonus([plan.first.path,plan.second.path]),1);
 assert.equal(planSuddenCharge(state,choice,g,false).ok,false);
 const init=initialCombatantSnapshot(state),req=suddenChargeRequest('beast-charge-test',choice,true);
 const preview=previewBasicAction(init,req,g);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const done=dispatchCombatAction(init,req,0,g,new SeededRandom(42));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const after=done.snapshot.state.find(c=>c.id===beast.id)!;
 const owner=done.snapshot.state.find(c=>c.id===master.id)!;
 assert.equal(after.x,5);
 assert.equal(owner.actionsRemaining,1);
 assert.equal(after.attacksThisTurn,1);
 assert.equal(owner.attacksThisTurn,1);
 assert.equal(after.flourishUsed,true);
 assert.equal(planSuddenCharge([master,{...beast,eidolonFeatureSourceId:undefined},foe],choice,g,true).ok,false);
 const noTarget=suddenChargeRequest('beast-no-target',{actorId:beast.id,first:choice.first,second:choice.second},true);
 const rejected=dispatchCombatAction(init,noTarget,0,g,new SeededRandom(42));
 assert.equal(rejected.snapshot.revision,0);
}

import {DEVOTION_PHANTOM,DUTIFUL_RETALIATION,dutifulRetaliationEligible} from '../src/lib/rules/integration/dutifulRetaliation';
import {strikeRequest,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',1),subclassName:'Devotion Phantom',attachCompanion:true,companionKind:'eidolon',companionSubtype:'Devotion Phantom',selectedFeats:[]});
 const live=initializeCombatants([pc],encounter,[]);
 const phantom={...live.find(c=>c.companionKind==='eidolon')!,x:1,y:2,zFt:0,heroPoints:0,reactionAvailable:true,currentHp:100,maxHp:100,attacksThisTurn:2};
 const master={...live.find(c=>c.id===phantom.masterCombatantId)!,x:4,y:2,zFt:0,currentHp:100,maxHp:100,heroPoints:0,ac:15,conditions:[]};
 const weapon={...master.weapons[0],id:'enemy-melee',isRanged:false,reachFt:15,attackBonus:30,damageDice:1,damageDie:4,damageBonus:0,damageType:'slashing',traits:[],reload:0,loaded:true,propertyRunes:[]};
 const enemy={...master,id:'phantom-test-enemy',side:'enemy' as const,x:7,y:2,ac:10,actionsRemaining:3,currentHp:100,maxHp:100,conditions:[],weapons:[weapon],reactionAvailable:false,weaknesses:[],resistances:[],immunities:[]};
 const state=[master,phantom,enemy],w=phantom.weapons[0];
 assert.equal(phantom.eidolonFeatureSourceId,DEVOTION_PHANTOM);
 assert.equal(dutifulRetaliationEligible(state,phantom,enemy,w),true);
 assert.equal(dutifulRetaliationEligible(state,{...phantom,x:0},enemy,w),false);
 assert.equal(dutifulRetaliationEligible(state,phantom,{...enemy,x:8},w),false);
 assert.equal(dutifulRetaliationEligible(state,{...phantom,reactionAvailable:false},enemy,w),false);
 assert.equal(dutifulRetaliationEligible(state,{...phantom,eidolonFeatureSourceId:undefined},enemy,w),false);
 assert.equal(dutifulRetaliationEligible(state,phantom,enemy,{...w,id:'other'}),false);
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:enemy.id,defensiveWindows:true,outcomeWindows:true};
 const g={encounter,tileMap,strike};
 assert.ok(strikePilotIssues(state,phantom.id,enemy.id,w.id,strike,'reaction',0).length);
 assert.deepEqual(strikePilotIssues(state,phantom.id,enemy.id,w.id,strike,'reaction',0,false,DUTIFUL_RETALIATION),[]);
 const req=strikeRequest('phantom-retaliation-test',enemy.id,master.id,weapon.id);
 const pending=dispatchCombatAction(initialCombatantSnapshot(state),req,0,g,new SeededRandom(42));
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const choice=pending.snapshot.pending.choices.find(c=>c.actionId===DUTIFUL_RETALIATION)!;
 assert.ok(choice);
 assert.match(pendingCombatPrompt(pending.snapshot)!.choices[0].label,/Dutiful Retaliation/);
 const decision={id:'retaliate',transactionId:req.id,windowId:pending.snapshot.pending.windowId,choiceId:choice.id};
 const done=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),decision,pending.snapshot.revision,g,new SeededRandom(99));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state.find(c=>c.id===phantom.id)?.reactionAvailable,false);
 assert.equal(done.snapshot.state.find(c=>c.id===phantom.id)?.attacksThisTurn,2);
 const declined=resumeCombatAction(pending.snapshot,{...decision,id:'decline',choiceId:null},pending.snapshot.revision,g,new SeededRandom(99));
 assert.equal(declined.snapshot.state.find(c=>c.id===phantom.id)?.reactionAvailable,true);
 assert.equal(declined.snapshot.state.find(c=>c.id===master.id)?.currentHp,done.snapshot.state.find(c=>c.id===master.id)?.currentHp);
}

 // All published Dragon Eidolon traditions use the same acquired native ability.
 for(const tradition of dragonEidolonTraditions){
  const damageType=tradition==='arcane'?'force':tradition==='divine'?'spirit':tradition==='occult'?'mental':'fire';
  const choice={shape:'cone',damageType,tradition} as const;
  assert.ok(validDragonBreathChoice(choice));
  for(const other of ['force','spirit','mental'] as const)assert.equal(validDragonBreathChoice({...choice,damageType:other}),dragonBreathTypesFor(tradition).includes(other));
  const draft={...createRecommendedDraft('Summoner',3),subclassName:'Dragon Eidolon',attachCompanion:true,companionKind:'eidolon' as const,companionSubtype:'Dragon Eidolon',dragonBreathChoice:choice,selectedFeats:[],trainedSkills:[]};
  const pc=buildCharacterSheetFromDraft(draft);
  assert.equal(pc.spellcasters[0].tradition,tradition);
  assert.ok(builderLockedSkills(draft).has(dragonEidolonSkills[tradition]));
  assert.equal(pc.skills[dragonEidolonSkills[tradition]].profRank,2);
  const companion=pc.companions!.find(c=>c.kind==='eidolon')!;
  assert.deepEqual(companion.dragonBreathChoice,choice);
  const state=initializeCombatants([pc],encounter,[]);
  const dragon=state.find(c=>c.companionKind==='eidolon')!,master=state.find(c=>c.id===dragon.masterCombatantId)!;
  const spec=eidolonDragonBreathSpec(state,dragon);
  assert.equal(spec?.damageType,damageType);
  assert.deepEqual(spec?.traits,[tradition,damageType]);
  assert.equal(spec?.dc,master.spellcasters!.find(s=>s.tradition===tradition)!.spellDC);
  const different=dragonEidolonTraditions.find(t=>t!==tradition)!;
  assert.equal(eidolonDragonBreathSpec(state,{...dragon,dragonBreathChoice:{shape:'cone',damageType:'fire',tradition:different}}),undefined);
  assert.ok(eidolonArmorAuthorityIssue(state.map(c=>c.id===dragon.id?{...c,dragonBreathChoice:{shape:'cone',damageType:'fire',tradition:different}}:c),expectedEidolonArmor([pc])));
 }
