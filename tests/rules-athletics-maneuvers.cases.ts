import {resolveAthleticsDefenseDC} from '../src/lib/rules/combat/statistics';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {athleticsTargetSizeAllowed,settleOrdinaryGrapple,heldByGrappler,tripOutcome} from '../src/lib/rules/combat/athleticsManeuvers';
import {reconcileReachBoundConditions} from '../src/lib/rules/combat/conditionState';
import {holdPolicy,pronePolicy} from '../src/lib/rules/integration/strikeFollowupDefinitions';
const base={id:'grappler',name:'Grappler',side:'pc',level:5,size:'Medium',x:1,y:1,zFt:0,currentHp:30,maxHp:30,tempHp:0,freeHands:2,conditions:[],weapons:[],skillRanks:{athletics:4},feats:[]} as unknown as Combatant;
const target={...base,id:'target',side:'enemy' as const,size:'Large' as const,x:2};
assert.equal(athleticsTargetSizeAllowed(base,target),true);
assert.equal(athleticsTargetSizeAllowed(base,{size:'Huge'}),false);
const titan={...base,feats:[classifyImportedFeat('Titan Wrestler','Skill',1)]};
assert.equal(athleticsTargetSizeAllowed(titan,{size:'Huge'}),true);
assert.equal(athleticsTargetSizeAllowed(titan,{size:'Gargantuan'}),false);
assert.equal(athleticsTargetSizeAllowed({...titan,level:15,skillRanks:{athletics:8}},{size:'Gargantuan'}),true);
const wrestlerRoot=classifyImportedFeat('Wrestler Dedication','Archetype',2);
const wrestlerChild={...classifyImportedFeat('Titan Wrestler','Feature',2),slot:'Granted by Wrestler Dedication'};
const wrestler={...base,feats:[wrestlerRoot,wrestlerChild]};
assert.equal(athleticsTargetSizeAllowed({...wrestler,feats:[wrestlerChild]},{size:'Huge'}),false);
assert.equal(athleticsTargetSizeAllowed({...wrestler,side:'enemy'},{size:'Huge'}),false);
assert.equal(wrestlerRoot.publishedFeatSourceId,'feats:5npovgLMUlvtot2J');
assert.equal(athleticsTargetSizeAllowed(wrestler,{size:'Huge'}),true);
assert.equal(athleticsTargetSizeAllowed({...wrestler,feats:[{...wrestlerRoot,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]},{size:'Huge'}),false);
assert.equal(athleticsTargetSizeAllowed({...wrestler,level:1},{size:'Huge'}),false);
const unrelated={name:'Grabbed' as const,sourceId:'another-grappler',durationRounds:2};
const withOther={...target,conditions:[unrelated]};
const first=settleOrdinaryGrapple([base,withOther],base.id,target.id,'success',5,true);
assert.equal(heldByGrappler(first[1],base.id)[0].name,holdPolicy.success);
assert.equal(heldByGrappler(first[1],base.id)[0].combatGrabHold,true);
const upgraded=settleOrdinaryGrapple(first,base.id,target.id,'criticalSuccess',5,true);
assert.equal(heldByGrappler(upgraded[1],base.id).length,1);
assert.equal(heldByGrappler(upgraded[1],base.id)[0].name,holdPolicy.criticalSuccess);
assert.equal(heldByGrappler(upgraded[1],base.id)[0].durationRounds,holdPolicy.holdRounds);
const released=settleOrdinaryGrapple(upgraded,base.id,target.id,'failure',5,true);
assert.equal(heldByGrappler(released[1],base.id).length,0);
assert.deepEqual(released[1].conditions,[unrelated]);
const counter=settleOrdinaryGrapple(upgraded,base.id,target.id,'criticalFailure',5,true);
assert.equal(heldByGrappler(counter[1],base.id).length,0);
assert.ok(counter[0].conditions.some(c=>c.name==='Prone'));
assert.equal(tripOutcome('criticalSuccess').damageDie,pronePolicy.criticalDamageDie);
assert.equal(tripOutcome('criticalFailure').self[0].name,pronePolicy.criticalFailureSelf);
const simpleHold=settleOrdinaryGrapple([base,target],base.id,target.id,'success',5,true);
const reconciled=reconcileReachBoundConditions(simpleHold);
assert.equal(reconciled[0].combatGrabHands,1);
assert.equal(reconciled[0].freeHands,1);
const lost=reconcileReachBoundConditions(settleOrdinaryGrapple(reconciled,base.id,target.id,'failure',5,true));
assert.equal(lost[0].combatGrabHands,0);
assert.equal(lost[0].freeHands,2);

import {classFeatCrushingGrabDamage} from '../src/lib/rules/combat/classFeatPassives';
import {ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import type {CombatEncounterData} from '../src/types/pf2e';
const player={...base,skills:{athletics:12},attacksThisTurn:0,actionsRemaining:3,heroPoints:0,reactionAvailable:false,immunities:[],resistances:[],weaknesses:[],vision:'normal' as const};
const enemy={...target,saves:{fortitude:8,reflex:8,will:8},actionsRemaining:3,heroPoints:0,reactionAvailable:false,attacksThisTurn:0,immunities:[],resistances:[],weaknesses:[],vision:'normal' as const};
const defender={...enemy,side:'pc' as const,feats:[wrestlerRoot]};
assert.equal(resolveAthleticsDefenseDC(defender,'fortitude'),resolveAthleticsDefenseDC({...defender,feats:[]},'fortitude')+2);
assert.equal(resolveAthleticsDefenseDC(defender,'reflex'),resolveAthleticsDefenseDC({...defender,feats:[]},'reflex'));
const arena={id:'athletics-arena',gridWidth:10,gridHeight:10,ambientLight:'bright',terrainTiles:[]} as unknown as CombatEncounterData;
const tileMap=new Map();const geom={encounter:arena,tileMap,strike:{encounter:arena,tileMap,round:1,turnOwnerId:player.id,lightSources:[],darknessZones:[],defensiveWindows:true,outcomeWindows:true}};
const initial=initialCombatantSnapshot([player,enemy]);
const native=dispatchCombatAction(initial,ordinaryAthleticsRequest('native-grapple',player.id,enemy.id,'grapple'),0,geom,{next:()=>.45});
assert.equal(native.route.route,'resolver');
assert.equal(native.snapshot.state[0].actionsRemaining,2);
assert.equal(native.snapshot.state[0].attacksThisTurn,1);
assert.equal(heldByGrappler(native.snapshot.state[1],player.id)[0]?.name,'Grabbed');
const monk={...player,className:'Monk',playerAttributes:{str:3,dex:0,con:0,int:0,wis:0,cha:0},feats:[classifyImportedFeat('Crushing Grab','Class',2)]};
for(const crush of ['lethal','nonlethal'] as const){
 const crushed=dispatchCombatAction(initialCombatantSnapshot([monk,enemy]),ordinaryAthleticsRequest('crush:'+crush,monk.id,enemy.id,'grapple',false,undefined,crush),0,geom,{next:()=>.45});
 assert.equal(crushed.snapshot.state[0].actionsRemaining,2,JSON.stringify(crushed.route));
 assert.equal(crushed.snapshot.state[0].attacksThisTurn,1);
 assert.equal(crushed.snapshot.state[1].currentHp,enemy.currentHp-3);
 assert.equal(heldByGrappler(crushed.snapshot.state[1],monk.id)[0]?.name,'Grabbed');
}
assert.equal(classFeatCrushingGrabDamage(monk,'criticalSuccess','lethal'),3);
assert.equal(classFeatCrushingGrabDamage(monk,'failure','lethal'),0);
assert.equal(classFeatCrushingGrabDamage(monk,'success'),0);
assert.equal(classFeatCrushingGrabDamage({...monk,feats:[]},'success','lethal'),0);
const rejected=dispatchCombatAction(initial,ordinaryAthleticsRequest('unowned-crush',player.id,enemy.id,'grapple',false,undefined,'lethal'),0,geom,{next:()=>.45});
assert.equal(rejected.snapshot.state[0].actionsRemaining,3);
const retry=dispatchCombatAction(native.snapshot,ordinaryAthleticsRequest('native-grapple-retry',player.id,enemy.id,'grapple'),native.snapshot.revision,geom,{next:()=>0});
assert.equal(retry.snapshot.state[0].attacksThisTurn,2);
assert.equal(heldByGrappler(retry.snapshot.state[1],player.id).length,0);
const tripped=dispatchCombatAction(initial,ordinaryAthleticsRequest('native-trip',player.id,enemy.id,'trip'),0,geom,{next:()=>.45});
assert.equal(tripped.snapshot.state[1].conditions.some(c=>c.name==='Prone'),true);

import {settleEscapeConditions} from '../src/lib/rules/integration/conditionRecoveryActions';
import {consumeFeintAttackEffects,feintAttackOffGuard} from '../src/lib/rules/integration/feintAttackEffects';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
const acrobatRoot=classifyImportedFeat('Acrobat Dedication','Archetype',2);
const contortionist=classifyImportedFeat('Contortionist','Archetype',4);
const grabbed={name:'Grabbed' as const,sourceId:target.id};
const acrobat={...base,feats:[acrobatRoot,contortionist],conditions:[grabbed]};
const escaped=settleEscapeConditions(acrobat,grabbed,'success',{skill:'acrobatics',creatureId:target.id});
assert.equal(feintAttackOffGuard(target,escaped,true),true);
assert.equal(feintAttackOffGuard(target,escaped,false),true);
assert.equal(feintAttackOffGuard({...target,id:'other'},escaped,true),false);
assert.equal(feintAttackOffGuard(target,consumeFeintAttackEffects(escaped,'other',true),true),true);
assert.equal(feintAttackOffGuard(target,consumeFeintAttackEffects(escaped,target.id,true),true),false);
const boundary={kind:'turn' as const,actorId:acrobat.id,boundary:'end' as const};
const once=advanceScopedEffects(escaped.sourceScopedEffects!,boundary).active;
assert.equal(feintAttackOffGuard(target,{...escaped,sourceScopedEffects:once},true),true);
assert.equal(feintAttackOffGuard(target,{...escaped,sourceScopedEffects:advanceScopedEffects(once,boundary).active},true),false);
for(const [degree,skill,id] of [['success','athletics',target.id],['failure','acrobatics',target.id],['success','acrobatics','other']] as const){
 assert.equal(feintAttackOffGuard(target,settleEscapeConditions(acrobat,grabbed,degree,{skill,creatureId:id}),true),false);
}
assert.equal(feintAttackOffGuard(target,settleEscapeConditions({...acrobat,feats:[contortionist]},grabbed,'success',{skill:'acrobatics',creatureId:target.id}),true),false);

// Staff Acrobat's hand waiver is not a weapon trait, and Bullying Staff
// extends only the two specified maneuvers.
{
 const root=classifyImportedFeat('Staff Acrobat Dedication','Archetype',2);
 const follow=classifyImportedFeat('Bullying Staff','Archetype',4);
 const staff:import('../src/types/pf2e').WeaponAttack={id:'staff',name:'Staff',group:'club',equipmentSourceId:'equipment:FVjTuBCIefAgloUU',weaponCategory:'simple',handsRequired:1,attackHands:1,isRanged:false,traits:[],reachFt:5,reload:0,potency:0,attackBonus:8,damageDice:1,damageDie:4,damageBonus:2,damageType:'bludgeoning',propertyRunes:[]};
 const pc:Combatant={...player,level:4,feats:[root,follow],weapons:[staff],heldWeaponHands:{staff:2},shieldHeld:false,freeHands:0};
 assert.equal(athleticsTargetSizeAllowed(pc,{size:'Huge'},'trip'),true);
 assert.equal(athleticsTargetSizeAllowed(pc,{size:'Huge'},'shove'),true);
 assert.equal(athleticsTargetSizeAllowed(pc,{size:'Huge'},'grapple'),false);
 const master:Combatant={...pc,level:5,className:'Fighter',playerFighterWeaponGroup:'club'};
 assert.equal(athleticsTargetSizeAllowed(master,{size:'Gargantuan'},'trip'),true);
 assert.equal(athleticsTargetSizeAllowed(master,{size:'Gargantuan'},'shove'),true);
 assert.equal(athleticsTargetSizeAllowed(master,{size:'Gargantuan'},'grapple'),false);
 assert.equal(athleticsTargetSizeAllowed({...master,playerFighterWeaponGroup:'sword'},{size:'Gargantuan'},'trip'),false);
 assert.equal(athleticsTargetSizeAllowed({...pc,attackProfRank:6},{size:'Gargantuan'},'trip'),false);
 assert.equal(athleticsTargetSizeAllowed({...master,heldWeaponHands:{}},{size:'Gargantuan'},'trip'),false);
 assert.equal(athleticsTargetSizeAllowed({...pc,feats:[follow]},{size:'Huge'},'trip'),false);
 assert.equal(athleticsTargetSizeAllowed({...pc,heldWeaponHands:{}},{size:'Huge'},'trip'),false);
 const run=dispatchCombatAction(initialCombatantSnapshot([pc,enemy]),ordinaryAthleticsRequest('staff-trip',pc.id,enemy.id,'trip'),0,geom,{next:()=>.45}).snapshot;
 assert.equal(run.state[0].actionsRemaining,2);
 assert.equal(run.state[0].attacksThisTurn,1);
 assert.ok(run.state[1].conditions.some(c=>c.name==='Prone'));
 assert.deepEqual(run.state[0].heldWeaponHands,pc.heldWeaponHands);
 const denied=dispatchCombatAction(initialCombatantSnapshot([{...pc,feats:[]},enemy]),ordinaryAthleticsRequest('staff-trip-denied',pc.id,enemy.id,'trip'),0,geom,{next:()=>.45}).snapshot;
 assert.equal(denied.revision,0);
}

// Punishing Shove shares the existing paid board Shove and damage owner.
import {classFeatPunishingShoveDamage} from '../src/lib/rules/combat/classFeatPassives';
import {executeBoardShove} from '../src/components/executeBoardShove';
{
 const feat=classifyImportedFeat('Punishing Shove','Class',1);
 const guardian:Combatant={...player,className:'Guardian',playerAttributes:{str:3,dex:0,con:0,int:0,wis:0,cha:0},skillRanks:{athletics:2},feats:[feat]};
 assert.equal(classFeatPunishingShoveDamage(guardian,'success'),3);
 assert.equal(classFeatPunishingShoveDamage(guardian,'criticalSuccess'),6);
 assert.equal(classFeatPunishingShoveDamage({...guardian,skillRanks:{athletics:4}},'success'),5);
 assert.equal(classFeatPunishingShoveDamage({...guardian,skillRanks:{athletics:6}},'success'),9);
 assert.equal(classFeatPunishingShoveDamage({...guardian,skillRanks:{athletics:8}},'criticalSuccess'),30);
 assert.equal(classFeatPunishingShoveDamage(guardian,'failure'),0);
 assert.equal(classFeatPunishingShoveDamage({...guardian,feats:[]},'success'),0);
 assert.equal(classFeatPunishingShoveDamage({...guardian,feats:[{...feat,publishedFeatSourceId:'feats:forged'}]},'success'),0);
 assert.equal(classFeatPunishingShoveDamage({...guardian,skillRanks:{athletics:0}},'success'),0);
 // A wall/map edge stops movement, not the successful check's damage rider.
 const packets:unknown[][]=[];
 const ports={combatants:[guardian,enemy],encounter:{...arena,gridWidth:3},tileMap,encounterLevel:1,
  applyDamageToCombatant:(...args:unknown[])=>packets.push(args),setAdjNote:()=>{},setShowAdjudicate:()=>{},triggerUnitSlide:()=>{},setCombatants:()=>{},boardStrikeGeometry:()=>({})} as unknown as Parameters<typeof executeBoardShove>[0];
 const result=executeBoardShove(ports,guardian,enemy,'success',20,10);
 assert.match(result.extraNote,/Blocked from moving/);
 assert.deepEqual(packets,[[enemy.id,3,'bludgeoning',false,'Punishing Shove',{attackerId:guardian.id}]]);
 // The native paid Shove applies the same damage, including critical scaling.
 for(const [random,damage] of [[.45,3],[.99,6]] as const){
  const run=dispatchCombatAction(initialCombatantSnapshot([guardian,enemy]),ordinaryAthleticsRequest('native-punishing:'+damage,guardian.id,enemy.id,'shove'),0,geom,{next:()=>random});
  assert.equal(run.route.route,'resolver');
  assert.equal(run.snapshot.state[0].actionsRemaining,2);
  assert.equal(run.snapshot.state[0].attacksThisTurn,1);
  assert.equal(run.snapshot.state[1].currentHp,enemy.currentHp-damage);
 }
 const noFeat=dispatchCombatAction(initialCombatantSnapshot([{...guardian,feats:[]},enemy]),ordinaryAthleticsRequest('native-no-punishing',guardian.id,enemy.id,'shove'),0,geom,{next:()=>.45});
 assert.equal(noFeat.snapshot.state[1].currentHp,enemy.currentHp);

}

// Heavy armor changes only the effective size comparison for maneuvers.
import {maneuverSizeRank} from '../src/lib/rules/combat/athleticsManeuvers';
{
 const feat={id:'feats:BrBDJxzIUFpmCG1V',name:'Larger Than Life (Guardian)',summary:'',ruleStatus:'custom' as const,category:'Class' as const,level:1,publishedFeatSourceId:'feats:BrBDJxzIUFpmCG1V'};
 const guardian:Combatant={...player,className:'Guardian',wornArmorCategory:'heavy',feats:[feat]};
 for(const action of ['trip','grapple','shove','disarm','reposition']){
  assert.equal(athleticsTargetSizeAllowed(guardian,{size:'Huge'},action),true);
  assert.equal(athleticsTargetSizeAllowed({...player,size:'Small'},guardian,action),false);
  assert.equal(athleticsTargetSizeAllowed({...guardian,wornArmorCategory:'medium'},{size:'Huge'},action),false);
 }
 assert.equal(maneuverSizeRank(guardian,'escape'),2);
 assert.equal(maneuverSizeRank(guardian,'swallow-whole'),3);
 assert.equal(maneuverSizeRank({...guardian,wornArmorCategory:'medium'},'swallow-whole'),2);
 assert.equal(guardian.size,'Medium');
 const huge={...enemy,size:'Huge' as const,weapons:[{id:'large-staff',name:'Staff',group:'club',weaponCategory:'simple',handsRequired:1,attackHands:1,isRanged:false,traits:[],reachFt:5,reload:0,potency:0,attackBonus:8,damageDice:1,damageDie:4,damageBonus:2,damageType:'bludgeoning',propertyRunes:[]} satisfies import('../src/types/pf2e').WeaponAttack]};
 const denied=dispatchCombatAction(initialCombatantSnapshot([{...guardian,feats:[]},huge]),ordinaryAthleticsRequest('large-disarm-denied',guardian.id,huge.id,'disarm'),0,geom,{next:()=>.5});
 assert.equal(denied.snapshot.revision,0);
 const allowed=dispatchCombatAction(initialCombatantSnapshot([guardian,huge]),ordinaryAthleticsRequest('large-disarm',guardian.id,huge.id,'disarm'),0,geom,{next:()=>.5});
 assert.equal(allowed.snapshot.state[0].actionsRemaining,2);

 assert.equal(athleticsTargetSizeAllowed({...guardian,feats:[]},{size:'Huge'},'trip'),false);
 assert.equal(athleticsTargetSizeAllowed({...guardian,feats:[{...feat,publishedFeatSourceId:'feats:wrong'}]},{size:'Huge'},'trip'),false);
}


// A real Recall Knowledge reward follows the exact subject through an
// ordinary paid Athletics check, including a failed check, not a preview.
import {settleAncestryRecallRewards,recallSubjectCheckModifiers} from '../src/lib/rules/integration/ancestryRecallRewards';
{
 const puzzle={...classifyImportedFeat('Puzzle Solver','Ancestry',5),slot:'Ancestry Feat 5'};
 assert.equal(puzzle.publishedFeatSourceId,'feats:0Cc2oFLuwQ6DCQCu');
 const owner={...player,playerAncestry:'Minotaur',playerHeritage:'Other',sourceCharacterId:'minotaur',feats:[puzzle],
  skillRanks:{...player.skillRanks,society:4 as const}};
 const rewarded=settleAncestryRecallRewards(owner,enemy,'skill:society','failure',{encounterId:arena.id,round:1,nowSeconds:60});
 assert.equal(recallSubjectCheckModifiers(rewarded,enemy.id)[0]?.value,1);
 const run=(actor:Combatant,foe:Combatant,kind:'trip'|'grapple',assured=false,die=.45)=>dispatchCombatAction(initialCombatantSnapshot([actor,foe]),ordinaryAthleticsRequest('puzzle:'+kind,actor.id,foe.id,kind,assured),0,geom,{next:()=>die});
 const total=(r:ReturnType<typeof run>)=>r.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='skill')?.data.total;
 for(const kind of ['trip','grapple'] as const){
  const ordinary=run(owner,enemy,kind),improved=run(rewarded,enemy,kind);
  assert.equal(total(improved),Number(total(ordinary))+1);
  assert.equal(recallSubjectCheckModifiers(improved.snapshot.state[0],enemy.id).length,0);
  assert.equal(recallSubjectCheckModifiers(rewarded,enemy.id).length,1);
 }
 const failure=run(rewarded,enemy,'grapple',false,0);
 assert.equal(recallSubjectCheckModifiers(failure.snapshot.state[0],enemy.id).length,0);
 const other={...enemy,id:'other-subject'};
 const unrelated=run(rewarded,other,'grapple');
 assert.equal(total(unrelated),total(run(owner,other,'grapple')));
 assert.equal(recallSubjectCheckModifiers(unrelated.snapshot.state[0],enemy.id).length,1);
 const assured=run({...rewarded,feats:[puzzle,classifyImportedFeat('Assurance','Skill',1,'Athletics')]},enemy,'grapple',true);
 assert.equal(assured.snapshot.state[0].actionsRemaining,2);
 assert.equal(recallSubjectCheckModifiers(assured.snapshot.state[0],enemy.id).length,1);
 const unowned=run({...rewarded,feats:[]},enemy,'grapple');
 assert.equal(total(unowned),total(run(owner,enemy,'grapple')));
}


import {escapeRolledStatistic,settleEscapeRollRewards} from '../src/lib/rules/integration/conditionRecoveryActions';
{
 const restraint={name:'Grabbed' as const,sourceId:enemy.id};
 const other={...enemy,id:'other-holder'};
 const puzzle={...classifyImportedFeat('Puzzle Solver','Ancestry',5),slot:'Ancestry Feat 5'};
 const owner={...player,playerAncestry:'Minotaur',playerHeritage:'Other',sourceCharacterId:'minotaur-escape',feats:[puzzle],
  skills:{athletics:12,acrobatics:12},skillRanks:{athletics:4 as const,acrobatics:4 as const,society:4 as const},conditions:[restraint]};
 const reward=settleAncestryRecallRewards(owner,enemy,'skill:society','failure',{encounterId:arena.id,round:1,nowSeconds:60});
 const guided={...reward,conditions:[...reward.conditions,{name:'Guidance' as const},{name:'Guidance Armed' as const}]};
 const roster=[guided,enemy,other];
 for(const skill of ['athletics','acrobatics'] as const){
  const ordinary=escapeRolledStatistic(owner,restraint,roster,skill);
  assert.equal(escapeRolledStatistic(guided,restraint,roster,skill).total,ordinary.total+2);
  assert.equal(escapeRolledStatistic(guided,{...restraint,sourceId:other.id},roster,skill).total,ordinary.total+1);
  assert.equal(escapeRolledStatistic(guided,{...restraint,spellDC:15},roster,skill).total,ordinary.total+1);
  const after=settleEscapeRollRewards(guided,restraint,roster,skill,false);
  assert.equal(after.conditions.some(c=>c.name==='Guidance'),false);
  assert.equal(recallSubjectCheckModifiers(after,enemy.id).length,0);
  assert.equal(recallSubjectCheckModifiers(settleEscapeRollRewards(guided,{...restraint,sourceId:other.id},roster,skill,false),enemy.id).length,1);
  assert.equal(settleEscapeRollRewards(guided,restraint,roster,skill,true),guided);
 }
}

// A paid Shove shares the authored tile profile with normal movement.
{
 const victim:Combatant={...enemy,size:'Medium',x:2,y:1,saves:{fortitude:10,reflex:0,will:0}};
 const fireTile:import('../src/types/pf2e').GridTile={x:3,y:1,terrain:'hazard',hazardKind:'environmental',hazardSaveType:'fortitude',hazardDC:15,hazardDamage:'4 fire',label:'Hot pipe'};
 const run=(tile=fireTile,disabled=false,degree:'success'|'criticalSuccess'='criticalSuccess')=>{
  let state:Combatant[]=[player,victim],adjudications=0,rolls=0;
  const packets:unknown[][]=[];
  const ports={combatants:state,encounter:arena,tileMap:new Map([['3,1',tile]]),encounterLevel:1,
   applyDamageToCombatant:(...args:unknown[])=>packets.push(args),setAdjNote:()=>{},setShowAdjudicate:()=>{adjudications++;},triggerUnitSlide:()=>{},
   setCombatants:(update:(s:Combatant[])=>Combatant[])=>{state=update(state);},boardStrikeGeometry:()=>({movementConsequences:{hazardsDisabled:disabled}})} as unknown as Parameters<typeof executeBoardShove>[0];
  executeBoardShove(ports,player,victim,degree,30,15,sides=>{rolls++;assert.equal(sides,20);return 10;});
  return {state,packets,adjudications,rolls};
 };
 const hit=run();
 assert.equal(hit.state[1].x,3);assert.equal(hit.state[1].actionsRemaining,victim.actionsRemaining);
 assert.deepEqual(hit.packets,[[victim.id,2,'fire',false,'Hot pipe']]);assert.equal(hit.rolls,1);
 const reflex=run({...fireTile,hazardSaveType:'reflex'});
 assert.deepEqual(reflex.packets,[[victim.id,4,'fire',false,'Hot pipe']]);
 const disabled=run(fireTile,true);
 assert.equal(disabled.state[1].x,4);assert.equal(disabled.rolls,0);assert.deepEqual(disabled.packets,[]);
 const invalid=run({...fireTile,hazardDamage:'not a formula'});
 assert.equal(invalid.state[1].x,2);assert.equal(invalid.adjudications,1);assert.equal(invalid.rolls,0);assert.deepEqual(invalid.packets,[]);
}
// Athletic Strategist: the Devise a Stratagem roll replaces the Athletics d20
// against the stratagem target, with Intelligence for Strength; it is consumed.
{
 const investigator={...player,className:'Investigator',level:2,heroPoints:1,playerAttributes:{str:0,dex:2,con:1,int:4,wis:1,cha:0},devisedTargetId:enemy.id,devisedRoll:17,feats:[classifyImportedFeat('Athletic Strategist','Class',2)]} as Combatant;
 const run=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a,enemy]),ordinaryAthleticsRequest('strategist-trip',a.id,enemy.id,'trip'),0,geom,{next:()=>.01});
 const done=run(investigator);
 assert.equal(done.route.route,'resolver',JSON.stringify(done.route).slice(0,300));
 const check=done.snapshot.receipts[0].events.find(e=>e.type==='check.after')!.data;
 const plain=run({...investigator,heroPoints:0,devisedTargetId:undefined,devisedRoll:undefined} as Combatant);
 const plainCheck=plain.snapshot.receipts[0].events.find(e=>e.type==='check.after')!.data;
 assert.equal(check.natural,17);
 assert.equal(Number(check.total)-17,Number(plainCheck.total)-Number(plainCheck.natural)+4,'Intelligence replaces Strength');
 assert.equal(done.snapshot.state[0].devisedRoll,null);
 // Without the feat, a PC with a Hero Point still uses the interactive route.
 assert.equal(run({...investigator,feats:[]}).snapshot.state[0].actionsRemaining,3);
}
console.log('Athletic Strategist: stratagem roll substitution for Athletics maneuvers');
