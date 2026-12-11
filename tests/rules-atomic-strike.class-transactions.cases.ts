import assert from 'node:assert/strict';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {projectCommanderBanner} from '../src/lib/rules/integration/commanderBanner';
import type {Combatant} from '../src/types/pf2e';
const rng={next:()=>0.5};

import {circleRequest,apparitionAuthority} from '../src/lib/rules/integration/animistCircle';
{
 const draft=createRecommendedDraft('Animist',1);
 const lit=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='animisticPractice'?{...c,value:'Liturgist'}:c)});
 const authority=apparitionAuthority(lit)!;assert.ok(authority);
 const actor:Combatant={...hero,id:'comb-pc-'+lit.id,sourceCharacterId:lit.id,className:'Animist',level:1,feats:lit.feats,animistApparitions:[...authority.ids],focusSpells:lit.focusSpells,focusPointsCurrent:1,actionsRemaining:3};
 const encounter={...defensiveGeometry.encounter,id:'circle-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:actor.id,round:1,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([actor]);
 const result=dispatchCombatAction(start,circleRequest('circle-native',actor.id,authority.ids[1]),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,1);
 assert.equal(result.snapshot.state[0].animistApparitions?.[0],authority.ids[1]);
 assert.equal(dispatchCombatAction(result.snapshot,circleRequest('circle-again',actor.id,authority.ids[0]),result.snapshot.revision,g,rng).snapshot.revision,result.snapshot.revision);
}

import {overdriveRequest} from '../src/lib/rules/integration/inventorOverdriveAction';
import {overdriveStrikeDamage} from '../src/lib/rules/integration/inventorOverdrive';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Inventor',7));
 const actor:Combatant={...hero,id:'inventor-native',className:'Inventor',level:7,feats:sheet.feats,skills:{...hero.skills,crafting:sheet.skills.crafting.modifier},playerAttributes:sheet.attributes,actionsRemaining:1,currentHp:100,maxHp:100};
 const encounter={...defensiveGeometry.encounter,id:'overdrive-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:actor.id,round:1,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([actor]);
 const result=dispatchCombatAction(start,overdriveRequest('overdrive-native',actor.id),0,g,{next:()=>0.999});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,0);
 assert.equal(overdriveStrikeDamage(result.snapshot.state[0]).base,sheet.attributes.int+2);
 const failed=dispatchCombatAction(start,overdriveRequest('overdrive-failure',actor.id),0,g,{next:()=>0});
 assert.ok(failed.route.route==='resolver'&&failed.route.result.status==='completed',JSON.stringify(failed.route));
 assert.equal(failed.snapshot.state[0].actionsRemaining,0);
 assert.equal(failed.snapshot.state[0].currentHp,96);
 assert.equal(overdriveStrikeDamage(failed.snapshot.state[0]).base,0);
}

import {GATHER_TO_ME,gatherStrideOptions,commanderTacticRequest} from '../src/lib/rules/integration/commanderTactics';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const commander:Combatant={...hero,id:'gather-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),daily:{preparedTactics:['Gather to Me!'],commanderSquadmateIds:['gather-ally-sheet']},x:0,y:0};
 const ally:Combatant={...hero,id:'gather-ally',sourceCharacterId:'gather-ally-sheet',x:2,y:0,actionsRemaining:0,reactionAvailable:true};
 const encounter={...defensiveGeometry.encounter,id:'gather-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id}};
 const state=[commander,ally],options=gatherStrideOptions(state,commander.id,ally.id,g.strike);
 const destination=options.find(p=>p.x===1&&p.y===0);assert.ok(destination);
 const selection={commanderId:commander.id,actionId:GATHER_TO_ME,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:destination.x,y:destination.y}]};
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('gather-native',selection),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);assert.equal(result.snapshot.state[1].actionsRemaining,0);
 assert.equal(result.snapshot.state[1].reactionAvailable,false);assert.equal(result.snapshot.state[1].x,1);
 const noReaction=[commander,{...ally,reactionAvailable:false}];
 const drilled={...selection,recipients:[{...selection.recipients[0],drilled:true}]};
 const extra=dispatchCombatAction(initialCombatantSnapshot(noReaction),commanderTacticRequest('gather-drilled',drilled),0,g,rng);
 assert.ok(extra.route.route==='resolver'&&extra.route.result.status==='completed',JSON.stringify(extra.route));
 assert.equal(extra.snapshot.state[1].reactionAvailable,false);assert.equal(extra.snapshot.state[1].x,1);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot(noReaction),commanderTacticRequest('gather-no-reaction',selection),0,g,rng).snapshot.revision,0);
 const selfDestination=gatherStrideOptions(state,commander.id,commander.id,g.strike).find(p=>p.x===0&&p.y===1);assert.ok(selfDestination);
 const combined={...selection,recipients:[...selection.recipients,{recipientId:commander.id,x:0,y:1}]};
 const moved=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('gather-combined',combined),0,g,rng);
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[0].y,1);assert.equal(moved.snapshot.state[0].reactionAvailable,false);assert.equal(moved.snapshot.state[0].actionsRemaining,2);
 const invalid={...selection,recipients:[{recipientId:ally.id,x:99,y:99}]};
 assert.equal(dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('gather-invalid',invalid),0,g,rng).snapshot.revision,0);
}

import {PINCER_ATTACK,pincerStepOptions} from '../src/lib/rules/integration/commanderTactics';
import {pincerAttackOffGuard,pincerCheckpointIssue} from '../src/lib/rules/integration/commanderTacticAuthority';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const commander:Combatant={...hero,id:'pincer-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),daily:{preparedTactics:['Pincer Attack'],commanderSquadmateIds:['pincer-ally-sheet','pincer-other-sheet']},x:0,y:0};
 const ally:Combatant={...hero,id:'pincer-ally',sourceCharacterId:'pincer-ally-sheet',x:2,y:0,actionsRemaining:0,reactionAvailable:true};
 const other:Combatant={...hero,id:'pincer-other',sourceCharacterId:'pincer-other-sheet',x:0,y:2,actionsRemaining:0,reactionAvailable:true};
 const foe:Combatant={...hero,id:'pincer-foe',side:'enemy',x:4,y:0};
 const encounter={...defensiveGeometry.encounter,id:'pincer-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id}};
 const state=[commander,ally,other,foe];
 assert.ok(pincerStepOptions(state,ally.id,g.strike).some(p=>p.x===3&&p.y===0));
 const selection={commanderId:commander.id,actionId:PINCER_ATTACK,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:3,y:0},{recipientId:other.id,x:1,y:2}]};
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('pincer-native',selection),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state;
 assert.equal(after[0].actionsRemaining,2);assert.equal(after[1].reactionAvailable,false);assert.equal(after[2].reactionAvailable,false);
 assert.equal(pincerAttackOffGuard(foe,after[0],after),true);
 assert.equal(pincerAttackOffGuard(foe,after[1],after),false);
 assert.equal(pincerAttackOffGuard(foe,after[2],after),true);
 assert.equal(isOffGuardAgainst(foe,after[2],after,true).offGuard,true);
 assert.equal(isOffGuardAgainst(foe,after[2],after,false).offGuard,false);
 assert.equal(pincerCheckpointIssue(after,after[0],['pincer-ally-sheet','pincer-other-sheet'],true),undefined);
 assert.ok(pincerCheckpointIssue(after,after[0],undefined,true));
 assert.ok(pincerCheckpointIssue(after,after[0],['pincer-ally-sheet'],true));
 const expired=after.map(c=>advanceCombatOwnedEffects(c,{kind:'turn',actorId:commander.id,boundary:'start'}));
 assert.equal(pincerAttackOffGuard(foe,expired[2],expired),false);
}

import {commanderBannerFearModifiers} from '../src/lib/rules/integration/commanderBannerAura';
import {resolveEffectiveSave} from '../src/lib/rules/combat/statistics';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const banner:Combatant={...hero,id:'aura-commander',className:'Commander',level:1,feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),x:0,y:0};
 const ally:Combatant={...hero,id:'aura-ally',x:1,y:0,conditions:[],saves:{fortitude:5,reflex:5,will:5}};
 const g=defensiveGeometry.strike, state=[banner,ally];
 const candidates=commanderBannerFearModifiers(state,ally,'will',['fear','mental'],g);
 assert.equal(candidates.length,1);
 const base=resolveEffectiveSave(ally,'will').total;
 assert.equal(resolveEffectiveSave(ally,'will',candidates).total,base+1);
 assert.equal(resolveEffectiveSave(ally,'will',[...candidates,{source:'other-status',type:'status',value:2}]).total,base+2);
 assert.deepEqual(commanderBannerFearModifiers(state,ally,'reflex',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,ally,'will',['mental'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,{...ally,x:8},'will',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,{...ally,conditions:[{name:'Blinded'}]},'will',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers([{...banner,commanderBanner:undefined},ally],ally,'will',['fear'],g),[]);
 assert.deepEqual(commanderBannerFearModifiers(state,{...ally,immunities:['mental']},'will',['fear'],g),[]);
}

import {DEFENSIVE_RETREAT,defensiveRetreatOptions} from '../src/lib/rules/integration/commanderTactics';
import {COMMANDER_BANNER_ITEM} from '../src/lib/rules/integration/commanderBanner';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
{
 const draft=createRecommendedDraft('Commander',1);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='fifthTactic'?{...c,value:'Defensive Retreat'}:c)});
 const held={...sheet,inventory:sheet.inventory?.map(i=>i.id===COMMANDER_BANNER_ITEM?{...i,carryState:'held' as const}:i)};
 const commander:Combatant={...hero,id:'retreat-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(held),carriedItems:ordinaryCombatItems(held),heldItemHands:{[COMMANDER_BANNER_ITEM]:1},daily:{preparedTactics:['Defensive Retreat'],commanderSquadmateIds:['retreat-ally-sheet']},x:0,y:0};
 const ally:Combatant={...hero,id:'retreat-ally',sourceCharacterId:'retreat-ally-sheet',x:4,y:1,actionsRemaining:0,reactionAvailable:false};
 const foe:Combatant={...hero,id:'retreat-foe',side:'enemy',x:5,y:1};
 const encounter={...defensiveGeometry.encounter,id:'retreat-native'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id}};
 const state=[commander,ally,foe],options=defensiveRetreatOptions(state,ally.id,g.strike);
 assert.ok(options.some(p=>p.x===1&&p.y===1&&p.steps.length===3));
 assert.ok(!options.some(p=>p.x===5&&p.y===0));
 const selection={commanderId:commander.id,actionId:DEFENSIVE_RETREAT,bannerConfirmed:true,recipients:[{recipientId:ally.id,x:1,y:1}]};
 const result=dispatchCombatAction(initialCombatantSnapshot(state),commanderTacticRequest('retreat-native',selection),0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[1].x,1);
 assert.equal(result.snapshot.state[1].reactionAvailable,false);assert.equal(result.snapshot.state[1].actionsRemaining,0);
}

import {explodeRequest} from '../src/lib/rules/integration/inventorExplode';
import {EXPLODE} from '../src/lib/rules/integration/inventorInnovation';
import {retuneInnovation} from '../src/lib/rules/integration/inventorUnstable';
import {nativeArmorCheckProfile} from '../src/lib/armorCheckRules';
for(const armor of [false,true]){
 const draft=createRecommendedDraft('Inventor',3);
 const pc=buildCharacterSheetFromDraft(armor?{...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:'Armor Innovation — Power Suit (Harmonic Oscillator; replaces starting armor)'}:c)}:draft);
 const innovation=pc.weaponInnovation,itemId=innovation?.itemId??pc.armorInnovationItemId;
 assert.ok(itemId);
 const inventor:Combatant={...hero,id:'exploding-inventor',className:'Inventor',level:3,classDC:19,feats:pc.feats,weapons:pc.weapons,weaponInnovation:innovation,armorCheck:nativeArmorCheckProfile(pc),heldWeaponHands:innovation?{[innovation.weaponId]:1}:{},daily:{}};
 const foe:Combatant={...hero,id:'explode-foe',side:'enemy',x:1,y:0,saves:{reflex:0,fortitude:0,will:0},heroPoints:0};
 const ally:Combatant={...foe,id:'explode-ally',side:'pc',x:0,y:1};
 const encounter={...defensiveGeometry.encounter,id:'explode-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:inventor.id,defensiveWindows:false,outcomeWindows:false}};
 const start=initialCombatantSnapshot([inventor,foe,ally]),request=explodeRequest('explode-native',start.state,inventor,g.strike);
 assert.equal(request.actionId,EXPLODE);assert.deepEqual(request.targetIds,[foe.id,ally.id]);
 assert.equal(dispatchCombatAction(start,{...request,targetIds:[foe.id]},0,g,{next:()=>.45}).snapshot.revision,0);
 const result=dispatchCombatAction(start,request,0,g,{next:()=>.45});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.ok(result.snapshot.state[1].currentHp<foe.currentHp&&result.snapshot.state[2].currentHp<ally.currentHp);
 assert.equal(result.snapshot.state[0].daily?.unstableInnovationItemId,itemId);
 assert.equal(retuneInnovation(pc,result.snapshot.state[0].daily)?.unstableInnovationItemId,undefined);
}

import {innovationArmorResistances} from '../src/lib/rules/integration/inventorArmorInnovation';
import {taggedClassChoiceOptions} from '../src/lib/taggedClassChoices';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {replaceExclusiveScopedEffect} from '../src/lib/rules/effects/sourceScopedEffects';
{
 const choices=taggedClassChoiceOptions('Inventor',1).find(o=>o.flag==='innovation')!.options;
 assert.ok(!choices.some(c=>c.includes('Subterfuge Suit (Muscular Exoskeleton')));
 assert.ok(!choices.some(c=>c.includes('Power Suit (Subtle Dampeners')));
 function armorActor(suit:string,modification:string,level=1){
  const draft=createRecommendedDraft('Inventor',level);
  const value=choices.find(c=>c.includes(suit+' ('+modification+';'))!;
  assert.ok(value);
  const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value}:c)});
  const armorCheck=nativeArmorCheckProfile(sheet);assert.ok(armorCheck?.grantedItemId);
  const actor:Combatant={...hero,id:'armor-'+modification,className:'Inventor',level,feats:sheet.feats,armorCheck,wearingArmor:true,conditions:[],sourceScopedEffects:[],resistances:[],speedFt:25,skills:{...hero.skills,crafting:sheet.skills.crafting.modifier},skillRanks:{crafting:sheet.skills.crafting.profRank},playerAttributes:sheet.attributes};
  return actor;
 }
 function overdriven(a:Combatant):Combatant{
  return {...a,sourceScopedEffects:replaceExclusiveScopedEffect([],a.id,'feat-effects:1XlJ9xLzL19GHoOL',{targetId:a.id,option:'success',duration:{kind:'turns',actorId:a.id,boundary:'start',remaining:10}})};
 }
 const metallic=armorActor('Power Suit','Metallic Reactance',3);
 assert.deepEqual(innovationArmorResistances(metallic),[{type:'acid',value:4},{type:'electricity',value:4}]);
 const liveMetal=overdriven(metallic);
 assert.equal(resolveCombatDamageMitigation([liveMetal],liveMetal,{targetId:liveMetal.id,rawDamage:10,damageType:'acid'}).total,4);
 const thermal=armorActor('Subterfuge Suit','Phlogistonic Regulator',1);
 assert.deepEqual(innovationArmorResistances(thermal),[]);
 const hot=overdriven(thermal);
 assert.equal(resolveCombatDamageMitigation([hot],hot,{targetId:hot.id,rawDamage:10,damageType:'fire'}).total,8);
 const speed=armorActor('Power Suit','Speed Boosters');
 assert.equal(movementAllowanceFt(speed,[speed],'stride'),30);
 const fast=overdriven(speed);
 assert.equal(movementAllowanceFt(fast,[fast],'stride'),35);
 const unarmored={...fast,armorCheck:undefined};
 assert.equal(movementAllowanceFt(unarmored,[unarmored],'stride'),25);
 for(const [suit,mod,skill] of [['Power Suit','Muscular Exoskeleton','athletics'],['Subterfuge Suit','Subtle Dampeners','stealth']] as const){
  const trained=armorActor(suit,mod),master=armorActor(suit,mod,7);
  const check=(a:Combatant,extra:Parameters<typeof resolveCombatSkillCheck>[2]=[])=>resolveCombatSkillCheck(a,skill,extra,'rolled-skill').total;
  assert.equal(check(overdriven(trained)),check(trained)+1);
  assert.equal(check(overdriven(master)),check(master)+2);
  const higher=[{source:'test:larger-circumstance',type:'circumstance' as const,value:3}];
  assert.equal(check(overdriven(master),higher),check(master,higher));
 }
}

import {constructChoiceOptions,constructCombatFacts} from '../src/lib/rules/integration/constructCompanion';
import {constructInnovationResourceId} from '../src/lib/rules/integration/inventorInnovation';
{
 const draft=createRecommendedDraft('Inventor',3);
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c)});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const inventor:Combatant={...hero,id:'comb-pc-'+sheet.id,className:'Inventor',level:3,classDC:19,feats:sheet.feats,daily:{},x:0,y:0};
 const comp:Combatant={...hero,...constructCombatFacts(sheet,prototype),id:'comb-comp-'+prototype.id,masterCombatantId:inventor.id,companionKind:'minion',level:3,currentHp:prototype.maxHp,maxHp:prototype.maxHp,x:4,y:0,commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false};
 const foe:Combatant={...hero,id:'construct-explode-foe',side:'enemy',x:5,y:0,saves:{reflex:0,fortitude:0,will:0}};
 const ally:Combatant={...foe,id:'construct-explode-ally',side:'pc',x:4,y:1};
 const encounter={...defensiveGeometry.encounter,id:'construct-explode-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:inventor.id,defensiveWindows:false,outcomeWindows:false}};
 const initial=initialCombatantSnapshot([inventor,comp,foe,ally]);
 const request=explodeRequest('construct-explode-native',initial.state,comp,g.strike);
 assert.deepEqual(request.targetIds,[foe.id,ally.id]);
 for(const invalid of [{...comp,commandedThisTurn:false},{...comp,actionsRemaining:1},{...comp,masterCombatantId:'other'}]){
  const bad=initialCombatantSnapshot([inventor,invalid,foe,ally]);
  assert.equal(dispatchCombatAction(bad,request,0,g,{next:()=>0}).snapshot.revision,0);
 }
 assert.equal(dispatchCombatAction(initial,{...request,targetIds:[foe.id]},0,g,{next:()=>0}).snapshot.revision,0);
 const result=dispatchCombatAction(initial,request,0,g,{next:()=>0});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const [ownerAfter,constructAfter,foeAfter,allyAfter]=result.snapshot.state;
 assert.equal(ownerAfter.actionsRemaining,3);
 assert.equal(ownerAfter.currentHp,inventor.currentHp);
 assert.equal(ownerAfter.daily?.unstableInnovationItemId,constructInnovationResourceId(prototype.id));
 assert.equal(constructAfter.actionsRemaining,0);
 assert.equal(constructAfter.currentHp,comp.currentHp-1);
 assert.ok(foeAfter.currentHp<foe.currentHp&&allyAfter.currentHp<ally.currentHp);
 const locked=initialCombatantSnapshot([{...inventor,daily:ownerAfter.daily},comp,foe,ally]);
 assert.equal(dispatchCombatAction(locked,request,0,g,{next:()=>0}).snapshot.revision,0);
 // The nearby owner is a distinct HP recipient, not a shared-health partner.
 const adjacent={...inventor,x:3,y:0,saves:{reflex:0,fortitude:0,will:0}};
 const linked=initialCombatantSnapshot([adjacent,comp,foe,ally]);
 const nearbyRequest=explodeRequest('construct-explode-nearby-owner',linked.state,comp,g.strike);
 assert.deepEqual(nearbyRequest.targetIds,[adjacent.id,foe.id,ally.id]);
 const nearby=dispatchCombatAction(linked,nearbyRequest,0,g,{next:()=>0});
 assert.ok(nearby.route.route==='resolver'&&nearby.route.result.status==='completed',JSON.stringify(nearby.route));
 assert.equal(nearby.snapshot.state[0].currentHp,adjacent.currentHp-6);
 assert.equal(nearby.snapshot.state[0].actionsRemaining,3);
 assert.equal(nearby.snapshot.state[1].currentHp,comp.currentHp-1);
 assert.equal(nearby.snapshot.state[1].actionsRemaining,0);
 // Shared HP and unreviewed linked recipients still reject before payment.
 const eidolon:Combatant={...ally,id:'linked-eidolon',companionKind:'eidolon',masterCombatantId:ally.id};
 const shared=initialCombatantSnapshot([inventor,comp,foe,ally,eidolon]);
 const sharedRequest=explodeRequest('construct-explode-shared-hp',shared.state,comp,g.strike);
 assert.equal(dispatchCombatAction(shared,sharedRequest,0,g,{next:()=>0}).snapshot.revision,0);
}

import {ADVANCED_CONSTRUCT_COMPANION,createPrototypeConstruct} from '../src/lib/rules/integration/constructCompanion';
import {autonomousConstructRequest,minionCommandRequest} from '../src/lib/rules/integration/minionCommand';
import {planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {moveRequest,strikeRequest,standRequest} from '../src/lib/rules/integration/basicCombatActions';
{
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c)});
 const original=sheet.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const feat={...sheet.feats[0],id:'test:advanced-autonomous',name:'Advanced Construct Companion',level:4,actions:'passive' as const,publishedFeatSourceId:ADVANCED_CONSTRUCT_COMPANION,sourceLink:undefined};
 const prototype=createPrototypeConstruct(original.id,original.name,4,choice.choice,true);
 const advanced={...sheet,level:4,feats:[...sheet.feats,feat],companions:[prototype]};
 const owner:Combatant={...hero,id:'comb-pc-'+sheet.id,className:'Inventor',level:4,feats:advanced.feats,actionsRemaining:0,x:0,y:0};
 const comp:Combatant={...hero,...constructCombatFacts(advanced,prototype),id:'comb-comp-'+prototype.id,masterCombatantId:owner.id,companionKind:'minion',level:4,currentHp:prototype.maxHp,maxHp:prototype.maxHp,ac:prototype.ac,speedFt:prototype.speedFt,weapons:prototype.weapons,skills:prototype.skills,saves:prototype.saves,perception:prototype.perception,x:2,y:0,commandedThisTurn:false,matureFreeActionUsed:false,actionsRemaining:0,reactionAvailable:false};
 const foe:Combatant={...hero,id:'autonomous-foe',side:'enemy',x:3,y:0,currentHp:100,maxHp:100};
 const encounter={...defensiveGeometry.encounter,id:'construct-autonomous-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:owner.id,defensiveWindows:false,outcomeWindows:false}};
 const initial=initialCombatantSnapshot([owner,comp,foe]);
 const request=autonomousConstructRequest('construct-auto',owner.id,comp.id);
 const activated=dispatchCombatAction(initial,request,0,g,rng);
 assert.ok(activated.route.route==='resolver'&&activated.route.result.status==='completed',JSON.stringify(activated.route));
 const snapshot=activated.snapshot,live=snapshot.state[1];
 assert.equal(snapshot.state[0].actionsRemaining,0);
 assert.equal(live.actionsRemaining,1);
 assert.equal(live.matureFreeActionUsed,true);
 assert.equal(live.commandedThisTurn,false);
 assert.ok(planCombatActionDebit(snapshot.state,live.id,1,0,'stride'));
 assert.ok(planCombatActionDebit(snapshot.state,live.id,1,0,'strike'));
 for(const kind of ['ordinary','step','swim','basic:stand','basic:seek','basic:raise-shield'])assert.equal(planCombatActionDebit(snapshot.state,live.id,1,0,kind),null);
 for(const req of [autonomousConstructRequest('construct-auto-repeat',owner.id,comp.id),minionCommandRequest('construct-auto-command',owner.id,comp.id),moveRequest('construct-auto-step',comp.id,'step',2,1),standRequest('construct-auto-stand',comp.id)]){
  assert.equal(dispatchCombatAction(snapshot,req,snapshot.revision,g,rng).snapshot.revision,snapshot.revision);
 }
 const moved=dispatchCombatAction(snapshot,moveRequest('construct-auto-stride',comp.id,'stride',2,1),snapshot.revision,g,rng);
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[1].actionsRemaining,0);
 assert.equal(moved.snapshot.state[1].y,1);
 assert.equal(moved.snapshot.state[0].actionsRemaining,0);
 const attacked=dispatchCombatAction(snapshot,strikeRequest('construct-auto-strike',comp.id,foe.id,prototype.weapons[0].id),snapshot.revision,g,{next:()=>.999999});
 assert.ok(attacked.route.route==='resolver'&&attacked.route.result.status==='completed',JSON.stringify(attacked.route));
 assert.equal(attacked.snapshot.state[1].actionsRemaining,0);
 assert.equal(attacked.snapshot.state[1].attacksThisTurn,1);
 assert.ok(attacked.snapshot.state[2].currentHp<foe.currentHp);
 assert.equal(dispatchCombatAction(attacked.snapshot,strikeRequest('construct-auto-strike-repeat',comp.id,foe.id,prototype.weapons[0].id),attacked.snapshot.revision,g,rng).snapshot.revision,attacked.snapshot.revision);
 for(const bad of [[{...owner,feats:sheet.feats},comp,foe],[owner,{...comp,currentHp:0},foe],[owner,{...comp,commandedThisTurn:true},foe]]){
  assert.equal(dispatchCombatAction(initialCombatantSnapshot(bad),request,0,g,rng).snapshot.revision,0);
 }
}

import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
{
 const draft=createRecommendedDraft('Inventor',1);
 const option=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:accelerated-mobility')!;
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='innovation'?{...c,value:option.label}:c)});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const p=createPrototypeConstruct(prototype.id,prototype.name,7,option.choice,0,'antimagic-construction');
 const target:Combatant={...hero,id:'comb-comp-'+p.id,level:7,masterCombatantId:'comb-pc-'+sheet.id,companionKind:'minion',constructPrototype:p.constructPrototype,constructBreakthrough:'antimagic-construction',ac:p.ac,saves:p.saves,skills:p.skills,weapons:p.weapons};
 const ordinary={...target,constructBreakthrough:undefined};
 const tiles=new Map();
 assert.equal(getEffectiveAC(target,null,[target],tiles,{spell:true}).ac,getEffectiveAC(ordinary,null,[ordinary],tiles,{spell:true}).ac+2);
 assert.equal(getEffectiveAC(target,null,[target],tiles).ac,getEffectiveAC(ordinary,null,[ordinary],tiles).ac);
 assert.equal(getEffectiveAC(target,null,[target],tiles,{spell:true,extraCircumstanceAC:4}).ac,getEffectiveAC(ordinary,null,[ordinary],tiles,{extraCircumstanceAC:4}).ac);
 const spell={rank:3,isCantrip:false,isFocus:false,traits:['arcane']};
 for(const save of ['fortitude','reflex','will'] as const){
  const check=resolveSpellSave(hero,target,spell,save,10,20);
  assert.equal(check.total,resolveSpellSave(hero,ordinary,spell,save,10,20).total+2);
  const larger=[{source:'test:larger-circumstance',type:'circumstance' as const,value:4}];
  assert.equal(resolveSpellSave(hero,target,spell,save,10,20,larger).total,resolveSpellSave(hero,ordinary,spell,save,10,20,larger).total);
 }
}

import {TURRET_ACTION,turretActive,prototypeProjectile,BREAKTHROUGH_INNOVATION} from '../src/lib/rules/integration/constructCompanion';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
{
 const draft=createRecommendedDraft('Inventor',1);
 const option=constructChoiceOptions.find(o=>o.extra==='Medium:slashing:projectile-launcher-p')!;
 const start=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:option.label}:c);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:start});
 const prototype=sheet.companions?.find(c=>c.constructPrototype);assert.ok(prototype);
 const feats=directClassFeatureRecords('Inventor',7,[...start,{sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value:'Turret Configuration'}]).records;
 const p=createPrototypeConstruct(prototype.id,prototype.name,7,option.choice,0,'turret-configuration');
 const advanced={...sheet,level:7,feats,companions:[p]};
 const owner:Combatant={...hero,id:'comb-pc-'+sheet.id,className:'Inventor',level:7,feats,x:0,y:0};
 const comp:Combatant={...hero,...constructCombatFacts(advanced,p),id:'comb-comp-'+p.id,level:7,masterCombatantId:owner.id,companionKind:'minion',currentHp:p.maxHp,maxHp:p.maxHp,weapons:p.weapons,commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false,x:2,y:0};
 const encounter={...defensiveGeometry.encounter,id:'turret-test'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:owner.id,defensiveWindows:false,outcomeWindows:false}};
 const initial=initialCombatantSnapshot([owner,comp]);
 const request={id:'deploy-turret',actorId:comp.id,actionId:TURRET_ACTION,targetIds:[]};
 const deployed=dispatchCombatAction(initial,request,0,g,rng);
 assert.ok(deployed.route.route==='resolver'&&deployed.route.result.status==='completed',JSON.stringify(deployed.route));
 const live=deployed.snapshot.state[1],projectile=live.weapons[2];
 assert.equal(live.actionsRemaining,1);assert.equal(deployed.snapshot.state[0].actionsRemaining,3);
 assert.equal(turretActive(live),true);assert.equal(projectile.damageDie,6);assert.equal(projectile.rangeIncrementFt,60);
 assert.ok(prototypeProjectile(live,projectile));
 assert.ok(combatActionRestrictions(live,{id:'stride',traits:['move']}).length);
 assert.equal(dispatchCombatAction(deployed.snapshot,moveRequest('turret-stride',live.id,'stride',3,0),deployed.snapshot.revision,g,rng).snapshot.revision,deployed.snapshot.revision);
 const retracted=dispatchCombatAction(deployed.snapshot,{...request,id:'retract-turret'},deployed.snapshot.revision,g,rng);
 assert.ok(retracted.route.route==='resolver'&&retracted.route.result.status==='completed',JSON.stringify(retracted.route));
 assert.equal(turretActive(retracted.snapshot.state[1]),false);assert.equal(retracted.snapshot.state[1].actionsRemaining,0);
 assert.equal(retracted.snapshot.state[1].weapons[2].damageDie,4);assert.equal(retracted.snapshot.state[1].weapons[2].rangeIncrementFt,30);
 const invalid=initialCombatantSnapshot([owner,{...comp,commandedThisTurn:false}]);
 assert.equal(dispatchCombatAction(invalid,request,0,g,rng).snapshot.revision,0);
}
