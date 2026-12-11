import {staggeringFireRequest,staggeringFireAvailable,staggeringFireCondition,staggeringFireSpeedModifiers} from '../src/lib/rules/integration/staggeringFire';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {elbowBreakerRequest,elbowBreakerAvailable,applyElbowBreakerSettlement,elbowBreakerSettlement} from '../src/lib/rules/integration/wrestlerElbowBreaker';
import {enemyRegripWeapon,applyEnemyRegrip,elbowGripCondition} from '../src/lib/rules/integration/enemyEquipmentRecovery';
import {suplexRequest,suplexAvailable,applySuplexSettlement,suplexSettlement} from '../src/lib/rules/integration/wrestlerSuplex';
import {classifyImportedFeat as wrestlerFeat} from '../src/lib/pf2eCompendium';
import type {Combatant as WrestlerActor} from '../src/types/pf2e';
import { pairedActivityRequest } from '../src/lib/rules/integration/basicCombatActions';
import assert from 'node:assert/strict';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import {directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellEntry} from '../src/types/pf2e';
import {getEffectiveAC,resolveEffectSave,tickConditionDurations} from '../src/lib/combatEngine';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {reviewedBosunPike,bosunPikeShift,bosunRootId,FORCED_STEP_EFFECT,applyPikeForcedStep} from '../src/lib/rules/integration/bosunPike';
import {reviewedBosunFist} from '../src/lib/rules/integration/bosunPike';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {bosunCommandRequest,chooseBosunCommand} from '../src/lib/rules/integration/bosunCommand';
import {combatStatusCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {computeReachableCells} from '../src/lib/combatEngine';
import {dockhandSwigRequest,dockhandSwigIssue} from '../src/lib/rules/integration/dockhandSwig';
import {dockhandSwigModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {exactingStrikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import { sword, hero, enemy, encounter, tileMap, geometry, defensiveGeometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const root=wrestlerFeat('Archer Dedication','Archetype',2),feat=wrestlerFeat('Staggering Fire','Archetype',6);
 const bow={...sword,id:'stagger-bow',name:'Shortbow',group:'bow' as const,isRanged:true,reload:0,rangeIncrementFt:60,damageType:'piercing',traits:[]};
 const a={...hero,level:6,feats:[root,feat],weapons:[bow]};
 assert.ok(staggeringFireAvailable(a,bow));
 assert.ok(!staggeringFireAvailable(a,sword));
 assert.ok(!staggeringFireAvailable({...a,level:5},bow));
 assert.ok(!staggeringFireAvailable({...a,feats:[feat]},bow));
 const t={...enemy,conditions:[staggeringFireCondition(a.id,enemy.id,false),staggeringFireCondition('other',enemy.id,true)]};
 assert.equal(staggeringFireSpeedModifiers(t).length,2);
 assert.equal(movementAllowanceFt(t,[a,t],'stride'),enemy.speedFt-10);
 assert.equal(movementAllowanceFt(t,[a,t],'step'),5);
 const expired=tickConditionDurations([a,t],[t.id],'end').combatants.find(c=>c.id===t.id)!;
 assert.equal(staggeringFireSpeedModifiers(expired).length,0);
 const foe={...enemy,currentHp:100,maxHp:100};
 const req=staggeringFireRequest('stagger-crit',a.id,foe.id,bow.id);
 const snap=initialCombatantSnapshot([a,foe]);
 const preview=previewBasicAction(snap,req,geometry);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const result=dispatchCombatAction(snap,req,0,geometry,{next:()=>.999999}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,1);
 assert.equal(result.state[1].conditions.find(c=>c.name==='Staggering Fire')?.value,10);
}

{
 const root=wrestlerFeat('Wrestler Dedication','Archetype',2),feat=wrestlerFeat('Suplex','Archetype',4);
 const fist={...sword,id:'suplex-fist',name:'Fist',damageDie:4,damageType:'bludgeoning',group:'brawling' as const,traits:['agile','unarmed']};
 const a={...hero,level:4,feats:[root,feat],weapons:[fist]} as WrestlerActor;
 const owned={name:'Grabbed' as const,sourceId:a.id,holdingReachFt:5,expiresOnId:a.id,expiresAt:'end' as const,durationRounds:2,combatGrabHold:true};
 const other={...owned,sourceId:'other',expiresOnId:'other'};
 const t={...enemy,conditions:[owned,other],currentHp:100,maxHp:100};
 assert.ok(suplexAvailable(a,t,fist));
 assert.ok(!suplexAvailable(a,{...t,conditions:[other]},fist));
 assert.ok(!suplexAvailable({...a,feats:[feat]},t,fist));
 assert.ok(!suplexAvailable(a,t,sword));
 for(const degree of ['success','criticalSuccess','failure','criticalFailure','flatFailure']){
  const result=applySuplexSettlement([a,t],suplexSettlement('test-'+degree,a.id,t.id,fist.id,degree));
  assert.ok(!result[1].conditions.some(c=>c.name==='Grabbed'&&c.sourceId===a.id));
  assert.ok(result[1].conditions.some(c=>c.name==='Grabbed'&&c.sourceId==='other'));
  assert.equal(result[1].conditions.some(c=>c.name==='Prone'),degree==='success'||degree==='criticalSuccess');
 }
 const heldTarget={...t,conditions:[owned]};
 const snapshot=initialCombatantSnapshot([a,heldTarget]);
 const req=suplexRequest('suplex-critical',a.id,t.id,fist.id);
 const pre=previewBasicAction(snapshot,req,geometry);
 assert.ok(pre.route==='resolver'&&pre.result.allowed,JSON.stringify(pre));
 const dice=()=>{let i=0;return {next:()=>i++===0?.999999:.5};};
 const normal=dispatchCombatAction(snapshot,strikeRequest('suplex-control',a.id,t.id,fist.id),0,geometry,dice()).snapshot;
 const result=dispatchCombatAction(snapshot,req,0,geometry,dice()).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,1);
 assert.ok(result.state[1].conditions.some(c=>c.name==='Prone'));
 assert.ok(!result.state[1].conditions.some(c=>c.name==='Grabbed'));
 const amount=(s:typeof result)=>Number(s.receipts[0].events.find(e=>e.type==='damage.before')?.data.amount);
 assert.equal(amount(result)-amount(normal),8); // two d6 showing 4 each; not doubled
 const weak={...a,weapons:[{...fist,attackBonus:-30}]};
 const miss=dispatchCombatAction(initialCombatantSnapshot([weak,heldTarget]),suplexRequest('suplex-miss',a.id,t.id,fist.id),0,geometry,{next:()=>0}).snapshot;
 assert.equal(miss.receipts[0]?.status,'completed');
 assert.equal(miss.state[0].actionsRemaining,2);
 assert.equal(miss.state[0].attacksThisTurn,1);
 assert.ok(!miss.state[1].conditions.some(c=>c.name==='Grabbed'||c.name==='Prone'));
 assert.equal(miss.state[1].currentHp,heldTarget.currentHp);
}
{
 const root=wrestlerFeat('Wrestler Dedication','Archetype',2),feat=wrestlerFeat('Elbow Breaker','Archetype',4);
 const fist={...sword,id:'elbow-fist',name:'Fist',damageDie:4,damageType:'bludgeoning',group:'brawling' as const,traits:['agile','unarmed']};
 const a={...hero,level:4,feats:[root,feat],weapons:[fist]} as WrestlerActor;
 const hold={name:'Grabbed' as const,sourceId:a.id,holdingReachFt:5,durationRounds:2,expiresOnId:a.id,expiresAt:'end' as const,combatGrabHold:true};
 const t={...enemy,conditions:[hold],currentHp:100,maxHp:100};
 assert.ok(elbowBreakerAvailable(a,t,fist));
 assert.ok(!elbowBreakerAvailable(a,{...t,weapons:[sword,{...sword,id:'second'}]},fist));
 assert.ok(!elbowBreakerAvailable(a,{...t,heldWeaponHands:{[sword.id]:1}},fist));
 assert.ok(!elbowBreakerAvailable({...a,feats:[feat]},t,fist));
 for(const critical of [false,true]){
  const result=applyElbowBreakerSettlement([a,t],elbowBreakerSettlement('elbow-'+critical,a,t,fist.id,critical));
  const changed=result[1];
  assert.ok(changed.conditions.some(c=>c.name==='Grabbed'&&c.sourceId===a.id));
  assert.equal(changed.conditions.find(c=>c.name==='Disarmed')?.value,critical?2:1);
  assert.equal(changed.conditions.some(elbowGripCondition),!critical);
  const free={...changed,conditions:changed.conditions.filter(c=>c.name!=='Grabbed')};
  assert.equal(enemyRegripWeapon(free)?.id,sword.id);
  assert.ok(!applyEnemyRegrip(free,sword.id).conditions.some(c=>c.name==='Disarmed'));
 }
 const snap=initialCombatantSnapshot([a,t]),req=elbowBreakerRequest('elbow-crit',a.id,t.id,fist.id);
 const result=dispatchCombatAction(snap,req,0,geometry,{next:()=>.999999}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,1);
 assert.equal(result.state[1].conditions.find(c=>c.name==='Disarmed')?.value,2);
 assert.ok(result.state[1].conditions.some(c=>c.name==='Grabbed'));
}


import { directSpell, directCaster, spellHero, spellGeometry, spellSelection } from './rules-atomic-strike.spell-transactions.cases';


const bosunEncounter={...encounter,id:'pike-fixture',terrainTiles:[],pcSpawns:[],enemies:[instantiateCreature({compendiumId:bosunRootId,id:'bosun-fixture',spawnX:2,spawnY:2})]};
const bosun={...initializeCombatants([],bosunEncounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
const pike=reviewedBosunPike(bosun)!;
assert.ok(pike,'exact published melee pike recognized');
const pikeVictim={...hero,x:3,y:2,ac:1,maxHp:200,currentHp:200,reactionAvailable:false};
const pikeGeometry={encounter:bosunEncounter,tileMap,strike:{...geometry.strike,encounter:bosunEncounter,turnOwnerId:bosun.id}};
const pikeReq=pairedActivityRequest('pike-reposition','pike-and-strike',bosun.id,pikeVictim.id,[pike.id]);
assert.ok(bosunPikeShift(bosun,pikeVictim,[bosun,pikeVictim],bosunEncounter,tileMap));
assert.equal(reviewedBosunPike({...bosun,monsterSaveRoot:undefined}),undefined);
assert.equal(bosunPikeShift(bosun,{...pikeVictim,conditions:[{name:'Grabbed'}]},[bosun,pikeVictim],bosunEncounter,tileMap),undefined);
const pikeResult=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),pikeReq,0,pikeGeometry,new SeededRandom(42));
assert.equal(pikeResult.snapshot.state[0].actionsRemaining,1);
assert.equal(pikeResult.snapshot.state[0].attacksThisTurn,1);
assert.ok(pikeResult.snapshot.state[1].currentHp<200);
assert.notDeepEqual([pikeResult.snapshot.state[1].x,pikeResult.snapshot.state[1].y],[3,2]);
const pikePlacement=pikeResult.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===FORCED_STEP_EFFECT)!;
assert.ok(pikePlacement);
const coveredVictim={...pikeVictim,diagonalStepsThisTurn:2,conditions:[{name:'Taking Cover' as const}]};
const displacedVictim=applyPikeForcedStep([bosun,coveredVictim],pikePlacement)[1];
assert.equal(displacedVictim.diagonalStepsThisTurn,2);
assert.ok(!displacedVictim.conditions.some(c=>c.name==='Taking Cover'));
assert.throws(()=>applyPikeForcedStep([bosun,{...coveredVictim,x:4}],pikePlacement));
assert.throws(()=>applyPikeForcedStep([bosun,coveredVictim],{...pikePlacement,source:{...pikePlacement.source,id:'foreign'}}));
const pikeMiss={...pikeVictim,ac:100};
const missed=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeMiss]),{...pikeReq,id:'pike-miss'},0,pikeGeometry,new SeededRandom(42));
assert.equal(missed.snapshot.state[0].actionsRemaining,1);
assert.equal(missed.snapshot.state[0].attacksThisTurn,1);
assert.equal(missed.snapshot.state[1].currentHp,200);
assert.deepEqual([missed.snapshot.state[1].x,missed.snapshot.state[1].y],[3,2]);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...bosun,monsterSaveRoot:undefined},pikeVictim]),pikeReq,0,pikeGeometry,new SeededRandom(42)).snapshot.revision,0);
console.log('Published Bosun two-action conditional pike reposition regression passed.');

const bosunFist=reviewedBosunFist(bosun)!;
assert.ok(bosunFist);
const bothReq=pairedActivityRequest('pike-fist','pike-and-strike',bosun.id,pikeVictim.id,[pike.id,bosunFist.id]);
const both=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),bothReq,0,pikeGeometry,new SeededRandom(42));
assert.equal(both.snapshot.state[0].actionsRemaining,1);
assert.equal(both.snapshot.state[0].attacksThisTurn,2);
assert.deepEqual([both.snapshot.state[1].x,both.snapshot.state[1].y],[3,2]);
const bothMiss=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeMiss]),{...bothReq,id:'pike-fist-miss'},0,pikeGeometry,new SeededRandom(42));
assert.equal(bothMiss.snapshot.state[0].attacksThisTurn,1);
assert.equal(bothMiss.snapshot.state[1].currentHp,200);
const ko={...pikeVictim,currentHp:3,maxHp:20};
const koResult=applyCombatDamage([bosun,ko],{targetId:ko.id,rawDamage:10,damageType:'bludgeoning',isCrit:true,extra:{attackerId:bosun.id,nonlethal:true}},bosun.id,()=>1);
const knocked=koResult.state.find(c=>c.id===ko.id)!;
assert.equal(knocked.currentHp,0);
assert.equal(knocked.conditions.some(c=>c.name==='Dying'),false);
assert.ok(knocked.conditions.some(c=>c.name==='Unconscious'));
assert.equal(knocked.defeated,false);
// Player Core p. 410: any primary-PC knockout at 0 HP relocates initiative,
// including a nonlethal knockout that never applies Dying.
assert.equal(koResult.initiativeShift?.actorId,ko.id);
assert.equal(koResult.initiativeShift?.ownerIndex,1);
assert.equal(koResult.state[0].id,ko.id);
assert.equal(koResult.state[1].id,bosun.id);
assert.equal(knocked.reactionAvailable,false);
console.log('Bosun conditional second Strike, deferred MAP and nonlethal knockout passed.');

const commandEncounter={...bosunEncounter,enemies:[...bosunEncounter.enemies,instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'dockhand-fixture',spawnX:2,spawnY:3})]};
const commandState=initializeCombatants([],commandEncounter,[]);
const commander=commandState.find(c=>c.sourceEnemyId==='bosun-fixture')!;
const recipient=commandState.find(c=>c.sourceEnemyId==='dockhand-fixture')!;
const cmdGeometry={encounter:commandEncounter,tileMap,strike:{...pikeGeometry.strike,encounter:commandEncounter,turnOwnerId:commander.id}};
const cmdReq=bosunCommandRequest('command-one',commander.id,recipient.id,'attack');
const cmdSnapshot=initialCombatantSnapshot([commander,recipient]);
const cmd=dispatchCombatAction(cmdSnapshot,cmdReq,0,cmdGeometry,new SeededRandom(42));
const cmdActor=cmd.snapshot.state.find(c=>c.id===commander.id)!;
const cmdRecipient=cmd.snapshot.state.find(c=>c.id===recipient.id)!;
assert.equal(cmdActor.actionsRemaining,commander.actionsRemaining-1,JSON.stringify(cmd.route));
assert.equal(cmdActor.attacksThisTurn,commander.attacksThisTurn);
assert.equal(combatStatusCandidates(cmdRecipient,'attack').find(m=>m.source==='bosun-command')?.value,2);
assert.equal(dispatchCombatAction(cmd.snapshot,{...cmdReq,id:'command-repeat'},cmd.snapshot.revision,cmdGeometry,new SeededRandom(42)).snapshot.revision,cmd.snapshot.revision);
assert.equal(dispatchCombatAction(cmdSnapshot,{...cmdReq,id:'command-self',targetIds:[commander.id]},0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...recipient,languages:undefined}]),cmdReq,0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...recipient,conditions:[{name:'Deafened'}]}]),cmdReq,0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(chooseBosunCommand(commander,[commander],{encounterId:commandEncounter.id,round:1},tileMap),undefined);
const expiredCommand=tickConditionDurations(cmd.snapshot.state,[recipient.id],'end').combatants;
assert.equal(expiredCommand.find(c=>c.id===recipient.id)!.conditions.some(c=>c.name==='Bosun Command Attack'),false);
const nextCmd=dispatchCombatAction(initialCombatantSnapshot(JSON.parse(JSON.stringify(expiredCommand))),bosunCommandRequest('command-next',commander.id,recipient.id,'speed'),0,{...cmdGeometry,strike:{...cmdGeometry.strike,round:2}},new SeededRandom(42));
const fastRecipient=nextCmd.snapshot.state.find(c=>c.id===recipient.id)!;
assert.ok(fastRecipient.conditions.some(c=>c.name==='Bosun Command Speed'));
const roomy={...commandEncounter,gridWidth:20,gridHeight:20};
const reachable=computeReachableCells({...fastRecipient,x:1,y:1},roomy,tileMap,[],'stride');
assert.ok(reachable.has(`${1+(recipient.speedFt+10)/5},1`));
console.log('Bosun Command exact allied target, language, immunity, per-round resource and recipient duration passed.');

const swigGeometry={...cmdGeometry,strike:{...cmdGeometry.strike,turnOwnerId:recipient.id}};
const swigReq=dockhandSwigRequest('swig-test',recipient.id);
const swigInit=initialCombatantSnapshot([recipient,commander]);
const swig=dispatchCombatAction(swigInit,swigReq,0,swigGeometry,new SeededRandom(42));
const drinking=swig.snapshot.state.find(c=>c.id===recipient.id)!;
assert.equal(drinking.actionsRemaining,recipient.actionsRemaining-2,JSON.stringify(swig.route));
assert.equal(drinking.attacksThisTurn,recipient.attacksThisTurn);
assert.deepEqual(dockhandSwigModifiers(drinking,'melee-damage'),[{source:'dockhand-swig:melee-damage',type:'item',value:2}]);
assert.equal(resolveEffectSave(drinking,'will',['fear']).total-resolveEffectSave(recipient,'will',['fear']).total,2);
assert.equal(resolveEffectSave(drinking,'will',['mental']).total,resolveEffectSave(recipient,'will',['mental']).total);
assert.equal(getEffectiveAC(drinking,null,[drinking],tileMap).ac,getEffectiveAC(recipient,null,[recipient],tileMap).ac-2);
const rearmed={...drinking,actionsRemaining:3};
assert.ok(dockhandSwigIssue(rearmed,[rearmed],{encounterId:commandEncounter.id,round:2},tileMap),'carried bottle already consumed');
assert.ok(dockhandSwigIssue({...recipient,conditions:[{name:'Sickened',value:1}]},[recipient],{encounterId:commandEncounter.id,round:1},tileMap));
let swigExpired=[drinking];
for(let i=0;i<10;i++)swigExpired=tickConditionDurations(swigExpired,[drinking.id],'start').combatants;
assert.equal(swigExpired[0].conditions.some(c=>c.name==='Dockhand Swig'),false);
assert.equal(getEffectiveAC(swigExpired[0],null,swigExpired,tileMap).ac,getEffectiveAC(recipient,null,[recipient],tileMap).ac);
assert.ok(dockhandSwigIssue({...JSON.parse(JSON.stringify(swigExpired[0])),actionsRemaining:3},swigExpired,{encounterId:commandEncounter.id,round:11},tileMap),'expiry does not restore consumed bottle');
console.log('Dockhand Swig inventory, typed benefits, off-guard, duration and restore passed.');

const orcDefender={...hero,id:'comb-pc-ferocious',sourceCharacterId:'ferocious',playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',currentHp:1,feats:[{id:'orc-ferocity',name:'Orc Ferocity',category:'Ancestry' as const,level:1,slot:'Ancestry Feat 1',summary:'Orc Ferocity fixture',ruleStatus:'automated' as const}]};
const orcInit=initialCombatantSnapshot([enemy,orcDefender]);
const orcRequest=strikeRequest('orc-ferocity-window','enemy',orcDefender.id,'sword');
const orcPending=dispatchCombatAction(orcInit,orcRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(orcPending.snapshot.pending,JSON.stringify(orcPending.route));
const orcChoice=orcPending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:orc-ferocity')!;
assert.ok(orcChoice);
const orcDecision={id:'orc-ferocity-accept',transactionId:orcRequest.id,windowId:orcPending.snapshot.pending!.windowId,choiceId:orcChoice.id};
const orcResolved=resumeCombatAction(JSON.parse(JSON.stringify(orcPending.snapshot)),orcDecision,orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.ok(orcResolved.route.route==='resolver'&&orcResolved.route.result.status==='completed',JSON.stringify(orcResolved.route));
const orcAfter=orcResolved.snapshot.state.find(c=>c.id===orcDefender.id)!;
assert.equal(orcAfter.currentHp,1);assert.equal(orcAfter.reactionAvailable,false);
assert.deepEqual(orcAfter.daily?.ancestryUses,['Orc Ferocity']);
assert.equal(orcAfter.orcFerocityChoice,undefined);
assert.equal(orcAfter.conditions.find(c=>c.name==='Wounded')?.value,1);
assert.deepEqual(resumeCombatAction(orcResolved.snapshot,orcDecision,orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(1)).snapshot,orcResolved.snapshot);
const orcDeclined=resumeCombatAction(orcPending.snapshot,{...orcDecision,id:'orc-decline',choiceId:null},orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.equal(orcDeclined.snapshot.state.find(c=>c.id===orcDefender.id)?.currentHp,0);
console.log('Orc Ferocity transaction accept, decline, restore and idempotency passed.');
// Exacting Strike: real Press transaction, final degree controls MAP. A
// prior attack is required and Haste's extra basic Strike cannot pay the cost.
export const exactFeat={id:'exact',name:'Exacting Strike',category:'Class' as const,level:1,actions:1 as const,summary:'fixture',ruleStatus:'automated' as const};
const exactHero={...hero,className:'Fighter',attacksThisTurn:1,feats:[exactFeat],weapons:[{...sword,attackBonus:10}]};
export const exactEnemy={...enemy,ac:15,currentHp:100,maxHp:100};
for(const [natural,expectedDegree,expectedMap] of [[5,'failure',1],[1,'criticalFailure',2],[10,'success',2],[20,'criticalSuccess',2]] as const){
 const fixture=initialCombatantSnapshot([exactHero,exactEnemy]);
 const req=exactingStrikeRequest('exact-'+natural,'hero','enemy','sword');
 let rolls=0;
 const result=dispatchCombatAction(fixture,req,0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].attacksThisTurn,expectedMap);
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='strike.check'&&c.data.degree===expectedDegree));
}
for(const patch of [{attacksThisTurn:0},{feats:[]},{actionsRemaining:0,quickenedAction:true}]){
 const fixture=initialCombatantSnapshot([{...exactHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,exactingStrikeRequest('exact-illegal','hero','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
console.log('Exacting Strike: transactional Press, all four degrees and MAP regressions passed.');

// Actual native direct-save action: exact published Bone Armor must trigger
// within the same spell receipt, not a later side-effect transaction.
const armorPublished=instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'spell-armor',spawnX:1,spawnY:0});
const armorCastEncounter={...encounter,id:'armor-spell-fight',enemies:[armorPublished],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const armorCastTarget={...initializeCombatants([],armorCastEncounter,[]).find(c=>c.side==='enemy')!,currentHp:20,maxHp:20,reactionAvailable:true,saves:{fortitude:0,reflex:0,will:0}};
const armorCastSpell:SpellEntry={...directSpell,id:'test:armor-bludgeoning',damageType:'bludgeoning',damageFormula:'1d4',saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
const armorCastHero={...spellHero,currentHp:30,maxHp:30,saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,spells:[armorCastSpell]}]};
const armorCastGeometry={...spellGeometry,encounter:armorCastEncounter};
const armorCastInitial=initialCombatantSnapshot([armorCastHero,armorCastTarget]);
const armorCastSelection={...spellSelection,optionKey:buildCastOptions(armorCastHero)[0].key};
const armorCastRequest=directSaveSpellRequest('armor-direct-cast',armorCastSelection,armorCastTarget.id);
assert.ok(previewDirectSaveSpell(armorCastInitial,armorCastRequest,armorCastGeometry).allowed);
const armorCast=executeDirectSaveSpell(armorCastInitial,armorCastRequest,0,armorCastGeometry,{next:()=>0});
assert.equal(armorCast.status,'completed',JSON.stringify(armorCast));
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastTarget.id)?.currentHp,18);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastTarget.id)?.reactionAvailable,false);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.currentHp,26);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.actionsRemaining,1);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.spellcasters?.[0].slotsUsed[1],1);
assert.equal(armorCast.snapshot.receipts[0].events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,1);
assert.equal(executeDirectSaveSpell(JSON.parse(JSON.stringify(armorCast.snapshot)),armorCastRequest,0,armorCastGeometry,{next:()=>{throw Error('Bone Armor duplicate replay rolled');}}).status,'replayed');
console.log('Native direct save spell triggers Bone Armor in the same paid receipt and replays without rerolling.');

import {STAKE_CLIMAX_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounters';
import {authoredEnemyHealingId,authoredEnemyHealingIssues,chooseAuthoredEnemyHealing} from '../src/lib/rules/integration/authoredEnemyHealing';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
{
 const enc={...STAKE_CLIMAX_ENCOUNTER,ambientLight:'bright' as const,terrainTiles:[]};
 const enemies=initializeCombatants([],enc,[]).filter(c=>c.side==='enemy');
 const source=enemies.find(c=>c.sourceEnemyId==='s4-cabal-surveyor')!;
 const index=source.abilities!.findIndex(a=>a.healingTarget!==undefined),ability=source.abilities![index];
 assert.ok(ability);assert.deepEqual(authoredEnemyHealingIssues(source,ability,enc),[]);
 const origin={...source,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3};
 const construct=enemies.find(c=>c.sourceEnemyId==='s4-alpha-siege-hound')!;
 const recipient={...construct,x:4,y:1,zFt:0,currentHp:1,conditions:[]};
 const g={encounter:enc,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id};
 const initial=initialCombatantSnapshot([origin,recipient]);
 const req=chooseAuthoredEnemyHealing(initial,origin.id,'mend-one',g)!;
 assert.ok(req);assert.equal(req.actionId,authoredEnemyHealingId(origin.sourceEnemyId!,index));
 const first=routeNativeDamageRequest(initial,req,g,{next:()=>.5});
 assert.ok(first?.route.kind==='native'&&first.route.result.status==='completed');
 assert.equal(first.route.result.snapshot.state[1].currentHp,26);
 assert.equal(first.route.result.snapshot.state[0].actionsRemaining,1);
 const reset=(s:typeof initial)=>({...s,state:s.state.map(a=>a.id===origin.id?{...a,actionsRemaining:3}:a)});
 const second=routeNativeDamageRequest(reset(first.route.result.snapshot),{...req,id:'mend-two'},g,{next:()=>.5});
 assert.ok(second?.route.kind==='native'&&second.route.result.status==='completed');
 assert.equal(routeNativeDamageRequest(reset(second.route.result.snapshot),{...req,id:'mend-three'},g,{next:()=>{throw Error('Exhausted healing must not roll');}})?.route.kind,'unsupported');
 const wrong=initialCombatantSnapshot([origin,{...recipient,traits:['human']}]);
 assert.equal(routeNativeDamageRequest(wrong,req,g,{next:()=>{throw Error('Invalid recipient must not roll');}})?.route.kind,'unsupported');
 console.log('Authored allied construct healing: shared effect, two-use ledger, action debit and invalid recipient rejection.');
}

import {heftCrateRequest} from '../src/lib/rules/integration/dockhandHeftCrate';
import {projectBattlefieldTiles,CRATE_TERRAIN_CHANGE} from '../src/lib/rules/integration/battlefieldObjects';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
{
 const dock={...recipient,x:2,y:3,currentHp:100,maxHp:100,actionsRemaining:3};
 const reactor={...hero,x:3,y:3,hasReactiveStrike:true,actionsRemaining:0,attacksThisTurn:2,currentHp:100,maxHp:100,saves:{fortitude:5,reflex:5,will:5}};
 const enc={...commandEncounter,terrainTiles:[{x:2,y:2,terrain:'cover' as const,objectKind:'crate' as const}],enemies:[commandEncounter.enemies[1]]};
 const tiles=buildTileMap(enc.terrainTiles);
 const g={encounter:enc,tileMap:tiles,strike:{...swigGeometry.strike,encounter:enc,tileMap:tiles,defensiveWindows:true,outcomeWindows:true}};
 const req=heftCrateRequest('heft-reactive',dock.id,{crateX:2,crateY:2,x:4,y:3});
 const rng={next:()=>0.999999};
 const opened=dispatchCombatAction(initialCombatantSnapshot([dock,reactor]),req,0,g,rng);
 const p=opened.snapshot.pending;
 assert.ok(p,JSON.stringify(opened.route));
 assert.equal(p.phase,'start');
 assert.equal(p.workingState.find(c=>c.id===dock.id)?.actionsRemaining,1);
 assert.ok(!p.changes.some(c=>c.type===CRATE_TERRAIN_CHANGE));
 const choice=p.choices.find(c=>c.actionId==='reaction:reactive-strike'&&c.reactorId===reactor.id);
 assert.ok(choice);
 for(const accept of [true,false]){
  const restored=JSON.parse(JSON.stringify(opened.snapshot));
  const result=resumeCombatAction(restored,{id:'heft-response:'+accept,transactionId:req.id,windowId:p.windowId,choiceId:accept?choice.id:null},restored.revision,g,rng);
  const receipt=result.snapshot.receipts.at(-1);
  assert.equal(receipt?.status,accept?'disrupted':'completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.state.find(c=>c.id===dock.id)?.actionsRemaining,1);
  assert.equal(result.snapshot.state.find(c=>c.id===reactor.id)?.reactionAvailable,!accept);
  assert.equal(result.snapshot.state.find(c=>c.id===reactor.id)?.attacksThisTurn,2);
  const projected=projectBattlefieldTiles(enc,result.snapshot.receipts,result.snapshot.state,tiles);
  assert.equal(projected.get('2,2')?.objectKind,accept?'crate':undefined);
  assert.equal(receipt?.changes.some(c=>c.type===CRATE_TERRAIN_CHANGE),!accept);
 }
}
console.log('Heft Crate shared root Manipulate reaction, paid disruption and terrain journal passed.');
