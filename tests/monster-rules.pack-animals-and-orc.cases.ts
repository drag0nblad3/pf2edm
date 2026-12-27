import {strikeWeaponEffectIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {STRIKE_FOLLOWUP} from '../src/lib/rules/integration/strikeFollowupDefinitions';
import {applyStrikeFollowup} from '../src/lib/rules/integration/strikeFollowup';
import assert from 'node:assert/strict';
import {elementalResonanceModifiers,maulerDamageModifiers,publishedEnemyStrikeDamage,publishedEnemyStrikeAttachment} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {BONDED_YARD_ENCOUNTER} from '../src/data/campaigns/starstone/sessionThreeEncounterPart03';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {instantiateCreature} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction,buildTileMap,getEffectiveAC,resolveEffectSave} from '../src/lib/combatEngine';
import {initializeCombatants} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {avengingBiteWeapon,retaliationEligible,AVENGING_BITE} from '../src/lib/rules/integration/retaliatoryStrike';
import type {RuleEvent} from '../src/lib/rules/core/contracts';
import {ownsOpeningDemoralize,settleOpeningDemoralize} from '../src/lib/rules/integration/openingDemoralize';
import {dockhandBottleDrawRequest} from '../src/lib/rules/integration/dockhandBottle';
import {reviewedPackAttack,reviewedWolfJaws,wolfKnockdownRequest,wolfKnockdownIssue} from '../src/lib/rules/integration/packAnimals';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {monsterStrikeRiders} from '../src/lib/monsterRules';
import {packSeekRequest,packSeekCandidates,packTargetKnown} from '../src/lib/rules/integration/packAnimalSeek';
import {hasReviewedRuggedTravel} from '../src/lib/rules/integration/ruggedTravel';
import {computeReachableCells as ruggedCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement as ruggedPlan} from '../src/lib/rules/integration/groundMovement';
import {ownedCheckModifiers} from '../src/lib/rules/imports/ownedCheckRules';
import {hasReviewedOrcFerocity,orcScrapperRootId} from '../src/lib/rules/imports/monsterSaveModifiers';
import {ORC_JAVELIN_ID,reviewedOrcJavelin,carriedThrowStockIssue} from '../src/lib/rules/integration/dockhandBottle';
import { defenseEncounter, defenseActor } from './monster-rules.traits-defenses-and-source-facts.cases';
import { bottleTarget, bottleGeometry } from './monster-rules.wisp-and-dockhand.cases';
import { guardTarget, pounceEncounter, pounceG } from './monster-rules.guard-watcher-and-stalker.cases';


export const packEncounter={...pounceEncounter,id:'pack-fight',ambientLight:'bright' as const};
export const packTiles=buildTileMap([]);
for(const animalName of ['Guard Dog','Wolf']){
 const animal={...defenseActor(animalName),x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 const prey={...guardTarget,x:2,y:1,zFt:0,currentHp:100,maxHp:100,reactionAvailable:false};
 const jaw=animal.weapons[0];
 const one={...animal,id:'pack-ally-1',x:2,y:2},two={...animal,id:'pack-ally-2',x:3,y:1};
 assert.ok(reviewedPackAttack(animal),animalName);
 assert.equal(reviewedPackAttack({...animal,monsterSaveRoot:undefined}),false);
 const roll=()=>1;
 const ordinary=planStrikeDamage(animal,prey,jaw,[animal,prey,one],1,false,false,false,{tileMap:packTiles},roll);
 const packed=planStrikeDamage(animal,prey,jaw,[animal,prey,one,two],1,false,false,false,{tileMap:packTiles},roll);
 assert.equal(packed.baseDmg-ordinary.baseDmg,1,animalName);
 assert.equal(packed.precisionDmg,ordinary.precisionDmg);
 const crit=planStrikeDamage(animal,prey,jaw,[animal,prey,one,two],1,true,false,false,{tileMap:packTiles},roll);
 assert.equal(crit.baseDmg,2*packed.baseDmg);
 const incapacitated={...two,conditions:[{name:'Unconscious' as const}]};
 assert.equal(planStrikeDamage(animal,prey,jaw,[animal,prey,one,incapacitated],1,false,false,false,{tileMap:packTiles},roll).baseDmg,ordinary.baseDmg);
 const stale={...animal,monsterSaveRoot:{...animal.monsterSaveRoot!,revision:'stale'}};
 assert.equal(planStrikeDamage(stale,prey,jaw,[stale,prey,one,two],1,false,false,false,{tileMap:packTiles},roll).baseDmg,ordinary.baseDmg);
 const g={encounter:packEncounter,tileMap:packTiles,strike:{...pounceG.strike,encounter:packEncounter,tileMap:packTiles,turnOwnerId:animal.id}};
 const start=initialCombatantSnapshot([animal,prey,one,two]);
 const bitten=dispatchCombatAction(start,{id:'bite-'+animalName,actorId:animal.id,actionId:'basic:strike',targetIds:[prey.id],choices:{weaponId:jaw.id}},0,g,{next:()=>0.99});
 assert.ok(bitten.route.route==='resolver'&&bitten.route.result.status==='completed',JSON.stringify(bitten.route));
 assert.equal(bitten.snapshot.state[0].actionsRemaining,2);
 assert.equal(bitten.snapshot.state[0].attacksThisTurn,1);
 if(animalName==='Wolf'){
  assert.ok(reviewedWolfJaws(animal,jaw));
  const after=bitten.snapshot.state.find(c=>c.id===animal.id)!;
  assert.equal(after.lastStrikeHit?.targetId,prey.id);
  assert.equal(wolfKnockdownIssue(bitten.snapshot.state,animal.id,prey.id,g.strike),undefined);
  const bigger=bitten.snapshot.state.map(c=>c.id===prey.id?{...c,size:'Large' as const}:c);
  assert.equal(wolfKnockdownIssue(bigger,animal.id,prey.id,g.strike),undefined,'Large adjacent victim within one size category');
  assert.ok(wolfKnockdownIssue(bigger.map(c=>c.id===prey.id?{...c,size:'Huge' as const}:c),animal.id,prey.id,g.strike),'Too large for Trip');
  const req=wolfKnockdownRequest('wolf-trip',animal.id,prey.id);
  const tripped=dispatchCombatAction(bitten.snapshot,req,bitten.snapshot.revision,g,{next:()=>0.99});
  assert.ok(tripped.route.route==='resolver'&&tripped.route.result.status==='completed',JSON.stringify(tripped.route));
  const tripWolf=tripped.snapshot.state.find(c=>c.id===animal.id)!,tripPrey=tripped.snapshot.state.find(c=>c.id===prey.id)!;
  assert.equal(tripWolf.actionsRemaining,1);
  assert.equal(tripWolf.attacksThisTurn,1);
  assert.equal(tripWolf.lastStrikeHit,undefined);
  assert.ok(tripPrey.conditions.some(c=>c.name==='Prone'));
  const followup=tripped.snapshot.receipts.at(-1)!.changes.find(c=>c.type===STRIKE_FOLLOWUP)!;
  assert.ok(followup);assert.equal(followup.data.renew,false);
  assert.throws(()=>applyStrikeFollowup(bitten.snapshot.state,{...followup,data:{...followup.data,renew:true}}));
  assert.throws(()=>applyStrikeFollowup(tripped.snapshot.state,followup));
  assert.equal(wolfKnockdownIssue(tripped.snapshot.state,animal.id,prey.id,g.strike)!==undefined,true);
  assert.deepEqual(dispatchCombatAction(tripped.snapshot,req,bitten.snapshot.revision,g,{next:()=>0}).snapshot,tripped.snapshot);
  const failure=dispatchCombatAction(JSON.parse(JSON.stringify(bitten.snapshot)),wolfKnockdownRequest('wolf-trip-fail',animal.id,prey.id),bitten.snapshot.revision,g,{next:()=>0});
  assert.ok(failure.route.route==='resolver'&&failure.route.result.status==='completed');
  assert.ok(failure.snapshot.state.find(c=>c.id===animal.id)?.conditions.some(c=>c.name==='Prone'));
  assert.equal(failure.snapshot.state.find(c=>c.id===animal.id)?.attacksThisTurn,1);
 }
}
console.log('Guard Dog and Wolf Pack Attack source, ordinary/critical damage, native bite and Wolf Knockdown passed.');

for(const animalName of ['Guard Dog','Wolf']){
 const seeker={...defenseActor(animalName),x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 const otherObserver={...seeker,id:'other-observer',x:1,y:3};
 const hiddenPrey:Combatant={...guardTarget,x:2,y:1,zFt:0,skills:{...guardTarget.skills,stealth:0},conditions:[{name:'Undetected',vsId:seeker.id},{name:'Undetected',vsId:otherObserver.id}]};
 const state=[seeker,hiddenPrey,otherObserver];
 const makeG=(dark:boolean)=>{const encounter={...packEncounter,ambientLight:dark?'dark' as const:'bright' as const};return {encounter,tileMap:packTiles,strike:{...pounceG.strike,encounter,tileMap:packTiles,lightSources:[],darknessZones:[],turnOwnerId:seeker.id}};};
 const dark=makeG(true),bright=makeG(false);
 assert.equal(packSeekCandidates(seeker,state,dark.strike)[0].precise,false);
 assert.equal(packSeekCandidates(seeker,state,bright.strike)[0].precise,true);
 assert.equal(packSeekCandidates(seeker,[seeker,{...hiddenPrey,x:6}],dark.strike).length,0);
 assert.equal(packSeekCandidates(seeker,[seeker,{...hiddenPrey,x:3}],{...dark.strike,tileMap:buildTileMap([{x:2,y:1,terrain:'wall'}])}).length,0);
 assert.equal(packTargetKnown(seeker,hiddenPrey),false);
 assert.equal(decideEnemyAction(seeker,state,dark.encounter,packTiles,1,[],[],dark).type,'pack-seek');
 for(const [g,expected] of [[dark,'Hidden'],[bright,undefined]] as const){
  const init=initialCombatantSnapshot(state),request=packSeekRequest('seek-'+animalName+'-'+g.encounter.ambientLight,seeker.id);
  let draws=0;
  const settled=dispatchCombatAction(init,request,0,g,{next:()=>{draws++;return 0.99;}});
  assert.ok(settled.route.route==='resolver'&&settled.route.result.status==='completed',JSON.stringify(settled.route));
  assert.equal(draws,1);
  assert.equal(settled.snapshot.state[0].actionsRemaining,2);
  assert.equal(settled.snapshot.state[0].attacksThisTurn,0);
  assert.equal(settled.snapshot.state[1].conditions.find(c=>c.vsId===seeker.id)?.name,expected);
  assert.equal(settled.snapshot.state[1].conditions.find(c=>c.vsId===otherObserver.id)?.name,'Undetected');
  assert.equal(packTargetKnown(seeker,settled.snapshot.state[1]),true);
  assert.deepEqual(dispatchCombatAction(settled.snapshot,request,0,g,{next:()=>0}).snapshot,settled.snapshot);
 }
}
console.log('Guard Dog and Wolf bounded scent Seek, vision, observer scope, range, walls, secret roll and AI passed.');


export const ruggedFight={...defenseEncounter('Bone Scavenger'),id:'rugged-fight',gridWidth:6,gridHeight:1};
const ruggedActor={...initializeCombatants([],ruggedFight,[]).find(c=>c.side==='enemy')!,x:0,y:0,zFt:0};
const ruggedTiles=buildTileMap([{x:1,y:0,terrain:'difficult'},{x:2,y:0,terrain:'difficult'},{x:3,y:0,terrain:'difficult'}]);
assert.ok(hasReviewedRuggedTravel(ruggedActor));
assert.equal(hasReviewedRuggedTravel({...ruggedActor,monsterSaveRoot:undefined}),false);
assert.equal(hasReviewedRuggedTravel({...ruggedActor,abilities:[...ruggedActor.abilities!,...ruggedActor.abilities!]}),false);
const ruggedStride=ruggedCells(ruggedActor,ruggedFight,ruggedTiles,[ruggedActor],'stride');
assert.equal(ruggedStride.get('1,0')?.cost,5);
assert.equal(ruggedStride.get('2,0')?.cost,15);
assert.equal(ruggedStride.get('3,0')?.cost,25);
assert.equal(ruggedStride.has('4,0'),false);
const ruggedStep=ruggedPlan([ruggedActor],ruggedActor.id,'step',1,0,{encounter:ruggedFight,tileMap:ruggedTiles});
assert.equal(ruggedStep.route,'resolver');
if(ruggedStep.route==='resolver'){assert.equal(ruggedStep.cost,5);assert.equal(ruggedStep.suppressReactions,true);}
const ruggedMoved={...ruggedActor,x:1};
assert.equal(ruggedCells(ruggedMoved,ruggedFight,ruggedTiles,[ruggedMoved],'step').get('2,0')?.cost,5);
assert.equal(ruggedCells({...ruggedActor,monsterSaveRoot:undefined},ruggedFight,ruggedTiles,[ruggedActor],'step').size,0);
assert.equal(ruggedCells(ruggedActor,ruggedFight,buildTileMap([{x:1,y:0,terrain:'greater_difficult'}]),[ruggedActor],'step').size,0);
assert.equal(ruggedCells({...ruggedActor,conditions:[{name:'Blinded'}]},ruggedFight,ruggedTiles,[ruggedActor],'step').size,0);
assert.equal(ruggedCells(JSON.parse(JSON.stringify(ruggedActor)),ruggedFight,ruggedTiles,[ruggedActor],'stride').get('3,0')?.cost,25);
console.log('Bone Scavenger Rugged Travel source, movement costs, per-action reset and restore passed.');

const orcFight={...defenseEncounter('Orc Scrapper'),id:'orc-ferocity-fight',enemies:[instantiateCreature({compendiumId:orcScrapperRootId,id:'orc-ferocity',spawnX:0,spawnY:0})]};
const orc={...initializeCombatants([],orcFight,[]).find(c=>c.side==='enemy')!,reactionAvailable:true};
assert.ok(hasReviewedOrcFerocity(orc));
const orcHit=(actor:Combatant,amount:number,nonlethal=false)=>applyCombatDamage([actor],{targetId:actor.id,rawDamage:amount,damageType:'slashing',extra:{nonlethal}},undefined,()=>1).state.find(c=>c.id===actor.id)!;
const wounded=(actor:Combatant)=>actor.conditions.find(c=>c.name==='Wounded')?.value??0;
const orcOrdinary=orcHit(orc,1);assert.equal(orcOrdinary.currentHp,orc.currentHp-1);assert.equal(orcOrdinary.reactionAvailable,true);assert.equal(wounded(orcOrdinary),0);
let survivor=orc;
for(let n=1;n<=3;n++){survivor=orcHit({...survivor,reactionAvailable:true},orc.maxHp);assert.equal(survivor.currentHp,1);assert.equal(survivor.defeated,false);assert.equal(survivor.reactionAvailable,false);assert.equal(wounded(survivor),n);survivor=JSON.parse(JSON.stringify(survivor));}
assert.equal(orcHit({...survivor,reactionAvailable:true},orc.maxHp).defeated,true);
const once=orcHit(orc,orc.maxHp);assert.equal(orcHit(once,orc.maxHp).defeated,true);
assert.equal(orcHit({...orc,reactionAvailable:false},orc.maxHp).defeated,true);
assert.equal(orcHit({...orc,conditions:[{name:'Stunned',value:1}]},orc.maxHp).defeated,true);
assert.equal(orcHit({...orc,monsterSaveRoot:undefined},orc.maxHp).defeated,true);
assert.equal(hasReviewedOrcFerocity({...orc,monsterSaveRoot:{...orc.monsterSaveRoot!,actorId:'foreign'}}),false);
assert.equal(hasReviewedOrcFerocity({...orc,abilities:[...orc.abilities!,...orc.abilities!]}),false);
assert.equal(hasReviewedOrcFerocity({...orc,abilities:orc.abilities!.map(a=>a.name==='Ferocity'?{...a,description:'altered'}:a)}),false);
const nonlethalOrc=orcHit(orc,orc.maxHp,true);assert.equal(nonlethalOrc.currentHp,1);assert.equal(nonlethalOrc.reactionAvailable,false);assert.equal(nonlethalOrc.conditions.some(c=>c.name==='Unconscious'),false);
// Damage at twice maximum HP kills outright, irrespective of Ferocity.
const massiveOrc=orcHit(orc,2*orc.maxHp);
assert.equal(massiveOrc.defeated,true);assert.equal(massiveOrc.currentHp,0);assert.equal(wounded(massiveOrc),0);
console.log('Published Orc Scrapper Ferocity: exact source, damage trigger, reaction cost, Wounded cap, nonlethal and restore passed.');

const javFight={...orcFight,gridWidth:40,gridHeight:2};
const javActor={...initializeCombatants([],javFight,[]).find(c=>c.side==='enemy')!,x:0,y:0,zFt:0,actionsRemaining:3};
const javTarget={...bottleTarget,x:6,y:0,zFt:0};
const javGeometry={...bottleGeometry,encounter:javFight,strike:{...bottleGeometry.strike,encounter:javFight,turnOwnerId:javActor.id}};
assert.equal(reviewedOrcJavelin(javActor)?.loaded,true);
assert.equal(reviewedOrcJavelin({...javActor,monsterSaveRoot:undefined}),undefined);
assert.equal(decideEnemyAction(javActor,[javActor,javTarget],javFight,javGeometry.tileMap,1).weapon?.id,ORC_JAVELIN_ID);
let javSnapshot=initialCombatantSnapshot([javActor,javTarget]);
for(let i=0;i<3;i++){
 const g={...javGeometry,strike:{...javGeometry.strike,round:i+1}};
 javSnapshot=initialCombatantSnapshot(javSnapshot.state.map(c=>c.id===javActor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
 if(i>0){
  assert.equal(decideEnemyAction(javSnapshot.state[0],javSnapshot.state,javFight,g.tileMap,i+1).type,'draw-bottle');
  const draw=dispatchCombatAction(javSnapshot,dockhandBottleDrawRequest('jav-draw-'+i,javActor.id),0,g,{next:()=>0.5});
  assert.ok(draw.route.route==='resolver'&&draw.route.result.status==='completed',JSON.stringify(draw.route));
  assert.equal(draw.snapshot.state[0].actionsRemaining,2);javSnapshot=draw.snapshot;
 }
 const req=strikeRequest('jav-throw-'+i,javActor.id,javTarget.id,ORC_JAVELIN_ID);
 const thrown=dispatchCombatAction(javSnapshot,req,javSnapshot.revision,g,{next:()=>0});
 assert.ok(thrown.route.route==='resolver'&&thrown.route.result.status==='completed',JSON.stringify(thrown.route));
 assert.equal(thrown.snapshot.state[0].actionsRemaining,i===0?2:1);
 assert.equal(thrown.snapshot.state[0].attacksThisTurn,1);
 assert.equal(reviewedOrcJavelin(thrown.snapshot.state[0])?.loaded,false);
 assert.equal(thrown.snapshot.state[1].currentHp,javTarget.currentHp);
 assert.deepEqual(dispatchCombatAction(thrown.snapshot,req,javSnapshot.revision,g,{next:()=>0}).snapshot,thrown.snapshot);
 javSnapshot=JSON.parse(JSON.stringify(thrown.snapshot));
}
assert.ok(carriedThrowStockIssue(javSnapshot.state[0],{encounterId:javFight.id,round:4},ORC_JAVELIN_ID));
const javEmpty=initialCombatantSnapshot(javSnapshot.state.map(c=>c.id===javActor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c));
assert.equal(dispatchCombatAction(javEmpty,dockhandBottleDrawRequest('jav-empty',javActor.id),0,{...javGeometry,strike:{...javGeometry.strike,round:4}},{next:()=>0}).snapshot.revision,0);
assert.equal(reviewedOrcJavelin(initializeCombatants([],javFight,[]).find(c=>c.side==='enemy')!)?.loaded,true);
console.log('Orc Scrapper Javelin: held start, native draw/throw, three misses, replay, exhaustion and fresh combat passed.');

// Source-bound live Resonance on the actual Session 3 Earth Wisp and its
// sibling published variants; one shared modifier route, not saved bonuses.
const yardWisp=initializeCombatants([],BONDED_YARD_ENCOUNTER,[]).find(a=>a.sourceEnemyId==='s3-bonded-crew-1');
assert.ok(yardWisp);
for(const [wisp,element] of [[yardWisp,'earth'],[defenseActor('Fire Wisp'),'fire'],[defenseActor('Water Wisp'),'water']] as const){
 const origin={...wisp,x:1,y:1,zFt:0};
 const prey={...guardTarget,x:2,y:1,zFt:0,currentHp:100,maxHp:100};
 const weapon=origin.weapons[0];
 const unbound={...origin,monsterSaveRoot:undefined};
 const state=[origin,prey];
 assert.equal(stackModifiers(elementalResonanceModifiers(origin,state,weapon.traits,packTiles)).total,1,element);
 assert.equal(stackModifiers(elementalResonanceModifiers(prey,state,[element],packTiles)).total,1,'Either side qualifies by effect trait');
 assert.equal(stackModifiers(elementalResonanceModifiers(prey,state,[],packTiles)).total,0);
 assert.equal(stackModifiers(elementalResonanceModifiers(origin,[unbound,prey],weapon.traits,packTiles)).total,0);
 const far={...prey,x:8};
 assert.equal(stackModifiers(elementalResonanceModifiers(far,[origin,far],[element],packTiles)).total,0);
 const withAura=planStrikeDamage(origin,prey,weapon,state,1,false,false,false,{tileMap:packTiles},()=>1);
 const withoutAura=planStrikeDamage(unbound,prey,weapon,[unbound,prey],1,false,false,false,{tileMap:packTiles},()=>1);
 assert.equal(withAura.baseDmg-withoutAura.baseDmg,1,element);
}

for(const [name,bonus] of [['Bugbear Prowler',3],['Grizzly Bear',2],['Werebear',2]] as const){
 const actor=defenseActor(name);
 const prey={...guardTarget,currentHp:100,maxHp:100,conditions:[]};
 const held={...prey,conditions:[{name:'Grabbed' as const,sourceId:actor.id}]};
 const other={...held,conditions:[{name:'Grabbed' as const,sourceId:'other-holder'}]};
 assert.ok(actor.monsterSaveRoot,name);
 assert.equal(stackModifiers(maulerDamageModifiers(actor,held)).total,bonus,name);
 assert.equal(stackModifiers(maulerDamageModifiers(actor,other)).total,0);
 assert.equal(stackModifiers(maulerDamageModifiers(actor,prey)).total,0);
 assert.equal(stackModifiers(maulerDamageModifiers({...actor,monsterSaveRoot:undefined},held)).total,0);
 const weapon=actor.weapons.find(w=>!w.isRanged)!;
 const plan=(target:Combatant,crit=false)=>planStrikeDamage(actor,target,weapon,[actor,target],1,crit,true,false,{tileMap:packTiles},()=>1);
 assert.equal(plan(held).baseDmg-plan(prey).baseDmg,bonus,name);
 assert.equal(plan(held,true).baseDmg-plan(prey,true).baseDmg,2*bonus,name);
 assert.equal(stackModifiers([...maulerDamageModifiers(actor,held),{source:'other-circumstance',type:'circumstance',value:4}]).total,4);
}

for(const [name,trait,acBonus,save,saveBonus] of [
 ['Cassisian','unholy',1,'will',1],['Saboteur','trap',2,'reflex',2],['Burglar','trap',1,'fortitude',1],
] as const){
 const defender={...defenseActor(name),x:2,y:1,zFt:0};
 const ordinary={...guardTarget,x:1,y:1,zFt:0,traits:[]};
 const origin={...ordinary,traits:[trait]};
 assert.ok(defender.monsterSaveRoot,name);
 assert.equal(getEffectiveAC(defender,origin,[origin,defender],packTiles,{ranged:false}).ac-getEffectiveAC(defender,ordinary,[ordinary,defender],packTiles,{ranged:false}).ac,acBonus,name);
 assert.equal(resolveEffectSave(defender,save,[],[],[trait]).total-resolveEffectSave(defender,save,[],[],[]).total,saveBonus,name);
 assert.equal(stackModifiers(ownedCheckModifiers({...defender,monsterSaveRoot:undefined},{kind:'ac',statistic:'ac',originTraits:[trait]})).total,0);
 if(trait==='unholy')assert.equal(resolveEffectSave(defender,save,[trait],[],[]).total,resolveEffectSave(defender,save,[],[],[]).total);
}

for(const name of ['Kobold Scout','Kobold Trapper']){
 const defender={...defenseActor(name),x:2,y:1,zFt:0};
 const attacker={...guardTarget,x:1,y:1,zFt:0,traits:[]};
 assert.ok(defender.monsterSaveRoot,name);
 assert.equal(getEffectiveAC(defender,attacker,[attacker,defender],packTiles,{ranged:false,trapAttack:true}).ac-getEffectiveAC(defender,attacker,[attacker,defender],packTiles,{ranged:false}).ac,1,name);
 assert.equal(resolveEffectSave(defender,'reflex',['trap']).total-resolveEffectSave(defender,'reflex',[]).total,1,name);
 assert.equal(resolveEffectSave(defender,'will',['trap'],[{source:'other',type:'circumstance',value:2}]).total-resolveEffectSave(defender,'will',[],[{source:'other',type:'circumstance',value:2}]).total,0);
}
const vishkanya=defenseActor('Vishkanya Infiltrator');
assert.ok(vishkanya.monsterSaveRoot);
assert.equal(resolveEffectSave(vishkanya,'fortitude',['poison']).total-resolveEffectSave(vishkanya,'fortitude',[]).total,2);
assert.equal(resolveEffectSave(vishkanya,'will',['poison']).total-resolveEffectSave(vishkanya,'will',[]).total,0);
assert.equal(resolveEffectSave(vishkanya,'fortitude',[],[],['poison']).total-resolveEffectSave(vishkanya,'fortitude',[]).total,0);

for(const [name,weaponName,hit,crit,type] of [
 ['Terror Bird','Beak','1','1d4','bleed'],['Terror Shrike','Beak','1','1d8','bleed'],
 ['Pusk','Claw',null,'1d6','bleed'],['Flaming Skull','Forehead',null,'1d4','fire'],
] as const){
 const actor=defenseActor(name),weapon=actor.weapons.find(w=>w.name===weaponName)!;
 const target={...guardTarget,currentHp:100,maxHp:100};
 const plan=(critical:boolean)=>planStrikeDamage(actor,target,weapon,[actor,target],1,critical,false,false,{tileMap:packTiles},()=>1);
 assert.ok(actor.monsterSaveRoot,name);
 assert.equal(plan(false).persistentOnHit.find(d=>d.type===type)?.formula,hit??undefined,name);
 assert.equal(plan(true).persistentOnHit.find(d=>d.type===type)?.formula,crit,name);
 assert.equal(publishedEnemyStrikeDamage({...actor,monsterSaveRoot:undefined},weapon,target,true),undefined);
 if(weaponName==='Beak')assert.equal(publishedEnemyStrikeAttachment(actor,weapon),true);
 if(name!=='Flaming Skull')assert.equal(publishedEnemyStrikeDamage(actor,actor.weapons.find(w=>w.id!==weapon.id)!,target,true),undefined);
}
for(const [name,type] of [['Scarecrow','mental'],['Herexen','spirit']] as const){
 const actor=defenseActor(name),weapon=actor.weapons[0],target={...guardTarget,traits:[],conditions:[]};
 const eligible:Combatant=name==='Scarecrow'?{...target,conditions:[{name:'Frightened',value:1}]}:{...target,traits:['holy']};
 const plan=(t:Combatant,critical=false)=>planStrikeDamage(actor,t,weapon,[actor,t],1,critical,false,false,{tileMap:packTiles},()=>1);
 assert.equal(strikeWeaponEffectIssue(actor,weapon),undefined,name);
 assert.equal(plan(target).extraPackets.some(p=>p.type===type),false,name);
 assert.equal(plan(eligible).extraPackets.find(p=>p.type===type)?.amount,1,name);
 assert.equal(plan(eligible,true).extraPackets.find(p=>p.type===type)?.amount,2,name);
}
const rigger={...defenseActor('Rigger'),zFt:5},riggerTarget={...guardTarget,zFt:0};
const riggerWeapon=rigger.weapons[0];
assert.equal(planStrikeDamage(rigger,riggerTarget,riggerWeapon,[rigger,riggerTarget],1,false,false,false,{tileMap:packTiles},()=>1).precisionDmg,1);
assert.equal(planStrikeDamage(rigger,{...riggerTarget,zFt:5},riggerWeapon,[rigger,riggerTarget],1,false,false,false,{tileMap:packTiles},()=>1).precisionDmg,0);

import {publishedPreciseWavesenseRange,publishedWavesenseRange,preciseWaterSenseReaches} from '../src/lib/rules/integration/impreciseWaterSense';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
for(const [name,range] of [['Sargassum Heap',60],['Doldrums Heap',120]] as const){
 const fight={...defenseEncounter(name),ambientLight:'dark' as const};
 const actor:Combatant={...initializeCombatants([],fight,[])[0],x:1,y:1,zFt:0,size:'Medium',spaceSquares:undefined,vision:'normal',actionsRemaining:3,conditions:[{name:'Blinded'}]};
 const target:Combatant={...guardTarget,id:'wave-target',x:3,y:1,zFt:0,size:'Medium',spaceSquares:undefined,conditions:[],skills:{...guardTarget.skills,stealth:0}};
 const wet=buildTileMap([{x:1,y:1,terrain:'water'},{x:2,y:1,terrain:'water'},{x:3,y:1,terrain:'water'}]);
 const dry=buildTileMap([{x:1,y:1,terrain:'water'},{x:3,y:1,terrain:'water'}]);
 assert.equal(publishedPreciseWavesenseRange(actor),range,name);
 assert.equal(publishedWavesenseRange(actor),undefined);
 assert.equal(publishedPreciseWavesenseRange({...actor,monsterSaveRoot:undefined}),undefined);
 assert.equal(publishedPreciseWavesenseRange({...actor,abilities:actor.abilities?.filter(a=>a.ruleSlug!=='wavesense')}),undefined);
 assert.equal(preciseWaterSenseReaches(actor,target,wet),true);
 assert.equal(preciseWaterSenseReaches(actor,target,dry),false);
 assert.equal(getTargetVisibilityState(actor,target,fight,wet,[],[]).state,'observed');
 assert.equal(getTargetVisibilityState(actor,target,fight,dry,[],[]).state,'hidden');
 const hidden:Combatant={...target,conditions:[{name:'Hidden',vsId:actor.id}]};
 assert.equal(getTargetVisibilityState(actor,hidden,fight,wet,[],[]).state,'hidden','Seek still required');
 const g={encounter:fight,tileMap:wet,strike:{...pounceG.strike,encounter:fight,tileMap:wet,turnOwnerId:actor.id,lightSources:[],darknessZones:[]}};
 assert.equal(packSeekCandidates(actor,[actor,hidden],g.strike)[0]?.precise,true);
 const seek=dispatchCombatAction(initialCombatantSnapshot([actor,hidden]),packSeekRequest('precise-wave-'+name,actor.id),0,g,{next:()=>0.99});
 assert.ok(seek.route.route==='resolver'&&seek.route.result.status==='completed',JSON.stringify(seek.route));
 assert.equal(seek.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 assert.ok(!seek.snapshot.state.find(c=>c.id===target.id)?.conditions.some(c=>c.name==='Hidden'&&c.vsId===actor.id));
}
console.log('Precise wavesense: Sargassum and Doldrums Heap, connected water, native Seek and targeting.');

 // Session 4's Warg owns the same ordinary ally-attack response used by the
 // shared reaction window. The trigger is an attack, not damage dealt.
{
 const warg={...defenseActor('Warg'),x:1,y:1,zFt:0,reactionAvailable:true};
 const ally={...defenseActor('Wolf'),id:'warg-ally',x:2,y:2,zFt:0};
 const attacker={...guardTarget,x:2,y:1,zFt:0};
 const jaws=avengingBiteWeapon(warg);
 assert.ok(jaws,'Warg source owns Avenging Bite');
 assert.equal(avengingBiteWeapon({...warg,monsterSaveRoot:undefined}),undefined);
 assert.equal(avengingBiteWeapon({...warg,abilities:warg.abilities?.filter(a=>a.name!=='Avenging Bite')}),undefined);
 const trigger:RuleEvent={id:'ally-attack',transactionId:'attack',type:'check.after',actorId:attacker.id,actionId:'basic:strike',targetIds:[ally.id],instance:{id:'attack',rootId:'attack',actorId:attacker.id,actionId:'basic:strike',mode:'ordinary'},data:{window:'ally-attacked'}};
 const state=[warg,ally,attacker];
 assert.equal(retaliationEligible(state,warg,attacker,ally,jaws,trigger),true,AVENGING_BITE);
 assert.equal(retaliationEligible(state,{...warg,reactionAvailable:false},attacker,ally,jaws,trigger),false);
 assert.equal(retaliationEligible(state,warg,{...attacker,x:6},ally,jaws,trigger),false);
 assert.equal(retaliationEligible(state,warg,attacker,warg,jaws,trigger),false);
 assert.equal(retaliationEligible(state,warg,attacker,ally,jaws,{...trigger,data:{window:'damage'}}),false);
}

 // A real published Bandit uses the ordinary Demoralize owner on its
 // actual Stealth initiative, without paying actions or changing MAP.
{
 const enc={...defenseEncounter('Bandit'),isAmbush:true};
 const bandit={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0};
 assert.equal(bandit.initiativeStatistic,'stealth');
 assert.ok(ownsOpeningDemoralize(bandit));
 assert.equal(ownsOpeningDemoralize({...bandit,abilities:bandit.abilities?.filter(a=>a.name!=="Bandit's Ambush")}),false);
 const target:Combatant={...guardTarget,x:2,y:1,zFt:0,conditions:[],languages:['common'],saves:{...guardTarget.saves,will:-10},immunities:[],traits:[]};
 const logs:{actorName:string;summary:string;detail:string}[]=[];
 let rolls=0;
 const after=settleOpeningDemoralize([bandit,target],packTiles,()=>{rolls++;return 20;},logs);
 assert.equal(rolls,1);
 assert.equal(after[0].actionsRemaining,bandit.actionsRemaining);
 assert.equal(after[0].attacksThisTurn,bandit.attacksThisTurn);
 assert.ok(after[0].demoralizedTargetIds?.includes(target.id));
 assert.ok(after[1].conditions.some(c=>c.name==='Frightened'&&c.value===2));
 assert.equal(logs.length,1);
 assert.deepEqual(settleOpeningDemoralize(after,packTiles,()=>{throw Error('Repeated Demoralize');},[]),after);
 const perception={...bandit,initiativeStatistic:'perception' as const};
 assert.deepEqual(settleOpeningDemoralize([perception,target],packTiles,()=>{throw Error('Wrong initiative statistic');},[]),[perception,target]);
}

 // All complete published Pack Attack clauses share the ordinary Strike
 // rider. Missing/duplicate acquisition and stale projections cannot grant it.
 for(const [name,formula] of [
  ['Guard Dog','1d4'],['Hyena','1d4'],['Kholo Pragmatist','1d4'],['Riding Dog','1d4'],
  ['Velociraptor','1d4'],['Wolf','1d4'],['Kholo Hunter','1d4'],['Warg','1d4'],
  ['Athamaru Hunter','1d8'],['Dire Wolf','1d6'],['Hell Hound','1d4'],['Hound Topiary','1d6'],
  ['Hyaenodon','1d6'],['Kholo Bonekeeper','1d4'],['Lion','1d4'],['Trollhound','1d6'],
  ['Werewolf','1d6'],['Kholo Sergeant','1d4'],['Witchwarg','1d6'],['Elananx','1d6'],
  ['Experienced Hound','2d6'],['Greater Hell Hound','1d8'],['Adlet','2d6'],
 ] as const){
  const owner=defenseActor(name);
  const ability=owner.abilities!.find(a=>a.name==='Pack Attack')!;
  const pack=(a:Combatant)=>monsterStrikeRiders(a).filter(r=>r.predicate==='pack');
  assert.deepEqual(pack(owner),[{formula,category:'ordinary',predicate:'pack'}],name);
  assert.deepEqual(pack({...owner,abilities:owner.abilities!.filter(a=>a!==ability),packAttackFormula:formula}),[],name+' removed');
  assert.deepEqual(pack({...owner,abilities:[...owner.abilities!,ability]}),[],name+' duplicated');
  assert.deepEqual(pack({...owner,monsterSaveRoot:{...owner.monsterSaveRoot!,revision:'stale'}}),[],name+' stale source');
 }
 {
  const warg={...defenseActor('Warg'),x:1,y:1,zFt:0};
  const prey={...guardTarget,x:2,y:1,zFt:0};
  const one={...defenseActor('Guard Dog'),id:'warg-pack-one',x:2,y:2,zFt:0};
  const two={...one,id:'warg-pack-two',x:3,y:1};
  const jaw=warg.weapons[0];
  const damage=(owner:Combatant,allies:Combatant[],critical=false)=>planStrikeDamage(owner,prey,jaw,[owner,prey,...allies],1,critical,false,false,{tileMap:packTiles},()=>1);
  const base=damage(warg,[one]),packed=damage(warg,[one,two]);
  assert.equal(packed.baseDmg-base.baseDmg,1);
  assert.equal(packed.precisionDmg,base.precisionDmg);
  assert.equal(damage(warg,[one,two],true).baseDmg-damage(warg,[one],true).baseDmg,2);
  const removed={...warg,abilities:warg.abilities!.filter(a=>a.name!=='Pack Attack')};
  assert.equal(damage(removed,[one,two]).baseDmg,base.baseDmg);
 }

// A shared interior converts the actual native Grab of either published
// creature. Its victim cannot block exterior movement or be targeted from
// outside, remains Slowed, follows the holder, and has explicit exit rules.
import {publishedSwallowWhole,planSwallowWhole,resolveSwallowWhole,containmentCheckpointIssue} from '../src/lib/rules/integration/publishedSwallowWhole';
import {releaseContainment,progressContainmentRescue,qualifiesContainmentRupture,containmentDamage,internalStrikeIssue,syncContainmentPositions} from '../src/lib/rules/integration/internalContainment';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {enemyEscapeRequest} from '../src/lib/rules/integration/enemyEscape';
import {containmentRequest,CUT_FREE} from '../src/lib/rules/integration/internalContainmentActions';
import {settleEscapeState} from '../src/lib/rules/integration/conditionRecoveryActions';
import {containmentGrant,containedById} from '../src/lib/rules/effects/internalContainment';
import {monsterGrabRequest} from '../src/lib/rules/integration/monsterGrab';
import {occupiedSquareKeys} from '../src/lib/rules/combat/gridGeometry';
import {checkCreatureLine} from '../src/lib/rules/combat/visibility';
import {reconcileAquaticBreath} from '../src/lib/rules/integration/aquaticBreath';
for(const name of ['Warg','Giant Moray Eel']){
 const scene={...defenseEncounter(name),id:'interior-'+name,gridWidth:8,gridHeight:8,terrainTiles:[]};
 const actor:Combatant={...defenseActor(name),x:3,y:3,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 const target:Combatant={...guardTarget,x:4,y:3,zFt:0,size:'Small',ac:10,currentHp:100,maxHp:100,aquaticBreathing:'air',saves:{fortitude:0,reflex:0,will:0},conditions:[]};
 const tileMap=buildTileMap([]),g={...pounceG,encounter:scene,tileMap,strike:{...pounceG.strike,encounter:scene,tileMap,turnOwnerId:actor.id}};
 const policy=publishedSwallowWhole(actor);
 assert.ok(policy,name);
 assert.equal(policy.rupture,name==='Warg'?9:12);
 assert.equal(publishedSwallowWhole({...actor,monsterSaveRoot:undefined}),undefined);
 const jaws=actor.weapons.find(w=>w.name==='Jaws')!;
 const start=initialCombatantSnapshot([actor,target]);
 const hit=dispatchCombatAction(start,strikeRequest('inside-hit',actor.id,target.id,jaws.id),0,g,{next:()=>.999});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed');
 const grabbed=dispatchCombatAction(hit.snapshot,monsterGrabRequest('inside-grab',actor.id,target.id),hit.snapshot.revision,g,{next:()=>.999});
 assert.ok(grabbed.route.route==='resolver'&&grabbed.route.result.status==='completed');
 const state=grabbed.snapshot.state;
 assert.ok(planSwallowWhole(state,actor.id,target.id,g.strike),name);
 const larger=state.map(c=>c.id===target.id?{...c,className:'Guardian',level:1,wornArmorCategory:'heavy' as const,feats:[{id:'feats:BrBDJxzIUFpmCG1V',publishedFeatSourceId:'feats:BrBDJxzIUFpmCG1V',name:'Larger Than Life (Guardian)',level:1,category:'Class' as const,summary:'',ruleStatus:'resolved' as const}]}:c);
 assert.equal(planSwallowWhole(larger,actor.id,target.id,g.strike),undefined,'heavy-armored Guardian counts as one size larger when swallowed');

 assert.equal(planSwallowWhole(state.map(c=>c.id===target.id?{...c,size:'Medium'}:c),actor.id,target.id,g.strike),undefined);
 const before=state[1].currentHp;
 const failed=resolveSwallowWhole(state,actor.id,target.id,g.strike,()=>1)!;
 assert.equal(failed.state[0].actionsRemaining,0);
 assert.equal(failed.state[0].attacksThisTurn,state[0].attacksThisTurn+1);
 assert.equal(failed.state[1].currentHp,before);
 assert.equal(containedById(failed.state[1]),undefined);
 const decision=decideEnemyAction(state[0],state,scene,tileMap,1,[],[],g,()=>0.5);
 assert.equal(decision.type,'swallow-whole',JSON.stringify(decision));
 const native=dispatchCombatAction(grabbed.snapshot,containmentRequest('inside-swallow',actor.id,target.id),grabbed.snapshot.revision,g,{next:()=>.999});
 assert.ok(native.route.route==='resolver'&&native.route.result.status==='completed',JSON.stringify(native.route.route==='resolver'?native.route.result.status==='rejected'?native.route.result.issues:native.route.result.status:native.route));
 assert.equal(native.snapshot.state[0].actionsRemaining,0);
 assert.equal(native.snapshot.state[0].attacksThisTurn,state[0].attacksThisTurn+1);
 assert.equal(containedById(native.snapshot.state[1]),actor.id);
 const escapeG={...g,strike:{...g.strike,turnOwnerId:target.id}};
 const escaping=dispatchCombatAction(native.snapshot,enemyEscapeRequest('native-interior-escape',target.id),native.snapshot.revision,escapeG,{next:()=>.999});
 assert.ok(escaping.route.route==='resolver'&&escaping.route.result.status==='completed',JSON.stringify(escaping.route.route==='resolver'?escaping.route.result.status==='rejected'?escaping.route.result.issues:escaping.route.result.status:escaping.route));
 assert.equal(containedById(escaping.snapshot.state[1]),undefined);
 const boundary=executeEndTurn(native.snapshot,endTurnRequest('swallowed-turn-end',target.id),{turnOwnerId:target.id,round:1,sizeGeometry:{encounter:scene,tileMap}},native.snapshot.revision,{next:()=>.999});
 assert.equal(boundary.snapshot.state.find(c=>c.id===target.id)?.currentHp,native.snapshot.state[1].currentHp-6-policy.damage.bonus);
 const result=resolveSwallowWhole(state,actor.id,target.id,g.strike,s=>s)!;
 assert.equal(result.state[0].actionsRemaining,0);
 assert.equal(result.state[0].attacksThisTurn,state[0].attacksThisTurn+1);
 const inside=result.state[1],holder=result.state[0];
 assert.equal(inside.currentHp,before-(6+policy.damage.bonus));
 assert.equal(containedById(inside),holder.id);
 assert.equal(inside.conditions.find(c=>c.name==='Slowed')?.value,1);
 assert.ok((inside.aquaticBreath?.remaining??0)>0);
 assert.equal(containmentCheckpointIssue(result.state),undefined);
 assert.equal(occupiedSquareKeys(inside).length,0);
 assert.equal(checkCreatureLine(holder,inside,tileMap).blocked,true);
 assert.equal(checkCreatureLine(inside,holder,tileMap).blocked,false);
 const dagger={...jaws,weaponCategory:'simple' as const,traits:[],equipmentSourceId:'equipment:rQWaJhI5Bko5x14Z'};
 const sword={...dagger,equipmentSourceId:'equipment:LJdbVTOZog39EEbi'};
 assert.equal(internalStrikeIssue(inside,holder,dagger),undefined);
 assert.ok(internalStrikeIssue(inside,holder,sword));
 assert.equal(containmentDamage(inside,()=>1)?.amount,1+policy.damage.bonus);
 const carried=syncContainmentPositions(result.state.map(c=>c.id===holder.id?{...c,x:5}:c));
 assert.equal(carried[1].x,5);
 const forged=carried.map(c=>c.id===inside.id?{...c,conditions:c.conditions.map(k=>k.internalContainment?{...k,internalContainment:{...k.internalContainment,rupture:1}}:k)}:c);
 assert.ok(containmentCheckpointIssue(forged));
 assert.equal(qualifiesContainmentRupture(carried,inside.id,holder.id,[{type:'piercing',amount:policy.rupture-1},{type:'fire',amount:5}]),false);
 assert.equal(qualifiesContainmentRupture(carried,inside.id,holder.id,[{type:'piercing',amount:policy.rupture}]),true);
 const selected=containmentGrant(carried[1])!;
 assert.equal(containedById(settleEscapeState(carried,inside.id,selected,'failure',g)[1]),holder.id);
 assert.equal(settleEscapeState(carried,inside.id,selected,'criticalFailure',g)[1].escapeLockedThisTurn,true);
 assert.equal(containedById(settleEscapeState(carried,inside.id,selected,'success',g)[1]),undefined);
 const cut={...jaws,id:'interior-cut',name:'Interior cut',weaponCategory:'unarmed' as const,traits:['unarmed'],attackEffects:undefined,damageComponents:undefined,attackBonus:100,damageType:'piercing' as const,damageBonus:policy.rupture};
 const cuttingState=carried.map(c=>c.id===inside.id?{...c,actionsRemaining:2,attacksThisTurn:0,weapons:[cut]}:c);
 const cutG={...g,strike:{...g.strike,turnOwnerId:inside.id}};
 const cutSnap=initialCombatantSnapshot(cuttingState);
 const cutResult=dispatchCombatAction(cutSnap,strikeRequest('cut-interior',inside.id,holder.id,cut.id),0,cutG,{next:()=>.999});
 assert.ok(cutResult.route.route==='resolver'&&cutResult.route.result.status==='completed',JSON.stringify(cutResult.route));
 assert.equal(containedById(cutResult.snapshot.state.find(c=>c.id===inside.id)!),undefined,'native rupture release');
 // The shared spell settlement must use the same post-defense threshold as a Strike.
 const spellCut=(packets:{type:string;amount:number}[],actors=carried,originId=inside.id)=>settleSaveOutcome(actors,{packets,conditions:[],persistent:[]},{originId,targetId:holder.id,turnOwnerId:originId,fallbackDamageType:'slashing',criticalDamage:false,magical:true,spell:true,containmentGeometry:g},()=>1).state;
 const stillInside=(actors:Combatant[])=>containedById(actors.find(c=>c.id===inside.id)!);
 assert.equal(stillInside(spellCut([{type:'slashing',amount:policy.rupture-1},{type:'fire',amount:10}])),holder.id);
 assert.equal(stillInside(spellCut([{type:'slashing',amount:policy.rupture}])),undefined);
 assert.equal(stillInside(spellCut([{type:'slashing',amount:policy.rupture}],carried.map(c=>c.id===holder.id?{...c,resistances:[{type:'slashing',value:1}]}:c))),holder.id);
 const outside={...target,id:'outside-spellcaster',x:1,y:1};
 assert.equal(stillInside(spellCut([{type:'slashing',amount:policy.rupture}], [...carried,outside],outside.id)),holder.id);
 // A real native paid spell attack from inside, with a deterministic critical hit.
 const [wizard]=initializeCombatants(createStarterRoster(2).filter(p=>p.id==='iconic-ezren'),scene,[]).filter(c=>c.side==='pc');
 const spell=resolveSpellEntry('Telekinetic Projectile',0,'arcane',2);
 const caster:Combatant={...inside,spellcasters:wizard.spellcasters!.map(sc=>({...sc,spells:[spell]})),level:2,actionsRemaining:2,attacksThisTurn:0,heroPoints:0};
 const option=buildCastOptions(caster).find(o=>o.usable&&o.spell.name===spell.name)!;
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,programChoice:'slashing'};
 const nativeSpellState=initialCombatantSnapshot(carried.map(c=>c.id===inside.id?caster:{...c,ac:10}));
 const cast=executeCompiledEffectSpell(nativeSpellState,compiledEffectSpellRequest('interior-spell',selection,holder.id),0,cutG.strike,{next:()=>.999});
 assert.equal(cast.status,'completed',JSON.stringify(cast).slice(0,500));
 assert.equal(cast.snapshot.state.find(c=>c.id===inside.id)?.actionsRemaining,0);
 assert.equal(containedById(cast.snapshot.state.find(c=>c.id===inside.id)!),undefined,'native paid spell rupture');
 const released=releaseContainment(carried,inside.id,g,'rupture')!;
 assert.ok(released[1].x!==released[0].x||released[1].y!==released[0].y);
 assert.ok(!released[1].conditions.some(c=>c.internalContainment||c.name==='Slowed'));
 assert.equal(reconcileAquaticBreath(released[1],tileMap).aquaticBreath,undefined);
 const rescuer:Combatant={...target,id:'inside-rescuer',x:5,y:4};
 let corpse=[...carried.map(c=>c.id===holder.id?{...c,defeated:true,currentHp:0}:c),rescuer];
 const rescueG={...g,strike:{...g.strike,turnOwnerId:rescuer.id}};
 const armed={...rescuer,actionsRemaining:3,weapons:[{...cut,id:'rescue-blade',weaponCategory:'martial' as const,traits:[],damageType:'slashing' as const}],heldWeaponHands:{'rescue-blade':1}};
 let rescueSnap=initialCombatantSnapshot(corpse.map(c=>c.id===rescuer.id?armed:c));
 for(let i=0;i<3;i++){
  const rescued=dispatchCombatAction(rescueSnap,containmentRequest('paid-rescue-'+i,rescuer.id,inside.id,CUT_FREE),rescueSnap.revision,rescueG,{next:()=>{throw Error('Unexpected rescue roll');}});
  assert.ok(rescued.route.route==='resolver'&&rescued.route.result.status==='completed',JSON.stringify(rescued.route.route==='resolver'?rescued.route.result.status==='rejected'?rescued.route.result.issues:rescued.route.result.status:rescued.route));
  rescueSnap=rescued.snapshot;
  assert.equal(rescueSnap.state.find(c=>c.id===rescuer.id)?.actionsRemaining,2-i);
 }
 assert.equal(containedById(rescueSnap.state.find(c=>c.id===inside.id)!),undefined);
 for(let i=0;i<2;i++){corpse=progressContainmentRescue(corpse,inside.id,rescuer.id,g)!;assert.ok(containmentGrant(corpse[1]));}
 corpse=progressContainmentRescue(corpse,inside.id,rescuer.id,g)!;
 assert.equal(containmentGrant(corpse[1]),undefined);
}
console.log('Warg and Moray source-owned internal containment check, immediate damage, oxygen, isolated targeting, position, rupture and rescue kernels passed.');

// A source-owned shallow soil layer, not an assumed healing-on-damage passive.
import {checkState} from '../src/lib/rules/integration/encounterCheckpointState';
import {RAW_FOUNDRY_RAID_ENCOUNTER} from '../src/data/campaigns/starstone/sessionThreeEncounterPart01';
import {burrowRequest,burrowDestinations,undergroundFastHealing} from '../src/lib/rules/integration/burrowMovement';
import {ownedMonsterBurrowSpeed} from '../src/lib/rules/integration/publishedMonsterSpeeds';
import {projectConditionRecurringHealing} from '../src/lib/rules/integration/conditionRecurringHealing';
{
 const enc={...RAW_FOUNDRY_RAID_ENCOUNTER,gridWidth:8,gridHeight:8,terrainTiles:[],ambientLight:'bright' as const};
 const scamp=initializeCombatants([],RAW_FOUNDRY_RAID_ENCOUNTER,[]).find(c=>c.sourceEnemyId==='s3-foundry-earth-scamp')!;
 const a:Combatant={...scamp,x:3,y:3,zFt:0,actionsRemaining:1,currentHp:10,maxHp:20};
 const t:Combatant={...guardTarget,x:7,y:7,zFt:0,conditions:[],reactionAvailable:false};
 const tileMap=buildTileMap([{x:4,y:3,terrain:'open',floorMaterial:'stone'}]);
 const g={...pounceG,encounter:enc,tileMap,strike:{...pounceG.strike,encounter:enc,tileMap,turnOwnerId:a.id}};
 assert.equal(ownedMonsterBurrowSpeed(a),20);
 assert.equal(undergroundFastHealing(a),2);
 assert.equal(undergroundFastHealing({...a,monsterSaveRoot:undefined}),undefined);
 assert.equal(projectConditionRecurringHealing([a,t],[a.id],'before-duration').length,0);
 assert.ok(!burrowDestinations([a,t],a,g).some(d=>d.x===4&&d.y===3));
 const soilMap=buildTileMap([{x:4,y:4,terrain:'difficult',floorMaterial:'earth'}]);
 const soilG={...g,tileMap:soilMap,strike:{...g.strike,tileMap:soilMap}};
 const diagonal=burrowDestinations([a,t],a,soilG);
 assert.equal(diagonal.find(d=>d.x===4&&d.y===4)?.cost,10);
 assert.equal(diagonal.find(d=>d.x===5&&d.y===5)?.cost,20);
 assert.ok(!diagonal.some(d=>d.x===6&&d.y===6));
 // Stone on one corner of a diagonal cannot be tunneled through.
 assert.notEqual(burrowDestinations([a,t],a,g).find(d=>d.x===4&&d.y===4)?.cost,10);
 const diagonalRun=dispatchCombatAction(initialCombatantSnapshot([a,t]),burrowRequest('burrow-diagonal',a.id,5,5,false),0,soilG,{next:()=>.99});
 assert.equal(diagonalRun.snapshot.state[0].x,5);
 assert.equal(diagonalRun.snapshot.state[0].y,5);
 assert.equal(diagonalRun.snapshot.state[0].actionsRemaining,0);

 // A normal available reaction is not a Reactive Strike. Adjacent
 // opponents without that grant must not disable ordinary Burrow.
 const nearby:Combatant={...t,x:3,y:2,side:'pc',className:undefined,feats:[],hasReactiveStrike:false,reactionAvailable:true,weapons:[a.weapons.find(w=>!w.isRanged)!],heldWeaponHands:undefined};
 const nearStart=initialCombatantSnapshot([a,nearby]);
 const nearCast=dispatchCombatAction(nearStart,burrowRequest('earth-burrow-nearby',a.id,3,3,false),0,g,{next:()=>.99});
 assert.equal(nearCast.snapshot.state[0].burrowDepthFt,5);
 const sword={id:'reactive-sword',name:'Sword',group:'sword',attackBonus:40,damageDice:1,damageDie:6,damageBonus:0,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as Combatant['weapons'][number];
 const threat={...nearby,weapons:[sword],hasReactiveStrike:true,sourceCharacterId:undefined};
 const windowGeometry={...g,strike:{...g.strike,defensiveWindows:true,outcomeWindows:true}};
 for(const [accept,hp] of [[false,18],[true,18],[true,1]] as const){
  const mover={...a,currentHp:hp};
  assert.ok(burrowDestinations([mover,threat],mover,windowGeometry).length);
  const req=burrowRequest('scamp-departure-'+accept+'-'+hp,mover.id,3,3,false);
  let result=dispatchCombatAction(initialCombatantSnapshot([mover,threat]),req,0,windowGeometry,{next:()=>.99});
  let offered=false;
  for(let n=0;result.snapshot.pending&&n<8;n++){
   const pending=result.snapshot.pending,choice=pending.choices.find(c=>c.reactorId===threat.id&&c.actionId==='reaction:reactive-strike');
   if(choice)offered=true;
   result=resumeCombatAction(JSON.parse(JSON.stringify(result.snapshot)),{id:req.id+':decision:'+n,transactionId:req.id,windowId:pending.windowId,choiceId:accept&&choice?choice.id:null},result.snapshot.revision,windowGeometry,{next:()=>.99});
  }
  assert.ok(offered);
  assert.ok(result.route.route==='resolver'&&result.route.result.status===(hp===1?'disrupted':'completed'),JSON.stringify(result.route).slice(0,500));
  assert.equal(result.snapshot.state[0].actionsRemaining,0);
  assert.equal(result.snapshot.state[0].burrowDepthFt,hp===1?undefined:5);
  assert.equal(result.snapshot.state[1].reactionAvailable,!accept);
  assert.equal(result.snapshot.state[0].currentHp,hp===1?0:hp-(accept?12:0));
 }
 const decision=decideEnemyAction(a,[a,t],enc,tileMap,1,[],[],g,()=>.5);
 assert.equal(decision.type,'burrow');
 const start=initialCombatantSnapshot([a,t]);
 const submerged=dispatchCombatAction(start,burrowRequest('earth-burrow',a.id,3,3,false),0,g,{next:()=>.99});
 assert.ok(submerged.route.route==='resolver'&&submerged.route.result.status==='completed',JSON.stringify(submerged.route.route==='resolver'?submerged.route.result.status==='rejected'?submerged.route.result.issues:submerged.route.result.status:submerged.route));
 const restored=JSON.parse(JSON.stringify(submerged.snapshot.state));
 const roots=new Map([[a.id,a.monsterSaveRoot!]]);
 assert.doesNotThrow(()=>checkState(restored,roots));
 assert.throws(()=>checkState(restored.map((c:Combatant)=>c.id===a.id?{...c,burrowDepthFt:50}:c),roots));
 const below=submerged.snapshot.state[0];
 assert.equal(below.actionsRemaining,0);
 assert.equal(below.burrowDepthFt,5);
 assert.equal(occupiedSquareKeys(below).length,0);
 assert.ok(checkCreatureLine(t,below,tileMap).blocked);
 const advance=executeEndTurn(submerged.snapshot,endTurnRequest('scamp-before-next-turn',t.id),{turnOwnerId:t.id,round:1,sizeGeometry:{encounter:enc,tileMap}},submerged.snapshot.revision,{next:()=>.5});
 const healed=advance.snapshot.state[0];
 assert.equal(healed.currentHp,12);
 assert.equal(healed.burrowDepthFt,5);
 const surface=dispatchCombatAction(advance.snapshot,burrowRequest('earth-surface',a.id,3,3,true),advance.snapshot.revision,g,{next:()=>.99});
 assert.ok(surface.route.route==='resolver'&&surface.route.result.status==='completed',JSON.stringify(surface.route.route==='resolver'?surface.route.result.status==='rejected'?surface.route.result.issues:surface.route.result.status:surface.route));
 assert.equal(surface.snapshot.state[0].burrowDepthFt,undefined);
 assert.equal(surface.snapshot.state[0].actionsRemaining,2);
 assert.equal(projectConditionRecurringHealing(surface.snapshot.state,[a.id],'before-duration').length,0);
}
console.log('Earth Scamp: source-owned soil burrow, underground isolation, native start healing and paid surfacing passed.');

import {publishedEnemyGreenlight} from '../src/lib/rules/integration/enemyPublishedGreenlight';
for(const [enc,id] of [[BONDED_YARD_ENCOUNTER,'s3-bonded-crew-1'],[RAW_FOUNDRY_RAID_ENCOUNTER,'s3-foundry-earth-scamp']] as const){
 const enemy=enc.enemies.find(e=>e.id===id)!;
 const actor=initializeCombatants([],enc,[]).find(a=>a.sourceEnemyId===id)!;
 const evidence=publishedEnemyGreenlight(enemy,actor,enc);
 assert.ok(evidence.some(e=>e.domain==='movement'&&e.type==='burrow'&&e.value===20),id+' native burrow '+JSON.stringify(evidence));
 assert.ok(evidence.some(e=>e.domain==='senses'&&e.type==='tremorsense'),id+' native tremorsense '+JSON.stringify(evidence));
 const unowned=publishedEnemyGreenlight(enemy,{...actor,monsterSaveRoot:undefined,senseRanges:undefined},enc);
 assert.ok(!unowned.some(e=>e.domain==='movement'&&e.type==='burrow'||e.domain==='senses'&&e.type==='tremorsense'));
}
