import {bloodNourishmentRequest,bloodNourishmentEligible,chooseBloodNourishment} from '../src/lib/rules/integration/bloodNourishment';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {HELD_TARGET_DAMAGE} from '../src/lib/rules/integration/heldDamageDefinitions';
import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction} from '../src/lib/combatEngine';
import {initializeCombatants} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,strikeRequest,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {packSeekRequest,packSeekCandidates,packTargetKnown} from '../src/lib/rules/integration/packAnimalSeek';
import {tickConditionDurations as clockworkTick} from '../src/lib/rules/combat/conditionState';
import {giantMorayRootId} from '../src/lib/rules/integration/packAnimals';
import {monsterGrabRequest,monsterGrabIssue} from '../src/lib/rules/integration/monsterGrab';
import {mistConstrictRequest,chooseMistConstrict,applyHeldTargetDamage} from '../src/lib/rules/integration/monsterConstrict';
import {kroothRoot,painFrenzyActive} from '../src/lib/rules/integration/krooth';
import {reactionWeaponAllowed} from '../src/lib/rules/integration/reactionStrikeWeapon';
import {reactiveStrikeCandidates as kroothReactions} from '../src/lib/rules/integration/legacyReactiveStrike';
import {canOfferReaction as kroothCanReact} from '../src/lib/playerRules';
import {getEffectiveAttackBonus as kroothAttackBonus} from '../src/lib/rules/combat/statistics';
import {wolfWorryRequest,chooseWolfWorry} from '../src/lib/rules/integration/monsterConstrict';
import {reviewedMorayPharyngealJaws,pharyngealJawsBonus,holdModifiersCheckpointIssue,heldStatisticModifier,heldStatisticCandidates} from '../src/lib/rules/integration/monsterGrab';
import {morayJawsRequest,chooseMorayJaws} from '../src/lib/rules/integration/morayJaws';
import { guardTarget, watcherEncounter, watcher } from './monster-rules.guard-watcher-and-stalker.cases';
import { packEncounter, packTiles } from './monster-rules.pack-animals-and-orc.cases';
import { direEncounter, dire, direPrey, direG } from './monster-rules.scavenger-and-dire-wolf.cases';


const mistFight={...packEncounter,enemies:[instantiateCreature({compendiumId:'pathfinder-monster-core-2:vYpuSMLX0yQSDyFn',id:'mist-constrict',spawnX:1,spawnY:1})]};
const mistActor={...initializeCombatants([],mistFight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1};
const mistPrey:Combatant={...guardTarget,id:'mist-victim',x:3,y:1,zFt:0,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false,conditions:[{name:'Grabbed',sourceId:mistActor.id,durationRounds:2,expiresOnId:mistActor.id,expiresAt:'end'}]};
const mistG={encounter:mistFight,tileMap:packTiles,strike:{...direG.strike,encounter:mistFight,tileMap:packTiles,turnOwnerId:mistActor.id}};
assert.equal(chooseMistConstrict(mistActor,[mistActor,mistPrey],mistG.strike),mistPrey.id);
// Existing holds need no new Grapple attack. A restrained holder may use the
// non-attack Constrict, but cannot perform the attack-trait Worry.
const restrainedMist:Combatant={...mistActor,conditions:[{name:'Restrained',sourceId:'other-holder'}]};
assert.equal(chooseMistConstrict(restrainedMist,[restrainedMist,mistPrey],mistG.strike),mistPrey.id);
const restrainedConstrict=dispatchCombatAction(initialCombatantSnapshot([restrainedMist,mistPrey]),mistConstrictRequest('restrained-constrict',mistActor.id,mistPrey.id),0,mistG,{next:()=>0});
assert.ok(restrainedConstrict.route.route==='resolver'&&restrainedConstrict.route.result.status==='completed',JSON.stringify(restrainedConstrict.route));
const renewalWhileRestrained=dispatchCombatAction(initialCombatantSnapshot([restrainedMist,mistPrey]),monsterGrabRequest('restrained-renew',mistActor.id,mistPrey.id),0,mistG,{next:()=>{throw Error('Renewal must not roll');}});
assert.ok(renewalWhileRestrained.route.route==='resolver'&&renewalWhileRestrained.route.result.status==='completed',JSON.stringify(renewalWhileRestrained.route));
const freshMist:Combatant={...restrainedMist,lastStrikeHit:{targetId:mistPrey.id,weaponId:'XUM2GwLpvy7pxzQZ'}};
assert.ok(monsterGrabIssue([freshMist,{...mistPrey,conditions:[]}],freshMist.id,mistPrey.id,mistG.strike));
assert.equal(chooseMistConstrict(mistActor,[mistActor,{...mistPrey,conditions:[]}],mistG.strike),undefined);
assert.equal(chooseMistConstrict(mistActor,[mistActor,{...mistPrey,x:5}],mistG.strike),undefined);
assert.equal(chooseMistConstrict(mistActor,[mistActor,{...mistPrey,conditions:[{...mistPrey.conditions[0],sourceId:'other'}]}],mistG.strike),undefined);
assert.equal(decideEnemyAction(mistActor,[mistActor,mistPrey],mistFight,packTiles,1,[],[],mistG).type,'mist-constrict');
for(const [natural,expected] of [[0,10],[0.99,2],[0.6,5]] as const){
 const initial=initialCombatantSnapshot([mistActor,mistPrey]),req=mistConstrictRequest('mist-squeeze-'+natural,mistActor.id,mistPrey.id);
 let n=0;const result=dispatchCombatAction(initial,req,0,mistG,{next:()=>n++===0?0:natural});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state.find(c=>c.id===mistPrey.id)?.currentHp,100-expected);
 assert.equal(result.snapshot.state.find(c=>c.id===mistActor.id)?.actionsRemaining,2);
 assert.equal(result.snapshot.state.find(c=>c.id===mistActor.id)?.attacksThisTurn,1);
 assert.equal(result.snapshot.state.find(c=>c.id===mistPrey.id)?.conditions.find(c=>c.name==='Grabbed')?.durationRounds,2);
 const delta=result.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===HELD_TARGET_DAMAGE)!;
 assert.ok(delta);
 assert.throws(()=>applyHeldTargetDamage(initial.state,{...delta,source:{...delta.source,id:'foreign'}}));
 assert.equal(applyHeldTargetDamage(initial.state,JSON.parse(JSON.stringify(delta))).find(c=>c.id===mistPrey.id)?.currentHp,100-expected);
 assert.deepEqual(dispatchCombatAction(result.snapshot,req,0,mistG,{next:()=>0}).snapshot,result.snapshot);
}
console.log('Kelpie shared Grab and Mist Stalker Constrict, save degrees, held target, replay and no MAP passed.');

for(const template of ['none','elite'] as const){
 const fight={...packEncounter,enemies:[instantiateCreature({compendiumId:kroothRoot,id:'krooth',spawnX:1,spawnY:1,template})]};
 const a={...initializeCombatants([],fight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,reactionAvailable:true,actionsRemaining:3,attacksThisTurn:0};
 const p:Combatant={...guardTarget,id:'krooth-prey',x:5,y:1,zFt:0,currentHp:100,maxHp:100,conditions:[],reactionAvailable:false};
 const tail=a.weapons.find(w=>w.name==='Tail')!;
 assert.equal(tail.reachFt,15);assert.deepEqual(a.weapons.filter(w=>reactionWeaponAllowed(a,w)),[tail]);
 // Without its published source or ability, a restricted reaction allows nothing.
 for(const lost of [{recallCreatureId:undefined},{abilities:[]}])assert.equal(reactionWeaponAllowed({...a,...lost},tail),false);
 const g={encounter:fight,tileMap:packTiles,strike:{...direG.strike,encounter:fight,tileMap:packTiles,turnOwnerId:p.id}};
 assert.equal(kroothReactions(p,p,[a,p],'departure',()=>true)[0]?.weapon.id,tail.id);
 assert.equal(kroothReactions({...p,x:6},{...p,x:6},[a,{...p,x:6}],'departure',()=>true).length,0);
 assert.equal(kroothReactions(p,p,[{...a,abilities:[]},p],'departure',()=>true).length,0);
 const hit=(actor:Combatant,isCrit:boolean,criticalAttack:boolean,turn:string,amount=4)=>applyCombatDamage([actor,p],{targetId:actor.id,rawDamage:amount,damageType:'slashing',isCrit,extra:{attackerId:p.id,criticalAttack}},turn,()=>1).state.find(c=>c.id===actor.id)!;
 assert.equal(painFrenzyActive(hit(a,true,false,p.id)),false);assert.equal(painFrenzyActive(hit(a,false,false,p.id)),false);assert.equal(painFrenzyActive(hit(a,true,true,p.id,0)),false);
 const frenzy=hit({...a,tempHp:10},true,true,p.id);
 assert.equal(frenzy.currentHp,a.currentHp);assert.ok(painFrenzyActive(frenzy));assert.equal(kroothCanReact(frenzy),false);
 assert.equal(kroothReactions(p,p,[frenzy,p],'departure',()=>true).length,0);
 assert.equal(kroothAttackBonus(frenzy,tail,p,0).bonus-kroothAttackBonus(a,tail,p,0).bonus,2);
 const dmg=(actor:Combatant,crit=false)=>planStrikeDamage(actor,p,tail,[actor,p],1,crit,false,false,{tileMap:packTiles},()=>1).baseDmg;
 assert.equal(dmg(frenzy)-dmg(a),2);assert.equal(dmg(frenzy,true)-dmg(a,true),4);
 assert.equal(dmg({...frenzy,conditions:[...frenzy.conditions,{name:'Courageous'}]})-dmg(a),2);
 assert.ok(painFrenzyActive(JSON.parse(JSON.stringify(frenzy))));assert.equal(painFrenzyActive({...frenzy,monsterSaveRoot:undefined}),false);
 assert.equal(painFrenzyActive(clockworkTick([frenzy],[a.id],'end').combatants[0]),false);
 const own=hit(a,true,true,a.id);
 assert.ok(painFrenzyActive(clockworkTick([own],[a.id],'end').combatants[0]));
 assert.equal(painFrenzyActive(clockworkTick(clockworkTick([own],[a.id],'end').combatants,[a.id],'end').combatants[0]),false);
 const ordinary=dispatchCombatAction(initialCombatantSnapshot([frenzy,p]),strikeRequest('krooth-tail-'+template,a.id,p.id,tail.id),0,{...g,strike:{...g.strike,turnOwnerId:a.id}},{next:()=>0.99});
 assert.ok(ordinary.route.route==='resolver'&&ordinary.route.result.status==='completed',JSON.stringify(ordinary.route));
 assert.ok(strikePilotIssues([frenzy,p],a.id,p.id,tail.id,g.strike,'reaction',0).length);
}
console.log('Krooth Tail-only Reactive Strike, Pain Frenzy critical damage, typed bonuses, reaction suppression, template and expiry passed.');

const worryWolf={...dire,attacksThisTurn:2,actionsRemaining:3};
const worryPrey:Combatant={...direPrey,saves:{fortitude:0,reflex:0,will:0},conditions:[{name:'Grabbed',sourceId:dire.id,expiresOnId:dire.id,expiresAt:'end',durationRounds:2}]};
assert.equal(chooseWolfWorry(worryWolf,[worryWolf,worryPrey],direG.strike),worryPrey.id);
assert.equal(chooseWolfWorry(worryWolf,[worryWolf,{...worryPrey,conditions:[]}],direG.strike),undefined);
assert.equal(decideEnemyAction(worryWolf,[worryWolf,worryPrey],direEncounter,packTiles,1,[],[],direG).type,'wolf-worry');
const worryReq=wolfWorryRequest('dire-worry',dire.id,worryPrey.id);
const worryResult=dispatchCombatAction(initialCombatantSnapshot([worryWolf,worryPrey]),worryReq,0,direG,{next:()=>0});
assert.ok(worryResult.route.route==='resolver'&&worryResult.route.result.status==='completed',JSON.stringify(worryResult.route));
assert.equal(worryResult.snapshot.state.find(c=>c.id===worryPrey.id)?.currentHp,94);
assert.equal(worryResult.snapshot.state.find(c=>c.id===dire.id)?.actionsRemaining,2);
assert.equal(worryResult.snapshot.state.find(c=>c.id===dire.id)?.attacksThisTurn,3);
assert.ok(worryResult.snapshot.receipts.flatMap(r=>r.changes).some(c=>c.type===HELD_TARGET_DAMAGE));
assert.equal(worryResult.snapshot.state.find(c=>c.id===worryPrey.id)?.conditions.find(c=>c.name==='Grabbed')?.durationRounds,2);
assert.deepEqual(dispatchCombatAction(worryResult.snapshot,worryReq,0,direG,{next:()=>0.99}).snapshot,worryResult.snapshot);
const restrainedWolf:Combatant={...worryWolf,conditions:[{name:'Restrained',sourceId:'other-holder'}]};
assert.equal(chooseWolfWorry(restrainedWolf,[restrainedWolf,worryPrey],direG.strike),undefined);
assert.equal(chooseWolfWorry({...worryWolf,finisherUsed:true},[{...worryWolf,finisherUsed:true},worryPrey],direG.strike),undefined);
const lockedWorry=initialCombatantSnapshot([{...worryWolf,finisherUsed:true},worryPrey]);
const lockedWorryResult=dispatchCombatAction(lockedWorry,worryReq,0,direG,{next:()=>{throw Error('Rejected Worry must not roll');}});
assert.ok(lockedWorryResult.route.route==='resolver'&&lockedWorryResult.route.result.status==='rejected');
assert.deepEqual(lockedWorryResult.snapshot,lockedWorry);
console.log('Dire Wolf Worry: exact held target, fixed basic Fortitude save, attack trait and subsequent MAP, AI and duplicate receipt passed.');

// Grab uses the same footprint-aware 10-foot melee geometry as Strike.
const diagonalPrey={...worryPrey,x:4,y:4};
assert.equal(monsterGrabIssue([worryWolf,diagonalPrey],worryWolf.id,diagonalPrey.id,direG.strike),undefined);
const foreignHold:Combatant['conditions'][number]={name:'Grabbed',sourceId:'foreign-holder',expiresOnId:'foreign-holder',expiresAt:'end',durationRounds:2};
const placementSnapshot=initialCombatantSnapshot([worryWolf,{...worryPrey,conditions:[...worryPrey.conditions,foreignHold]}]);
const ownsHold=(state:Combatant[])=>state.find(c=>c.id===worryPrey.id)!.conditions.some(c=>c.name==='Grabbed'&&c.sourceId===worryWolf.id);
const foreignRemains=(state:Combatant[])=>state.find(c=>c.id===worryPrey.id)!.conditions.some(c=>c.sourceId==='foreign-holder');
const legacyChange=(id:string,changes:Partial<Combatant>)=>updateLegacyCombatants(placementSnapshot,state=>state.map(c=>c.id===id?{...c,...changes}:c));
assert.ok(ownsHold(legacyChange(worryPrey.id,{x:3}).state),'target moved within reach');
assert.ok(!ownsHold(legacyChange(worryPrey.id,{x:7}).state),'target displaced outside reach');
assert.ok(!ownsHold(legacyChange(worryWolf.id,{x:0}).state),'holder moved');
assert.ok(foreignRemains(legacyChange(worryWolf.id,{x:0}).state));
assert.ok(!ownsHold(legacyChange(worryWolf.id,{conditions:[{name:'Unconscious'}]}).state));
assert.ok(ownsHold(legacyChange(worryWolf.id,{conditions:[{name:'Prone'}]}).state));
assert.ok(ownsHold(legacyChange(worryWolf.id,{monsterSaveRoot:undefined,x:0}).state),'unreviewed source not rewritten');
const stepWithHold=dispatchCombatAction(placementSnapshot,moveRequest('wolf-move-release',worryWolf.id,'step',0,1),0,direG,{next:()=>0});
assert.ok(stepWithHold.route.route==='resolver'&&stepWithHold.route.result.status==='completed',JSON.stringify(stepWithHold.route));
assert.ok(!ownsHold(stepWithHold.snapshot.state));assert.ok(foreignRemains(stepWithHold.snapshot.state));
console.log('Reviewed holds: shared 10-foot reach, legacy displacement and unconsciousness, native Step release, foreign hold preservation passed.');

// Exact Street Watcher uses a normal sight-based search and its printed
// circumstance modifier, not the animals' imprecise scent.
const keenSeeker:Combatant={...watcher,x:1,y:1,zFt:0,actionsRemaining:3,conditions:[],vision:'normal'};
const keenPrey:Combatant={...guardTarget,id:'keen-seek-prey',x:2,y:1,zFt:0,conditions:[{name:'Undetected',vsId:keenSeeker.id},{name:'Undetected',vsId:'other-observer'}],skills:{...guardTarget.skills,stealth:keenSeeker.perception+1},currentHp:100,maxHp:100};
const keenFight={...watcherEncounter,ambientLight:'bright' as const,gridWidth:8,gridHeight:8};
const keenG={encounter:keenFight,tileMap:packTiles,strike:{...direG.strike,encounter:keenFight,tileMap:packTiles,turnOwnerId:keenSeeker.id,lightSources:[],darknessZones:[]}};
assert.equal(packTargetKnown(keenSeeker,keenPrey),false);
assert.equal(decideEnemyAction(keenSeeker,[keenSeeker,keenPrey],keenFight,packTiles,1,[],[],keenG).type,'pack-seek');
assert.equal(packSeekCandidates(keenSeeker,[keenSeeker,keenPrey],keenG.strike)[0]?.precise,true);
const keenDark={...keenG.strike,encounter:{...keenFight,ambientLight:'dark' as const}};
assert.equal(packSeekCandidates(keenSeeker,[keenSeeker,keenPrey],keenDark).length,0);
const ordinarySeeker={...keenSeeker,monsterSaveRoot:undefined};
assert.equal(packSeekCandidates(ordinarySeeker,[ordinarySeeker,keenPrey],keenG.strike)[0]?.precise,true);
const keenReq=packSeekRequest('keen-seek',keenSeeker.id),keenInit=initialCombatantSnapshot([keenSeeker,keenPrey]);
const keenResult=dispatchCombatAction(keenInit,keenReq,0,keenG,{next:()=>0.45});
assert.ok(keenResult.route.route==='resolver'&&keenResult.route.result.status==='completed',JSON.stringify(keenResult.route));
assert.equal(keenResult.snapshot.state.find(c=>c.id===keenSeeker.id)?.actionsRemaining,2);
const ordinaryResult=dispatchCombatAction(initialCombatantSnapshot([ordinarySeeker,keenPrey]),keenReq,0,keenG,{next:()=>0.45});
assert.ok(ordinaryResult.route.route==='resolver'&&ordinaryResult.route.result.status==='completed');
assert.equal(ordinaryResult.snapshot.state.find(c=>c.id===keenPrey.id)?.conditions.find(c=>c.vsId===keenSeeker.id)?.name,'Undetected','Without the acquired +2, the ordinary search fails at the same roll.');
const keenDetected=keenResult.snapshot.state.find(c=>c.id===keenPrey.id)!;
assert.equal(keenDetected.conditions.find(c=>c.vsId===keenSeeker.id)?.name,'Hidden');
assert.equal(keenDetected.conditions.find(c=>c.vsId==='other-observer')?.name,'Undetected');
assert.deepEqual(dispatchCombatAction(keenResult.snapshot,keenReq,0,keenG,{next:()=>0.99}).snapshot,keenResult.snapshot);
console.log('Street Watcher native sight-based Seek, +2 circumstance threshold, darkness, AI and observer isolation passed.');

for(const template of ['none','elite','weak'] as const){
 const fight={...packEncounter,enemies:[instantiateCreature({compendiumId:giantMorayRootId,id:'moray-jaws',spawnX:1,spawnY:1,template})]};
 const eel:Combatant={...initializeCombatants([],fight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1};
 const heldPrey:Combatant={...guardTarget,id:'moray-prey',x:3,y:1,zFt:0,currentHp:100,maxHp:100,conditions:[{name:'Grabbed',sourceId:eel.id,expiresOnId:eel.id,expiresAt:'end',durationRounds:2}],reactionAvailable:false};
 const g={encounter:fight,tileMap:packTiles,strike:{...direG.strike,encounter:fight,tileMap:packTiles,turnOwnerId:eel.id}};
 assert.ok(reviewedMorayPharyngealJaws(eel));assert.equal(reviewedMorayPharyngealJaws({...eel,monsterSaveRoot:undefined}),undefined);
 assert.equal(chooseMorayJaws(eel,[eel,heldPrey],g.strike),heldPrey.id);
 assert.equal(decideEnemyAction(eel,[eel,heldPrey],fight,packTiles,1,[],[],g).type,'moray-jaws');
 assert.equal(chooseMorayJaws(eel,[eel,{...heldPrey,conditions:[]}],g.strike),undefined);
 assert.equal(chooseMorayJaws(eel,[eel,{...heldPrey,conditions:[{...heldPrey.conditions[0],sourceId:'foreign'}]}],g.strike),undefined);
 const req=morayJawsRequest('moray-jaws-'+template,eel.id,heldPrey.id),initial=initialCombatantSnapshot([eel,heldPrey]);
 const result=dispatchCombatAction(initial,req,0,g,{next:()=>0});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const actor=result.snapshot.state.find(c=>c.id===eel.id)!,prey=result.snapshot.state.find(c=>c.id===heldPrey.id)!;
 const delta=template==='elite'?2:template==='weak'?-2:0;
 assert.equal(prey.currentHp,95-delta);assert.equal(actor.actionsRemaining,1);assert.equal(actor.attacksThisTurn,1);
 assert.equal(pharyngealJawsBonus(actor,prey),2);assert.equal(pharyngealJawsBonus(actor,{...prey,conditions:[]}),0);
 assert.equal(pharyngealJawsBonus({...actor,monsterSaveRoot:undefined},prey),0);
 assert.equal(holdModifiersCheckpointIssue(result.snapshot.state),undefined);
 assert.equal(holdModifiersCheckpointIssue(JSON.parse(JSON.stringify(result.snapshot.state))),undefined);
 assert.ok(holdModifiersCheckpointIssue([actor,{...prey,conditions:[{...prey.conditions[0],sourceId:'foreign'}]}]));
 assert.equal(prey.conditions[0].durationRounds,2);
 assert.equal(heldStatisticModifier(actor,prey,'swallow-whole-check'),2);
 const candidates=heldStatisticCandidates(actor,prey,'escape-dc');
 assert.equal(stackModifiers([...candidates,{source:'other circumstance',type:'circumstance',value:3},{source:'status',type:'status',value:1}]).total,4);
 assert.equal(stackModifiers([...candidates,{source:'other circumstance',type:'circumstance',value:1}]).total,2);
 const hold=prey.conditions[0],grants=hold.holdModifiers!;
 assert.equal(grants.length,2);
 for(const bad of [[...grants,grants[0]],[{...grants[0],value:9},grants[1]],[{...grants[0],sourceId:'foreign'},grants[1]],[grants[0]]]){
  const forged={...prey,conditions:[{...hold,holdModifiers:bad}]};
  assert.ok(holdModifiersCheckpointIssue([actor,forged]));
  assert.equal(heldStatisticModifier(actor,forged,'escape-dc'),0);
 }
 assert.equal(chooseMorayJaws({...actor,actionsRemaining:3},[{...actor,actionsRemaining:3},prey],g.strike),undefined);
 const damageDelta=result.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===HELD_TARGET_DAMAGE)!;
 assert.ok(damageDelta);assert.equal(applyHeldTargetDamage(initial.state,JSON.parse(JSON.stringify(damageDelta))).find(c=>c.id===prey.id)?.currentHp,95-delta);
 assert.equal(damageDelta.data.critical,false);
 assert.ok(!result.snapshot.receipts.flatMap(r=>r.events).some(e=>e.type==='check.degree'));
 assert.throws(()=>applyHeldTargetDamage(initial.state,{...damageDelta,data:{...damageDelta.data,critical:true}}));
 assert.throws(()=>applyHeldTargetDamage([eel,{...heldPrey,conditions:[]}],damageDelta));
 assert.deepEqual(dispatchCombatAction(result.snapshot,req,0,g,{next:()=>{throw Error('Duplicate must not roll');}}).snapshot,result.snapshot);
 const nextTurn=clockworkTick(result.snapshot.state,[actor.id],'end').combatants.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c);
 const renewed=dispatchCombatAction(initialCombatantSnapshot(nextTurn),monsterGrabRequest('moray-renew-'+template,actor.id,prey.id),0,g,{next:()=>{throw Error('Renewal must not roll');}});
 assert.ok(renewed.route.route==='resolver'&&renewed.route.result.status==='completed',JSON.stringify(renewed.route));
 assert.equal(pharyngealJawsBonus(renewed.snapshot.state[0],renewed.snapshot.state.find(c=>c.id===prey.id)!),2);
 const released=updateLegacyCombatants(renewed.snapshot,state=>state.map(c=>c.id===actor.id?{...c,x:0}:c));
 assert.equal(pharyngealJawsBonus(released.state[0],released.state.find(c=>c.id===prey.id)!),0);
}
console.log('Giant Moray Eel Pharyngeal Jaws: exact source, damage/templates, no MAP, AI, Escape bonus, renewal, release and replay passed.');

{
 const encounter={...packEncounter,ambientLight:'bright' as const,enemies:[instantiateCreature({compendiumId:'pathfinder-monster-core:fRjJkktWp7s8NBN7',id:'ugothol-nourish',spawnX:1,spawnY:1})]};
 const a={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:1};
 const t:Combatant={...guardTarget,id:'ugothol-target',x:2,y:1,zFt:0,currentHp:100,maxHp:100,conditions:[{name:'Restrained'}],reactionAvailable:false};
 const tileMap=new Map(),strike={...direG.strike,encounter,tileMap,turnOwnerId:a.id,lightSources:[],darknessZones:[]};
 const g={encounter,tileMap,strike};
 const req=bloodNourishmentRequest('blood-nourishment-test',a.id,t.id);
 assert.ok(bloodNourishmentEligible([a,t],a.id,t.id,strike));
 assert.equal(chooseBloodNourishment(a,[a,t],strike),t.id);
 const choice=decideEnemyAction(a,[a,t],encounter,tileMap,1,[],[],g);
 assert.equal(choice.type,'blood-nourishment');
 assert.equal(nativeEnemyDecisionRequest(req.id,a,choice)?.actionId,req.actionId);
 for(const conditions of [[{name:'Restrained'}],[{name:'Unconscious'}]] as const){
  const target:Combatant={...t,conditions:conditions.map(c=>({...c}))};
  const initial=initialCombatantSnapshot([a,target]);
  const result=dispatchCombatAction(initial,req,0,g,{next:()=>{throw Error('Blood Nourishment does not roll');}});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  const after=result.snapshot.state.find(c=>c.id===t.id)!;
  assert.equal(after.conditions.find(c=>c.name==='Drained')?.value,1);
  assert.equal(after.maxHp,100);
  assert.equal(after.currentHp,100-Math.max(1,t.level));
  assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,2);
  assert.equal(result.snapshot.state.find(c=>c.id===a.id)?.attacksThisTurn,1);
  assert.equal(chooseBloodNourishment(a,result.snapshot.state,strike),undefined);
  assert.deepEqual(dispatchCombatAction(result.snapshot,req,0,g,{next:()=>0}).snapshot,result.snapshot);
 }
 for(const target of [{...t,conditions:[]},{...t,x:4},{...t,conditions:[{name:'Grabbed' as const}]}]){
  assert.equal(bloodNourishmentEligible([a,target],a.id,target.id,strike),false);
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([a,target]),req,0,g,{next:()=>0}).snapshot.revision,0);
 }
 assert.equal(bloodNourishmentEligible([{...a,abilities:[]},t],a.id,t.id,strike),false);
 assert.equal(bloodNourishmentEligible([a,t],a.id,t.id,{...strike,turnOwnerId:t.id}),false);
}
console.log('Ugothol native Blood Nourishment condition, debit, AI and replay passed.');


 // Existing elapsed Fortitude defense contributes to any reviewed held-target
 // basic save, without rewriting a creature's published damage or DC.
import {activateCompiledEffect as activateHeldDefense,emptyCompiledEffects as emptyHeldEffects,type CompiledEffectDefinition as HeldDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const target={...mistPrey,saves:{...mistPrey.saves,fortitude:9}};
 const def:HeldDefenseDefinition={source:{id:'spell-effects:held-clock-fixture',kind:'spell',name:'Timed Fortitude defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:held-clock-fixture/rule:0',selectors:['fortitude'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const protectedTarget={...target,compiledEffects:activateHeldDefense(emptyHeldEffects(),def,{id:'held-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:100}})};
 for(const [nowSeconds,degree,hp] of [[159,'success',98],[160,'failure',95],[undefined,'failure',95]] as const){
  const initial=initialCombatantSnapshot([mistActor,protectedTarget]);
  const g={...mistG,strike:{...mistG.strike,nowSeconds}};
  let rolls=0;
  const result=dispatchCombatAction(initial,mistConstrictRequest('held-clock-test',mistActor.id,target.id),0,g,{next:()=>rolls++===0?0:.51});
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.receipts[0].events.find(e=>e.type==='check.degree')?.data.degree,degree);
  assert.equal(result.snapshot.state.find(c=>c.id===target.id)?.currentHp,hp);
 }
}
