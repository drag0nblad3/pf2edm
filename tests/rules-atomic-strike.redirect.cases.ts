import type {WeaponAttack} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import {hero,enemy,defensiveGeometry,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {INTERCEPT_ATTACK} from '../src/lib/rules/integration/guardianActions';
import {redirectPhysicalDamageInput} from '../src/lib/rules/integration/damageRedirection';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
const guardianSheet=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
const defender={...hero,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:10}]};
const guardian={...hero,id:'guardian',name:'Guardian',className:'Guardian',feats:guardianSheet.feats,x:0,y:1,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:3}]};
const second={...guardian,id:'guardian-2',x:1,y:1};
const actors=[enemy,defender,guardian,second];
const raw={targetId:defender.id,rawDamage:20,damageType:'slashing',extra:{packets:[{type:'slashing',amount:20}],attackerId:enemy.id}};
const redirect=redirectPhysicalDamageInput(actors,raw,guardian.id);
assert.ok(redirect);
assert.equal(resolveCombatDamageMitigation(actors,defender,raw).total,10);
assert.equal(resolveCombatDamageMitigation(actors,guardian,redirect).total,17);
assert.equal(redirectPhysicalDamageInput(actors,{...raw,extra:{...raw.extra,blockHardness:2}},guardian.id),undefined);
const request=strikeRequest('redirect-test',enemy.id,defender.id,sword.id);
const rng={next:()=>0.5};
const start=initialCombatantSnapshot(actors);
const pending=dispatchCombatAction(start,request,0,defensiveGeometry,rng);
assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
const prompt=pendingCombatPrompt(pending.snapshot)!;
assert.equal(prompt.choices[0].actionId,INTERCEPT_ATTACK);
assert.equal(prompt.reactorId,guardian.id);
const accept=combatPromptDecision(prompt,prompt.choices[0].id);
const done=resumeCombatAction(pending.snapshot,accept,pending.snapshot.revision,defensiveGeometry,rng);
assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
const state=done.snapshot.state;
assert.equal(state.find(c=>c.id===defender.id)?.currentHp,100);
assert.equal(state.find(c=>c.id===guardian.id)?.reactionAvailable,false);
assert.equal(state.find(c=>c.id===second.id)?.reactionAvailable,true);
const receipt=done.snapshot.receipts[0],packet=receipt.changes.find(c=>c.type==='strike.damage')!;
assert.equal(packet.entityId,guardian.id);
assert.equal(state.find(c=>c.id===guardian.id)?.currentHp,100-Math.max(0,Number(packet.data.amount)-3));
assert.equal(receipt.changes.filter(c=>c.type==='strike.redirect-recipient').length,1);
assert.deepEqual(resumeCombatAction(done.snapshot,accept,pending.snapshot.revision,defensiveGeometry,rng).snapshot,done.snapshot);
console.log('Guardian intercept uses original physical packets, exclusive response and new recipient mitigation');

import type {Combatant,ConditionInstance} from '../src/types/pf2e';
const expiryRecipient:ConditionInstance={name:'Fascinated',sourceId:enemy.id,applicationId:'recipient-only',sourceHostilityExpiry:'recipient'};
const expiryAllies:ConditionInstance={...expiryRecipient,applicationId:'allies-too',sourceHostilityExpiry:'recipient-or-allies'};
const unrelated:ConditionInstance={...expiryRecipient,sourceId:'someone-else',applicationId:'unrelated'};
const fascinated={...hero,currentHp:100,maxHp:100,conditions:[expiryRecipient,expiryAllies,unrelated]};
const ally={...hero,id:'other-hero',x:1,y:1};
const hostileInitial=initialCombatantSnapshot([enemy,fascinated,ally]);
for(const [target,remaining] of [[fascinated.id,['unrelated']],[ally.id,['recipient-only','unrelated']]] as const){
 const result=dispatchCombatAction(hostileInitial,strikeRequest('hostile-'+target,enemy.id,target,sword.id),0,defensiveGeometry,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.deepEqual(result.snapshot.state.find(c=>c.id===fascinated.id)?.conditions.filter(c=>c.name==='Fascinated').map(c=>c.applicationId),remaining);
}

import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
{
 const deferred:ConditionInstance={...expiryRecipient,applicationId:'delayed-release',sourceHostilityExpiry:'recipient-at-origin-end'};
 const target={...fascinated,conditions:[deferred,unrelated]};
 const outcome=dispatchCombatAction(initialCombatantSnapshot([enemy,target,ally]),strikeRequest('delayed-release',enemy.id,target.id,sword.id),0,defensiveGeometry,rng);
 assert.ok(outcome.route.route==='resolver'&&outcome.route.result.status==='completed');
 const live=outcome.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(live.conditions.find(c=>c.applicationId==='delayed-release')?.durationRounds,1);
 const wrongTurn=tickConditionDurations(outcome.snapshot.state,[target.id],'end').combatants;
 assert.ok(wrongTurn.find(c=>c.id===target.id)?.conditions.some(c=>c.applicationId==='delayed-release'));
 const released=tickConditionDurations(wrongTurn,[enemy.id],'end').combatants;
 assert.deepEqual(released.find(c=>c.id===target.id)?.conditions.filter(c=>c.name==='Fascinated').map(c=>c.applicationId),['unrelated']);
}

import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {guardianRestrictedReactionEligible,grantGuardianInitiativeReactions,spendGuardianRestrictedReaction} from '../src/lib/rules/integration/guardianReactionTime';
const reactionTimeSheet=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',7));
const reactionTimeGuardian={...guardian,level:7,feats:reactionTimeSheet.feats};
const reactionEncounter={...defensiveGeometry.encounter,id:'reaction-time-test'};
const reactionGeometry={...defensiveGeometry,encounter:reactionEncounter,strike:{...defensiveGeometry.strike,encounter:reactionEncounter}};
const clock={encounterId:reactionEncounter.id};
const reactionAction={id:INTERCEPT_ATTACK,traits:['guardian']};
const beforeTurn=[enemy,reactionTimeGuardian,defender];
const started=settleTurnBoundary(beforeTurn,enemy.id,1,new Set([enemy.id]),clock).state;
const startedGuardian=started.find(a=>a.id===guardian.id)!;
assert.equal(guardianRestrictedReactionEligible(startedGuardian,reactionAction,clock.encounterId),true);
assert.equal(guardianRestrictedReactionEligible(startedGuardian,{id:'reaction:nimble-dodge',traits:[]},clock.encounterId),false);
assert.equal(guardianRestrictedReactionEligible(startedGuardian,reactionAction,'different-encounter'),false);
const afterGuardian=settleTurnBoundary(started,guardian.id,1,new Set([guardian.id]),clock).state;
const afterDefender=settleTurnBoundary(afterGuardian,defender.id,1,new Set([defender.id]),clock).state;
const reactionStart=initialCombatantSnapshot(afterDefender);
const offered=dispatchCombatAction(reactionStart,strikeRequest('guardian-reaction-time',enemy.id,defender.id,sword.id),0,reactionGeometry,rng);
assert.ok(offered.snapshot.pending,JSON.stringify(offered.route));
const offer=pendingCombatPrompt(offered.snapshot)!;
const paid=resumeCombatAction(offered.snapshot,combatPromptDecision(offer,offer.choices.find(c=>c.actionId===INTERCEPT_ATTACK)!.id),offered.snapshot.revision,reactionGeometry,rng);
assert.equal(paid.snapshot.receipts[0]?.status,'completed');
const paidGuardian=paid.snapshot.state.find(a=>a.id===guardian.id)!;
assert.equal(paidGuardian.reactionAvailable,true);
assert.equal(guardianRestrictedReactionEligible(paidGuardian,reactionAction,clock.encounterId),false);
assert.ok(paid.snapshot.receipts[0].changes.some(c=>c.type==='strike.redirect-recipient'&&c.data.restricted===true));
const nextGuardian=settleTurnBoundary(paid.snapshot.state,enemy.id,2,new Set([enemy.id]),clock).state.find(a=>a.id===guardian.id)!;
assert.equal(guardianRestrictedReactionEligible(nextGuardian,reactionAction,clock.encounterId),true);
console.log('Guardian Reaction Time grants and consumes an independent source-owned reaction through the actual turn and Strike transaction owners.');

import {blocker} from './rules-atomic-strike.core-reactions-checkpoints.cases';
const restrictedBlocker={...startedGuardian,hasShieldBlock:true,shieldHeld:true,shield:blocker.shield,conditions:[{name:'Shield Raised' as const}],reactionAvailable:false,resistances:[]};
const shieldStart=initialCombatantSnapshot([enemy,restrictedBlocker]);
const shieldRequest=strikeRequest('guardian-restricted-shield',enemy.id,guardian.id,sword.id);
const shieldPending=dispatchCombatAction(shieldStart,shieldRequest,0,reactionGeometry,rng);
assert.ok(shieldPending.snapshot.pending,JSON.stringify(shieldPending.route));
const shieldOffer=pendingCombatPrompt(shieldPending.snapshot)!;
const shieldChoice=shieldOffer.choices.find(c=>c.actionId==='reaction:shield-block');
assert.ok(shieldChoice);
const shieldPaid=resumeCombatAction(shieldPending.snapshot,combatPromptDecision(shieldOffer,shieldChoice.id),shieldPending.snapshot.revision,reactionGeometry,rng);
const shieldDeclined=resumeCombatAction(shieldPending.snapshot,combatPromptDecision(shieldOffer,null),shieldPending.snapshot.revision,reactionGeometry,rng);
const blockActor=shieldPaid.snapshot.state.find(a=>a.id===guardian.id)!;
const declineActor=shieldDeclined.snapshot.state.find(a=>a.id===guardian.id)!;
assert.equal(shieldPaid.snapshot.receipts[0]?.status,'completed');
assert.equal(shieldDeclined.snapshot.receipts[0]?.status,'completed');
assert.equal(blockActor.currentHp,declineActor.currentHp+5);
assert.equal(guardianRestrictedReactionEligible(blockActor,{id:'reaction:shield-block',traits:[]},clock.encounterId),false);
assert.equal(guardianRestrictedReactionEligible(declineActor,{id:'reaction:shield-block',traits:[]},clock.encounterId),true);
assert.equal(declineActor.shield?.currentHp,100);
const quickBlock={...restrictedBlocker,className:'Champion',level:8,firstTurnStarted:true,conditions:[{name:'Shield Raised' as const}],feats:[{id:'feats:pRqcm5P2ZFihSpVI',name:'Quick Shield Block',level:8,category:'Class'}] as Combatant['feats']};
const quickReady=grantGuardianInitiativeReactions(quickBlock,clock.encounterId);
const qb={id:'reaction:shield-block',traits:[]};
assert.ok(guardianRestrictedReactionEligible(quickReady,qb,clock.encounterId));
assert.equal(guardianRestrictedReactionEligible(quickReady,reactionAction,clock.encounterId),false);
assert.equal(guardianRestrictedReactionEligible(grantGuardianInitiativeReactions({...quickBlock,firstTurnStarted:false},clock.encounterId),qb,clock.encounterId),false);
const quickSpent=spendGuardianRestrictedReaction(quickReady,qb,clock.encounterId);
assert.equal(guardianRestrictedReactionEligible(quickSpent,qb,clock.encounterId),false);
// Warden and Greater Security use the same ally-facing Shield Block receipt.
{
 const {classifyImportedFeat}=await import('../src/lib/pf2eCompendium');
 const {allyShieldBlockFeat,greaterSecurityProtects}=await import('../src/lib/rules/combat/spiritShields');
 const {hasActionGrant}=await import('../src/lib/rules/imports/actionGrants');
 const {getEffectiveAC}=await import('../src/lib/rules/combat/armorClass');
 const warden={...blocker,id:'warden',className:'Champion',level:8,x:0,y:1,firstTurnStarted:true,feats:[classifyImportedFeat('Shield Warden','Class',6),classifyImportedFeat('Quick Shield Block','Class',8)],reactionAvailable:false};
 const ready=grantGuardianInitiativeReactions(warden,clock.encounterId);
 const bare={...defender,resistances:[],reactionAvailable:false,conditions:[]};
 assert.ok(allyShieldBlockFeat(ready,bare));assert.ok(hasActionGrant(ready,'reaction:shield-block'));
 assert.ok(guardianRestrictedReactionEligible(ready,qb,clock.encounterId));
 const security={...ready,id:'security',x:0,y:3,feats:[classifyImportedFeat('Greater Security','Class',8)],reactionAvailable:true};
 const linked={...bare,conditions:[{name:'Spirit Shield' as const,value:1,sourceId:security.id}]};
 assert.ok(greaterSecurityProtects(security,linked));
 const ac=(owner:Combatant)=>getEffectiveAC(linked,null,[linked,owner],reactionGeometry.tileMap).ac;
 assert.equal(ac(security),ac({...security,conditions:[]})+2);
 assert.equal(ac({...security,shieldHeld:false}),ac({...security,conditions:[]}));
 assert.equal(greaterSecurityProtects({...security,feats:[]},linked),false);
 const cases:[Combatant,Combatant][]=[[ready,bare],[security,linked],[ready,{...bare,hasShieldBlock:true,reactionAvailable:true,shieldHeld:true,shield:blocker.shield,conditions:[{name:'Shield Raised'}]}]];
 for(const [owner,ally] of cases){
  const start=initialCombatantSnapshot([enemy,ally,owner]);
  const pending=dispatchCombatAction(start,strikeRequest('ally-block-'+owner.id,enemy.id,ally.id,sword.id),0,reactionGeometry,rng);
  const prompt=pendingCombatPrompt(pending.snapshot);
  assert.ok(prompt,JSON.stringify(pending.route).slice(0,700));
  assert.equal(prompt.reactorId,owner.id);
  const choice=prompt.choices.find(c=>c.actionId==='reaction:shield-block');assert.ok(choice);
  const accepted=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,choice.id),pending.snapshot.revision,reactionGeometry,rng);
  let declined=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,null),pending.snapshot.revision,reactionGeometry,rng);
  const next=pendingCombatPrompt(declined.snapshot);
  if(next)declined=resumeCombatAction(declined.snapshot,combatPromptDecision(next,null),declined.snapshot.revision,reactionGeometry,rng);
  assert.equal(accepted.snapshot.receipts[0]?.status,'completed');
  assert.equal(accepted.snapshot.state.find(c=>c.id===ally.id)!.currentHp,declined.snapshot.state.find(c=>c.id===ally.id)!.currentHp+5);
  assert.equal(accepted.snapshot.state.find(c=>c.id===owner.id)!.currentHp,owner.currentHp);
  assert.ok(accepted.snapshot.state.find(c=>c.id===owner.id)!.shield!.currentHp<owner.shield!.currentHp);
 }
}




// The linked defensive ephemeral modifier is applied to the actual enemy
// attack roll, not stored as AC or a persistent attacker condition.
import {SHIFT_IMMANENCE,applyExemplarSparkChange} from '../src/lib/rules/integration/exemplarSpark';
import {scopedIncomingAttackModifiers} from '../src/lib/rules/imports/scopedClassRules';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',3));
 const exemplar={...hero,className:'Exemplar',level:3,feats:sheet.feats,currentHp:100,maxHp:100};
 const eye='class-features:Em5gwwyVHql9cSW2';
 const active=applyExemplarSparkChange([exemplar],{id:'eye-test',type:'exemplar.spark',entityId:exemplar.id,
  source:{id:SHIFT_IMMANENCE,kind:'class',name:'Shift Immanence'},
  data:{encounterId:'eye-encounter',round:1,nextIkon:eye,dice:[]}})[0];
 const before=(target:Combatant,attacker=enemy)=>{
  const result=dispatchCombatAction(initialCombatantSnapshot([attacker,target]),
   strikeRequest('eye-strike',attacker.id,target.id,sword.id),0,defensiveGeometry,rng);
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  return result.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')!.data.bonus;
 };
 assert.equal(Number(before(exemplar))-Number(before({...active,feats:sheet.feats})),1);
 assert.equal(before({...active,feats:sheet.feats},{...enemy,immunities:['mental']}),before(exemplar));
 assert.equal(scopedIncomingAttackModifiers(enemy,active,true,true).length,0);
 assert.equal(scopedIncomingAttackModifiers(enemy,active,false,false).length,0);
 assert.equal(scopedIncomingAttackModifiers({...enemy,traits:['mindless']},active,false,true).length,0);
 assert.equal(scopedIncomingAttackModifiers(enemy,{...active,feats:[]},false,true).length,0);
}

import {CAPTIVATING_CHARM,exemplarSparkRequest} from '../src/lib/rules/integration/exemplarSpark';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',3));
 const exemplar:Combatant={...hero,className:'Exemplar',level:3,feats:sheet.feats,classDC:20};
 const eye='class-features:Em5gwwyVHql9cSW2',scar='class-features:9mYcuun58wYNL1Ci';
 const active=applyExemplarSparkChange([exemplar],{id:'charm-shift',type:'exemplar.spark',entityId:exemplar.id,source:{id:SHIFT_IMMANENCE,kind:'class',name:'Shift Immanence'},data:{encounterId:'charm-encounter',round:1,nextIkon:eye,dice:[]}})[0];
 const encounter={...defensiveGeometry.encounter,id:'charm-encounter'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:active.id}};
 const target:Combatant={...enemy,saves:{fortitude:5,reflex:5,will:5}};
 const req=exemplarSparkRequest('captivating-charm',active.id,CAPTIVATING_CHARM,scar,target.id);
 const initial=initialCombatantSnapshot([active,target]);
 const cast=dispatchCombatAction(initial,req,0,g,{next:()=>0.45});
 assert.ok(cast.route.route==='resolver'&&cast.route.result.status==='completed',JSON.stringify(cast.route));
 assert.equal(cast.snapshot.state[0].actionsRemaining,1);
 const fascinated=cast.snapshot.state[1].conditions.find(c=>c.name==='Fascinated');
 assert.equal(fascinated?.sourceHostilityExpiry,'recipient');
 assert.equal(fascinated?.expiresOnId,active.id);
 assert.equal(fascinated?.vsId,active.id);
 assert.equal(cast.snapshot.receipts[0].events.find(e=>e.type==='check.degree')?.data.dc,20);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([exemplar,target]),req,0,g,rng).snapshot.revision,0);
 const swarm=initialCombatantSnapshot([active,{...target,immunities:['swarm-mind']}]);
 assert.equal(dispatchCombatAction(swarm,req,0,g,{next:()=>{throw Error('Immune Charm recipient');}}).snapshot.revision,0);
}

import {projectCommanderBanner,COMMANDER_BANNER_ITEM,setCommanderBannerCompanion,commanderBannerBearer,commanderBannerReady} from '../src/lib/rules/integration/commanderBanner';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {commanderTacticRequest,STRIKE_HARD,RELOAD_TACTIC} from '../src/lib/rules/integration/commanderTactics';
import {COMMANDERS_COMPANION_SOURCE} from '../src/lib/pf2eCompanions';
import {commanderSignalRecipients,projectAdjacentSwap} from '../src/lib/rules/integration/commanderTactics';
import {commanderBannerAffects} from '../src/lib/rules/integration/commanderBannerAura';
import {minionCommandRequest} from '../src/lib/rules/integration/minionCommand';
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Commander',1),selectedFeats:["Commander's Companion"],attachCompanion:false,companionSubtype:'Wolf'});
 const comp=sheet.companions?.[0];assert.ok(comp&&comp.companionGrantSourceId===COMMANDERS_COMPANION_SOURCE&&!comp.isMature);
 const heldSheet={...sheet,inventory:sheet.inventory?.map(i=>i.id===COMMANDER_BANNER_ITEM?{...i,carryState:'held' as const}:i)};
 const commander:Combatant={...hero,id:'companion-commander',className:'Commander',level:1,feats:sheet.feats,commanderBanner:projectCommanderBanner(heldSheet),carriedItems:ordinaryCombatItems(heldSheet),heldItemHands:{[COMMANDER_BANNER_ITEM]:1},daily:{preparedTactics:['Strike Hard!'],commanderSquadmateIds:[]},x:0,y:1,actionsRemaining:3};
 const animal:Combatant={...hero,id:'companion-wolf',companionKind:'animal_companion',masterCombatantId:commander.id,companionGrantSourceId:comp.companionGrantSourceId,sourceCharacterId:undefined,actionsRemaining:0,reactionAvailable:false,commandedThisTurn:false};
 const encounter={...defensiveGeometry.encounter,id:'companion-tactic'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id,defensiveWindows:false,outcomeWindows:false}};
 const mountedBanner=setCommanderBannerCompanion(sheet,comp.id)!;
 assert.ok(mountedBanner&&projectCommanderBanner(mountedBanner)?.companionId==='comb-comp-'+comp.id);
 assert.equal(setCommanderBannerCompanion(sheet,'unknown'),undefined);
 const bearer={...animal,id:'comb-comp-'+comp.id,x:7,y:1};
 const attached={...commander,commanderBanner:projectCommanderBanner(mountedBanner),heldItemHands:{},carriedItems:ordinaryCombatItems(mountedBanner)};
 assert.equal(commanderBannerBearer([attached,bearer],attached)?.id,bearer.id);
 assert.equal(commanderBannerReady(attached,true,[attached,bearer]),false);
 assert.equal(commanderBannerBearer([attached,{...bearer,companionGrantSourceId:undefined}],attached),undefined);
 assert.equal(commanderBannerBearer([attached],attached),undefined);
 assert.ok(commanderSignalRecipients([attached,bearer],attached,g.strike).some(c=>c.id===bearer.id));
 const nearBanner={...hero,id:'near-banner',x:7,y:2};
 const bannerGeometry={...g.strike,encounter:{...encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const}};
 assert.ok(commanderBannerAffects([attached,bearer,nearBanner],attached,nearBanner,bannerGeometry));
 assert.equal(commanderBannerAffects([attached,{...bearer,defeated:true},nearBanner],attached,nearBanner,bannerGeometry),false);
 assert.equal(projectCommanderBanner(setCommanderBannerCompanion(mountedBanner,undefined)!)?.worn,true);
 const req=commanderTacticRequest('companion-strike',{commanderId:commander.id,actionId:STRIKE_HARD,bannerConfirmed:true,recipients:[{recipientId:animal.id,weaponId:sword.id}],targetId:enemy.id});
 const initial=initialCombatantSnapshot([commander,animal,enemy]);
 assert.ok(commanderSignalRecipients(initial.state,commander,g.strike).some(c=>c.id===animal.id));
 assert.ok(!commanderSignalRecipients([{...animal,companionGrantSourceId:undefined},commander],commander,g.strike).some(c=>c.id===animal.id));
 assert.equal(dispatchCombatAction(initial,req,0,g,rng).snapshot.revision,0);
 const commanded=dispatchCombatAction(initial,minionCommandRequest('command-companion',commander.id,animal.id),0,g,rng);
 assert.ok(commanded.route.route==='resolver'&&commanded.route.result.status==='completed',JSON.stringify(commanded.route));
 assert.equal(commanded.snapshot.state.find(c=>c.id===animal.id)?.actionsRemaining,2);
 assert.equal(commanded.snapshot.state.find(c=>c.id===animal.id)?.reactionAvailable,false);
 const resolved=dispatchCombatAction(initialCombatantSnapshot(JSON.parse(JSON.stringify(commanded.snapshot.state))),req,0,g,rng);
 assert.ok(resolved.route.route==='resolver'&&resolved.route.result.status==='completed',JSON.stringify(resolved.route));
 assert.equal(resolved.snapshot.state.find(c=>c.id===animal.id)?.actionsRemaining,2);
 assert.equal(resolved.snapshot.state.find(c=>c.id===animal.id)?.reactionAvailable,false);
 assert.equal(resolved.snapshot.state.find(c=>c.id===commander.id)?.actionsRemaining,0);
 const restoredActions=initialCombatantSnapshot(resolved.snapshot.state.map(c=>c.id===commander.id?{...c,actionsRemaining:3}:c));
 assert.equal(dispatchCombatAction(restoredActions,{...req,id:'duplicate-companion-strike'},0,g,rng).snapshot.revision,0);
 console.log("Commander's Companion: source-owned companion and restricted command-then-tactic reaction.");
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const heldSheet={...sheet,inventory:sheet.inventory?.map(i=>i.id===COMMANDER_BANNER_ITEM?{...i,carryState:'held' as const}:i)};
 const commander:Combatant={...hero,id:'commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(heldSheet),carriedItems:ordinaryCombatItems(heldSheet),heldItemHands:{[COMMANDER_BANNER_ITEM]:1},daily:{preparedTactics:['Strike Hard!'],commanderSquadmateIds:['ally-sheet']},x:0,y:1};
 const ally:Combatant={...hero,id:'ally',sourceCharacterId:'ally-sheet',actionsRemaining:2,attacksThisTurn:2};
 const encounter={...defensiveGeometry.encounter,id:'tactics-encounter'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id,defensiveWindows:false,outcomeWindows:false}};
 const request=commanderTacticRequest('strike-hard', {commanderId:commander.id,actionId:STRIKE_HARD,bannerConfirmed:true,recipients:[{recipientId:ally.id,weaponId:sword.id}],targetId:enemy.id});
 const initial=initialCombatantSnapshot([commander,ally,enemy]);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...commander,heldItemHands:{}},ally,enemy]),request,0,g,rng).snapshot.revision,0);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...commander,commanderBanner:undefined},ally,enemy]),request,0,g,rng).snapshot.revision,0);
 const result=dispatchCombatAction(initial,request,0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state.find(c=>c.id===commander.id)?.actionsRemaining,1);
 assert.equal(result.snapshot.state.find(c=>c.id===ally.id)?.actionsRemaining,2);
 assert.equal(result.snapshot.state.find(c=>c.id===ally.id)?.reactionAvailable,false);
 assert.equal(result.snapshot.state.find(c=>c.id===ally.id)?.attacksThisTurn,2);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...ally,reactionAvailable:false},enemy]),request,0,g,rng).snapshot.revision,0);
 const drilled=commanderTacticRequest('drilled-strike',{commanderId:commander.id,actionId:STRIKE_HARD,bannerConfirmed:true,recipients:[{recipientId:ally.id,weaponId:sword.id,drilled:true}],targetId:enemy.id});
 const extra=dispatchCombatAction(initialCombatantSnapshot([commander,ally,enemy]),drilled,0,g,rng);
 assert.ok(extra.route.route==='resolver'&&extra.route.result.status==='completed',JSON.stringify(extra.route));
 assert.equal(extra.snapshot.state.find(c=>c.id===ally.id)?.reactionAvailable,true);
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const commander={...hero,id:'reload-commander',className:'Commander',feats:sheet.feats,commanderBanner:projectCommanderBanner(sheet),daily:{preparedTactics:['Reload!'],commanderSquadmateIds:['reload-ally']},x:0,y:1};
 const crossbow:WeaponAttack={...sword,id:'crossbow',name:'Crossbow',group:'crossbow',isRanged:true,reload:1,loaded:false,handsRequired:2,traits:[]};
 const ally={...hero,id:'reload-ally',sourceCharacterId:'reload-ally',weapons:[crossbow],heldWeaponHands:{crossbow:2},shieldHeld:false,freeHands:0};
 const encounter={...defensiveGeometry.encounter,id:'reload-tactic'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:commander.id,defensiveWindows:false,outcomeWindows:false}};
 const req=commanderTacticRequest('reload-tactic-test',{commanderId:commander.id,actionId:RELOAD_TACTIC,bannerConfirmed:true,recipients:[{recipientId:ally.id,weaponId:crossbow.id}]});
 const result=dispatchCombatAction(initialCombatantSnapshot([commander,ally]),req,0,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[1].weapons[0].loaded,true);
 assert.equal(result.snapshot.state[1].reactionAvailable,false);
 assert.equal(result.snapshot.state[1].actionsRemaining,ally.actionsRemaining);
 // A foe beside the ally answers the Interact. The order stands, unless the answer is a critical hit or the ally falls.
 const watcher={...enemy,id:'watcher',x:ally.x+1,y:ally.y,hasReactiveStrike:true,reactionAvailable:true} as Combatant;
 for(const [face,loaded] of [[.5,true],[.99,false],[.01,true]] as const){
  const met=dispatchCombatAction(initialCombatantSnapshot([commander,{...ally,ac:watcher.weapons[0].attackBonus+8,currentHp:200,maxHp:200},watcher]),req,0,g,{next:()=>face});
  assert.ok(met.route.route==='resolver'&&met.route.result.status==='completed',JSON.stringify(met.route).slice(0,600));
  const [,told,foe]=met.snapshot.state;
  assert.deepEqual([told.weapons[0].loaded,told.reactionAvailable,foe.reactionAvailable,told.currentHp<200],[loaded,false,false,face>.1],String(face));
 }
}

{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
 const base:Combatant={...hero,className:'Guardian',feats:sheet.feats,firstTurnStarted:false};
 const id='ever-ready-encounter',action={id:INTERCEPT_ATTACK,traits:[]};
 const ready=grantGuardianInitiativeReactions(base,id);
 assert.equal(ready.reactionAvailable,false);
 assert.equal(guardianRestrictedReactionEligible(ready,action,id),true);
 assert.equal(guardianRestrictedReactionEligible(spendGuardianRestrictedReaction(ready,action,id),action,id),false);
 const seven=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',7));
 const double=grantGuardianInitiativeReactions({...base,level:7,feats:seven.feats},id);
 const once=spendGuardianRestrictedReaction(double,action,id);
 assert.equal(guardianRestrictedReactionEligible(once,action,id),true);
 assert.equal(guardianRestrictedReactionEligible(spendGuardianRestrictedReaction(once,action,id),action,id),false);
 const first=grantGuardianInitiativeReactions({...base,level:7,feats:seven.feats,firstTurnStarted:true},id);
 assert.equal(first.reactionAvailable,true);
 assert.equal(guardianRestrictedReactionEligible(first,action,id),true);
}

import './rules-atomic-strike.class-transactions.cases';

import {redirectDamageRecipient,rawGuardianRedirectPackets} from '../src/lib/rules/integration/damageRedirection';
{
 const feat={id:'feats:YezCCZgVOmgQPHhW',publishedFeatSourceId:'feats:YezCCZgVOmgQPHhW',name:'Energy Interceptor',category:'Class' as const,level:4,summary:'',ruleStatus:'custom' as const};
 const protector={...guardian,level:4,feats:[...(guardian.feats??[]),feat],resistances:[{type:'fire',value:3}]};
 const fireSword={...sword,damageType:'fire',damageComponents:undefined};
 const foe={...enemy,weapons:[fireSword]};
 const plan={targetId:defender.id,packets:[{type:'fire',amount:20}]};
 assert.equal(redirectDamageRecipient([defender,guardian],plan,guardian.id,true),undefined);
 assert.equal(redirectDamageRecipient([defender,protector],plan,guardian.id),undefined);
 assert.equal(redirectDamageRecipient([defender,protector],plan,guardian.id,true)?.targetId,guardian.id);
 assert.equal(rawGuardianRedirectPackets([{type:'mental',amount:20}],true),false);
 const start=initialCombatantSnapshot([foe,defender,protector]);
 const pending=dispatchCombatAction(start,strikeRequest('energy-intercept',foe.id,defender.id,fireSword.id),0,defensiveGeometry,rng);
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.ok(prompt?.choices.some(c=>c.actionId===INTERCEPT_ATTACK));
 const done=resumeCombatAction(pending.snapshot,combatPromptDecision(prompt,prompt.choices.find(c=>c.actionId===INTERCEPT_ATTACK)!.id),pending.snapshot.revision,defensiveGeometry,rng);
 assert.equal(done.snapshot.state.find(c=>c.id===defender.id)?.currentHp,100);
 assert.equal(done.snapshot.state.find(c=>c.id===protector.id)?.reactionAvailable,false);
 assert.equal(done.snapshot.receipts[0]?.changes.find(c=>c.type==='strike.damage')?.entityId,protector.id);
}

{
 const commander={...hero,id:'swap-commander',name:'Commander',x:0,y:1,level:2,className:'Commander',
  feats:[{name:'Defensive Swap',category:'Class',level:2,publishedFeatSourceId:'feats:l3YdGb3S9f4dVdUz'}] as Combatant['feats'],currentHp:100,maxHp:100};
 const ally={...hero,currentHp:100,maxHp:100};
 for(const original of [ally,commander]){
  const other=original.id===ally.id?commander:ally;
  const snap=initialCombatantSnapshot([enemy,ally,commander]);
  const pending=dispatchCombatAction(snap,strikeRequest('swap-'+original.id,enemy.id,original.id,sword.id),0,defensiveGeometry,rng);
  const prompt=pendingCombatPrompt(pending.snapshot)!;
  assert.equal(prompt?.choices[0]?.actionId,'feats:l3YdGb3S9f4dVdUz',JSON.stringify(pending.route));
  const decision=combatPromptDecision(prompt,prompt.choices[0].id);
  const done=resumeCombatAction(pending.snapshot,decision,pending.snapshot.revision,defensiveGeometry,rng);
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  const a=done.snapshot.state.find(c=>c.id===original.id)!,b=done.snapshot.state.find(c=>c.id===other.id)!;
  assert.equal(a.currentHp,100);assert.ok(b.currentHp<100);
  assert.equal(a.y,other.y);assert.equal(b.y,original.y);
  assert.equal(done.snapshot.state.find(c=>c.id===commander.id)?.reactionAvailable,false);
  assert.equal(done.snapshot.receipts[0].changes.filter(c=>c.type==='strike.target-swap').length,1);
  assert.deepEqual(resumeCombatAction(done.snapshot,decision,pending.snapshot.revision,defensiveGeometry,rng).snapshot,done.snapshot);
 }
 const blocked=initialCombatantSnapshot([enemy,ally,{...commander,conditions:[{name:'Immobilized'}]}]);
 const result=dispatchCombatAction(blocked,strikeRequest('immobile-swap',enemy.id,ally.id,sword.id),0,defensiveGeometry,rng);
 assert.ok(!pendingCombatPrompt(result.snapshot));
}

// Shared adjacent swap geometry handles actual open tiles and matching large footprints.
{
 const a={...hero,id:'large-a',size:'Large' as const,x:1,y:1};
 const b={...hero,id:'large-b',size:'Large' as const,x:3,y:1};
 const encounter={...defensiveGeometry.encounter,gridWidth:8,gridHeight:8};
 const tileMap=new Map<string,import('../src/types/pf2e').GridTile>();
 for(let x=0;x<8;x++)for(let y=0;y<8;y++)tileMap.set(x+','+y,{x,y,terrain:'open'});
 const g={...defensiveGeometry.strike,encounter,tileMap};
 const result=projectAdjacentSwap([a,b],a.id,b.id,g);
 assert.deepEqual(result?.map(c=>[c.id,c.x,c.y]),[[a.id,3,1],[b.id,1,1]]);
 tileMap.set('2,2',{x:2,y:2,terrain:'difficult'});
 assert.equal(projectAdjacentSwap([a,b],a.id,b.id,g),undefined);
}

{
 // To Battle! (marshal 8): an ally in the aura spends its reaction to Strike (two actions) or Stride (one).
 const {TO_BATTLE_STRIKE,TO_BATTLE_STRIDE,orderedStrideOptions}=await import('../src/lib/rules/integration/commanderTactics');
 const {classifyImportedFeat}=await import('../src/lib/pf2eCompendium');
 const feats=[classifyImportedFeat('Marshal Dedication','Archetype',2),classifyImportedFeat('To Battle!','Archetype',8)];
 const marshal={...hero,id:'marshal',level:8,className:'Thaumaturge',feats,x:0,y:1} as Combatant,ally={...hero,id:'ally',actionsRemaining:2,attacksThisTurn:2} as Combatant;
 const encounter={...defensiveGeometry.encounter,id:'orders'};
 const g={...defensiveGeometry,encounter,strike:{...defensiveGeometry.strike,encounter,turnOwnerId:marshal.id,defensiveWindows:false,outcomeWindows:false}};
 const strike=(recipientId='ally')=>commanderTacticRequest('order-strike',{commanderId:marshal.id,actionId:TO_BATTLE_STRIKE,bannerConfirmed:true,recipients:[{recipientId,weaponId:sword.id}],targetId:enemy.id});
 const play=(state:Combatant[],request:ReturnType<typeof strike>)=>dispatchCombatAction(initialCombatantSnapshot(state),request,0,g,rng);
 const struck=play([marshal,ally,enemy],strike());
 assert.ok(struck.route.route==='resolver'&&struck.route.result.status==='completed',JSON.stringify((struck.route as {result?:{receipt?:unknown;issues?:unknown}}).result,(k,v)=>k==='state'?undefined:v).slice(0,1200));
 const by=(id:string,s=struck.snapshot.state)=>s.find(c=>c.id===id)!;
 assert.deepEqual([by('marshal').actionsRemaining,by('marshal').flourishUsed,by('ally').reactionAvailable,by('ally').actionsRemaining,by('ally').attacksThisTurn],[1,true,false,2,2]);
 assert.ok(by('enemy').currentHp<enemy.currentHp,'the ally hits');
 const refused=(state:Combatant[],request=strike())=>assert.equal(play(state,request).snapshot.revision,0);
 refused([{...marshal,feats:[feats[0]]},ally,enemy]);
 refused([{...marshal,level:7},ally,enemy]);
 refused([{...marshal,flourishUsed:true},ally,enemy]);
 refused([{...marshal,actionsRemaining:1},ally,enemy]);
 refused([marshal,{...ally,reactionAvailable:false},enemy]);
 refused([marshal,{...ally,conditions:[{name:'Deafened'}]},enemy]);
 refused([{...marshal,x:0,y:6},ally,enemy]);
 refused([marshal,ally,enemy],strike('marshal'));
 const options=orderedStrideOptions([marshal,ally],'ally',g.strike),to=options[0];
 assert.ok(to,'the ally has somewhere to go');
 const stride=(x:number,y:number)=>commanderTacticRequest('order-stride',{commanderId:marshal.id,actionId:TO_BATTLE_STRIDE,bannerConfirmed:true,recipients:[{recipientId:'ally',x,y}]});
 const moved=play([marshal,ally],stride(to.x,to.y));
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route).slice(0,600));
 const after=moved.snapshot.state;
 assert.deepEqual([by('ally',after).x,by('ally',after).y,by('ally',after).reactionAvailable,by('ally',after).actionsRemaining],[to.x,to.y,false,2]);
 assert.deepEqual([by('marshal',after).actionsRemaining,by('marshal',after).flourishUsed],[2,true]);
 refused([marshal,ally],stride(99,99));
 // Beside a foe who can answer the first step, the ally still goes; brought down, it has spent its reaction and stays.
 const watcher={...enemy,x:ally.x+1,y:ally.y,hasReactiveStrike:true,reactionAvailable:true} as Combatant;
 const away=orderedStrideOptions([marshal,ally,watcher],'ally',g.strike).find(p=>Math.abs(p.x-watcher.x)>1);assert.ok(away,'a foe beside it does not hold it there');
 {
  // A second foe farther on answers as well, where the ally passes it.
  const second={...watcher,id:'second',x:ally.x-1,y:ally.y+1} as Combatant,roster=[marshal,{...ally,currentHp:300,maxHp:300,ac:12},watcher,second];
  const far=orderedStrideOptions(roster,'ally',g.strike).filter(p=>p.path.length>3);assert.ok(far.length,'the way past both is open');
  const met=play(roster,stride(far[0].x,far[0].y));assert.ok(met.route.route==='resolver'&&met.route.result.status==='completed',JSON.stringify(met.route).slice(0,600));
  assert.deepEqual([by('ally',met.snapshot.state).x,by('ally',met.snapshot.state).y,by('second',met.snapshot.state).reactionAvailable,by('enemy',met.snapshot.state).reactionAvailable],[far[0].x,far[0].y,false,false]);
 }
 for(const [hp,goes] of [[200,true],[1,false]] as const){
  const met=play([marshal,{...ally,currentHp:hp,maxHp:200},watcher],stride(away.x,away.y));
  assert.ok(met.route.route==='resolver'&&met.route.result.status==='completed',JSON.stringify(met.route).slice(0,600));
  const was=by('ally',met.snapshot.state);
  assert.deepEqual([was.x===away.x&&was.y===away.y,was.currentHp<hp,was.reactionAvailable,by('enemy',met.snapshot.state).reactionAvailable,by('marshal',met.snapshot.state).flourishUsed],[goes,true,false,false,true]);
 }
 console.log('To Battle!: an ally in the aura spends its reaction to Strike or Stride.');
}
