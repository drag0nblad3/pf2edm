import {classStanceState} from '../src/lib/earlyClassFeatures';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {STRIKE_FOLLOWUP} from '../src/lib/rules/integration/strikeFollowupDefinitions';
import {applyStrikeFollowup} from '../src/lib/rules/integration/strikeFollowup';
import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import type {Combatant} from '../src/types/pf2e';
import {decideEnemyAction} from '../src/lib/combatEngine';
import {initializeCombatants} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {packSeekRequest} from '../src/lib/rules/integration/packAnimalSeek';
import {CLOCKWORK_HALBERD,clockworkDefenseRequest,clockworkDefenseAC,reviewedClockworkHalberd} from '../src/lib/rules/integration/clockworkSoldier';
import {getEffectiveAC as clockworkAC} from '../src/lib/rules/combat/statistics';
import {tickConditionDurations as clockworkTick} from '../src/lib/rules/combat/conditionState';
import {sedacthyScoutRoot,sedacthySpeakerRoot,makeSedacthyJaws,reviewedSedacthyJaws,reviewedSedacthyTrident,SEDACTHY_TRIDENT,sedacthyExploitWeakness} from '../src/lib/rules/integration/sedacthy';
import {giantRatRootId,giantMorayRootId,hasReviewedPackScent} from '../src/lib/rules/integration/packAnimals';
import {reviewedGrabWeapon,monsterGrabRequest,monsterGrabIssue,chooseGrabRenewal} from '../src/lib/rules/integration/monsterGrab';
import { defenseEncounter } from './monster-rules.traits-defenses-and-source-facts.cases';
import { guardTarget } from './monster-rules.guard-watcher-and-stalker.cases';
import { packEncounter, packTiles } from './monster-rules.pack-animals-and-orc.cases';
import { direG } from './monster-rules.scavenger-and-dire-wolf.cases';


const soldierFight={...defenseEncounter('Clockwork Soldier'),gridWidth:8,gridHeight:8};
const clockSoldier={...initializeCombatants([],soldierFight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
const clockTarget={...guardTarget,id:'clock-target',x:3,y:1,zFt:0,currentHp:100,maxHp:100,reactionAvailable:false,conditions:[]};
const clockHalberd=clockSoldier.weapons.find(w=>w.id===CLOCKWORK_HALBERD)!;
assert.ok(reviewedClockworkHalberd(clockSoldier,clockHalberd));assert.deepEqual(strikeDamageSource(clockSoldier,clockHalberd),{magical:true,ghostTouch:false,materials:[]});
assert.equal(reviewedClockworkHalberd({...clockSoldier,monsterSaveRoot:undefined},clockHalberd),false);
const clockG={encounter:soldierFight,tileMap:packTiles,strike:{...direG.strike,encounter:soldierFight,tileMap:packTiles,turnOwnerId:clockSoldier.id}};
const clockInit=initialCombatantSnapshot([clockSoldier,clockTarget]);
const clockHit=dispatchCombatAction(clockInit,strikeRequest('clock-halberd',clockSoldier.id,clockTarget.id,clockHalberd.id),0,clockG,{next:()=>0.99});
assert.ok(clockHit.route.route==='resolver'&&clockHit.route.result.status==='completed',JSON.stringify(clockHit.route));
assert.equal(clockHit.snapshot.state[0].actionsRemaining,2);assert.equal(clockHit.snapshot.state[0].attacksThisTurn,1);
const clockReq=clockworkDefenseRequest('clock-plate',clockSoldier.id);
const clockDef=dispatchCombatAction(clockHit.snapshot,clockReq,clockHit.snapshot.revision,clockG,{next:()=>{throw Error('No dice for Activate Defenses');}});
assert.ok(clockDef.route.route==='resolver'&&clockDef.route.result.status==='completed',JSON.stringify(clockDef.route));
const defendedClock=clockDef.snapshot.state[0];assert.equal(defendedClock.actionsRemaining,1);assert.equal(defendedClock.attacksThisTurn,1);assert.equal(clockworkDefenseAC(defendedClock),2);
assert.equal(clockworkAC(defendedClock,null,clockDef.snapshot.state,packTiles).ac,clockSoldier.ac+2);
assert.equal(clockworkAC({...defendedClock,conditions:[...defendedClock.conditions,{name:'Taking Cover'}]},null,clockDef.snapshot.state,packTiles).ac,clockSoldier.ac+2);
assert.equal(clockworkDefenseAC({...defendedClock,monsterSaveRoot:undefined}),0);
assert.equal(clockworkDefenseAC(JSON.parse(JSON.stringify(defendedClock))),2);
assert.equal(dispatchCombatAction(clockDef.snapshot,clockworkDefenseRequest('clock-duplicate',clockSoldier.id),clockDef.snapshot.revision,clockG,{next:()=>0}).snapshot.revision,clockDef.snapshot.revision);
assert.deepEqual(dispatchCombatAction(clockDef.snapshot,clockReq,clockHit.snapshot.revision,clockG,{next:()=>0}).snapshot,clockDef.snapshot);
assert.equal(clockworkDefenseAC(clockworkTick([defendedClock],[clockSoldier.id],'end').combatants[0]),2);
assert.equal(clockworkDefenseAC(clockworkTick([defendedClock],[clockTarget.id],'start').combatants[0]),2);
assert.equal(clockworkDefenseAC(clockworkTick([defendedClock],[clockSoldier.id],'start').combatants[0]),0);
assert.equal(decideEnemyAction({...clockSoldier,actionsRemaining:1,attacksThisTurn:2},[clockSoldier,clockTarget],soldierFight,packTiles,1,[],[],clockG).type,'clockwork-defense');
console.log('Clockwork Soldier magical halberd, native self-defense, typed stacking, expiry, replay and AI passed.');
const clockAlly:Combatant={...clockTarget,id:'clock-ally',side:'enemy',x:2,y:1,zFt:0,size:'Medium',currentHp:10,maxHp:100};
const clockAllyInit=initialCombatantSnapshot([clockSoldier,clockAlly,clockTarget]);
const allyReq=clockworkDefenseRequest('clock-ally-plate',clockSoldier.id,clockAlly.id);
const allyPlate=dispatchCombatAction(clockAllyInit,allyReq,0,clockG,{next:()=>{throw Error('Defense plate must not roll');}});
assert.ok(allyPlate.route.route==='resolver'&&allyPlate.route.result.status==='completed',JSON.stringify(allyPlate.route));
const plateOwner=allyPlate.snapshot.state.find(c=>c.id===clockSoldier.id)!;
const plateAlly=allyPlate.snapshot.state.find(c=>c.id===clockAlly.id)!;
assert.equal(plateOwner.actionsRemaining,2);assert.equal(plateOwner.attacksThisTurn,0);assert.equal(plateAlly.actionsRemaining,clockAlly.actionsRemaining);
assert.equal(clockworkDefenseAC(plateOwner,allyPlate.snapshot.state),0);
assert.equal(clockworkDefenseAC(plateAlly,allyPlate.snapshot.state),2);
assert.equal(clockworkAC(plateAlly,null,allyPlate.snapshot.state,packTiles).ac,clockAlly.ac+2);
assert.equal(clockworkDefenseAC(plateAlly,[{...plateOwner,monsterSaveRoot:undefined},plateAlly]),0);
assert.equal(dispatchCombatAction(allyPlate.snapshot,clockworkDefenseRequest('clock-second-plate',clockSoldier.id),allyPlate.snapshot.revision,clockG,{next:()=>0}).snapshot.revision,allyPlate.snapshot.revision);
assert.deepEqual(dispatchCombatAction(allyPlate.snapshot,allyReq,0,clockG,{next:()=>0}).snapshot,allyPlate.snapshot);
const restoredPlate:Combatant[]=JSON.parse(JSON.stringify(allyPlate.snapshot.state));
assert.equal(clockworkDefenseAC(restoredPlate.find(c=>c.id===clockAlly.id)!,restoredPlate),2);
const onRecipientStart=clockworkTick(restoredPlate,[clockAlly.id],'start').combatants;
assert.equal(clockworkDefenseAC(onRecipientStart.find(c=>c.id===clockAlly.id)!,onRecipientStart),2);
const onOwnerStart=clockworkTick(onRecipientStart,[clockSoldier.id],'start').combatants;
assert.equal(clockworkDefenseAC(onOwnerStart.find(c=>c.id===clockAlly.id)!,onOwnerStart),0);
const separatedPlate=updateLegacyCombatants(allyPlate.snapshot,state=>state.map(c=>c.id===clockAlly.id?{...c,x:7}:c));
assert.ok(!separatedPlate.state.find(c=>c.id===clockAlly.id)!.conditions.some(c=>c.name==='Clockwork Defenses'));
const returnedPlate=updateLegacyCombatants(separatedPlate,state=>state.map(c=>c.id===clockAlly.id?{...c,x:2}:c));
assert.equal(clockworkDefenseAC(returnedPlate.state.find(c=>c.id===clockAlly.id)!,returnedPlate.state),0);
const farAlly={...clockAlly,x:7};
const farAttempt=dispatchCombatAction(initialCombatantSnapshot([clockSoldier,farAlly,clockTarget]),allyReq,0,clockG,{next:()=>{throw Error('Illegal plate must not roll');}});
assert.ok(farAttempt.route.route==='resolver'&&farAttempt.route.result.status==='rejected');assert.equal(farAttempt.snapshot.revision,0);
const defensiveChoice=decideEnemyAction({...clockSoldier,actionsRemaining:1,attacksThisTurn:2},[clockSoldier,clockAlly,clockTarget],soldierFight,packTiles,1,[],[],clockG);
assert.equal(defensiveChoice.type,'clockwork-defense');assert.equal(defensiveChoice.targetId,clockAlly.id);
console.log('Clockwork adjacent plates: ownership, typed AC, one plate, expiry, replay, separation and injured ally AI passed.');

for(const parent of [sedacthyScoutRoot,sedacthySpeakerRoot]){
 const stat=instantiateCreature({compendiumId:parent,id:'sedacthy-test',spawnX:1,spawnY:1});
 const fight={...packEncounter,enemies:[stat]};
 const actor={...initializeCombatants([],fight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 const jaw=actor.weapons.find(w=>w.id===makeSedacthyJaws(parent)!.id)!;
 assert.ok(reviewedSedacthyJaws(actor,jaw));assert.equal(reviewedSedacthyJaws({...actor,monsterSaveRoot:undefined},jaw),false);
 const victim={...guardTarget,id:'sedacthy-prey',x:2,y:1,zFt:0,currentHp:100,maxHp:100,conditions:[],reactionAvailable:false};
 const geom={encounter:fight,tileMap:packTiles,strike:{...direG.strike,encounter:fight,tileMap:packTiles,turnOwnerId:actor.id}};
 assert.equal(decideEnemyAction(actor,[actor,victim],fight,packTiles,1,[],[],geom).weapon?.id,jaw.id);
 const plan=planStrikeDamage(actor,victim,jaw,[actor,victim],1,false,false,false,{tileMap:packTiles},()=>1);
 assert.deepEqual(plan.persistentOnHit,[{formula:'1d4',type:'bleed',category:'persistent'}]);
 const crit=planStrikeDamage(actor,victim,jaw,[actor,victim],1,true,false,false,{tileMap:packTiles},()=>1);
 assert.equal(crit.persistentOnHit[0].formula,'2d4');
 const req=strikeRequest('sedacthy-bite-'+parent,actor.id,victim.id,jaw.id);
 const hit=dispatchCombatAction(initialCombatantSnapshot([actor,victim]),req,0,geom,{next:()=>0.99});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.equal(hit.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 assert.equal(hit.snapshot.state.find(c=>c.id===actor.id)?.attacksThisTurn,1);
 assert.ok(hit.snapshot.state.find(c=>c.id===victim.id)?.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'));
 const immune={...victim,immunities:['bleed']};
 const immuneHit=dispatchCombatAction(initialCombatantSnapshot([actor,immune]),strikeRequest('sedacthy-immune-'+parent,actor.id,immune.id,jaw.id),0,geom,{next:()=>0.99});
 assert.ok(immuneHit.route.route==='resolver'&&immuneHit.route.result.status==='completed');
 assert.ok(!immuneHit.snapshot.state.find(c=>c.id===immune.id)?.conditions.some(c=>c.name==='Persistent Damage'));
 if(parent===sedacthySpeakerRoot){
  const trident=actor.weapons.find(w=>w.id===SEDACTHY_TRIDENT)!;assert.ok(reviewedSedacthyTrident(actor,trident));
  assert.deepEqual(strikeDamageSource(actor,trident),{magical:true,ghostTouch:false,materials:[]});
  const afraid:Combatant={...victim,conditions:[{name:'Frightened',value:1},{name:'Sickened',value:1}]};
  assert.ok(sedacthyExploitWeakness(actor,afraid));assert.equal(sedacthyExploitWeakness({...actor,monsterSaveRoot:undefined},afraid),false);
  const dmg=(target:Combatant,critical=false)=>planStrikeDamage(actor,target,trident,[actor,target],1,critical,false,false,{tileMap:packTiles},s=>s).baseDmg;
  assert.equal(dmg(afraid)-dmg(victim),6);assert.equal(dmg(afraid,true)-dmg(victim,true),12);
  const tridentHit=dispatchCombatAction(initialCombatantSnapshot([actor,afraid]),strikeRequest('speaker-trident',actor.id,afraid.id,trident.id),0,geom,{next:()=>0.99});
  assert.ok(tridentHit.route.route==='resolver'&&tridentHit.route.result.status==='completed',JSON.stringify(tridentHit.route));
 }
}
console.log('Sedacthy Scout and Speaker archive-only Jaws, bleed, immunity, AI, magical trident and Exploit Weakness passed.');

for(const [parent,weaponId] of [['pathfinder-monster-core:H7z7VHzlHlEFev1r','B9C716BDIWeqDrLI'],[giantMorayRootId,'QUcIjJglRfQBcSRB'],['pathfinder-monster-core-2:vYpuSMLX0yQSDyFn','XUM2GwLpvy7pxzQZ'],['pathfinder-monster-core-2:QAa0xdLT9cBxw2zh','YLkCTcdR9HdGTGIc'],['pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm','dwi92HM5kiYhFz8W'],['pathfinder-monster-core:AFWmiIBJ7ypgydQD','16mvgME2H3Zp8aMW']] as const){
 const fight={...packEncounter,enemies:[instantiateCreature({compendiumId:parent,id:'grabber',spawnX:1,spawnY:1})]};
 const actor={...initializeCombatants([],fight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0};
 const w=actor.weapons.find(w=>w.id===weaponId)!;
 const prey:Combatant={...guardTarget,id:'grab-prey',x:actor.size==='Large'?3:2,y:1,zFt:0,size:'Medium',currentHp:100,maxHp:100,conditions:weaponId==='16mvgME2H3Zp8aMW'?[{name:'Prone'}]:[],reactionAvailable:false,saves:{fortitude:0,reflex:0,will:0}};
 const g={encounter:fight,tileMap:packTiles,strike:{...direG.strike,encounter:fight,tileMap:packTiles,turnOwnerId:actor.id}};
 assert.ok(reviewedGrabWeapon(actor,w));assert.equal(reviewedGrabWeapon({...actor,monsterSaveRoot:undefined},w),false);
 assert.ok(monsterGrabIssue([actor,prey],actor.id,prey.id,g.strike));
 const hit=dispatchCombatAction(initialCombatantSnapshot([actor,prey]),strikeRequest('grab-hit-'+parent,actor.id,prey.id,w.id),0,g,{next:()=>0.99});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 const after=hit.snapshot.state.find(c=>c.id===actor.id)!;
 assert.equal(decideEnemyAction(after,hit.snapshot.state,fight,packTiles,1,[],[],g).type,'monster-grab');
 const req=monsterGrabRequest('grab-'+parent,actor.id,prey.id);
 const grab=dispatchCombatAction(hit.snapshot,req,hit.snapshot.revision,g,{next:()=>0.99});
 assert.ok(grab.route.route==='resolver'&&grab.route.result.status==='completed',JSON.stringify(grab.route));
 assert.equal(grab.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,1);assert.equal(grab.snapshot.state.find(c=>c.id===actor.id)?.attacksThisTurn,1);
 assert.equal(grab.snapshot.state.find(c=>c.id===actor.id)?.lastStrikeHit,undefined);
 const followup=grab.snapshot.receipts.at(-1)!.changes.find(c=>c.type===STRIKE_FOLLOWUP)!;
 assert.ok(followup);assert.equal(followup.data.weaponId,weaponId);
 assert.throws(()=>applyStrikeFollowup(hit.snapshot.state,{...followup,source:{...followup.source,id:'foreign'}}));
 assert.throws(()=>applyStrikeFollowup(grab.snapshot.state,followup));
 // Initial Grab attempts touch the Monk even on a failed Athletics check.
 if(weaponId==='B9C716BDIWeqDrLI'||parent===giantMorayRootId){
  // Brine Shark has published fire resistance 5; Giant Moray Eel has none.
  // Both must settle contact, even when resistance absorbs all its damage.
  const beforeGrab=hit.snapshot.state.map(c=>c.id===prey.id?{...c,className:'Monk',level:6,feats:[{...classifyImportedFeat('Inner Fire (Monk)','Class',6),publishedFeatSourceId:'feats:PdQAAKtCW5dS9IYj'}],stanceState:classStanceState('Stoked Flame Stance'),playerAttributes:{str:2,dex:2,con:2,int:0,wis:3,cha:0}}:c);
  const innerGrab=dispatchCombatAction(initialCombatantSnapshot(beforeGrab),monsterGrabRequest('inner-fire-grab',actor.id,prey.id),0,g,{next:()=>0.99});
  assert.ok(innerGrab.route.route==='resolver'&&innerGrab.route.result.status==='completed',JSON.stringify(innerGrab.route));
  const expectedFireDamage=parent===giantMorayRootId?3:0;
  assert.equal(innerGrab.snapshot.state.find(c=>c.id===actor.id)?.currentHp,after.currentHp-expectedFireDamage);
  const paid=innerGrab.snapshot.receipts.at(-1)!.changes.find(c=>c.type===STRIKE_FOLLOWUP);
  assert.ok(Array.isArray(paid?.data.innerFireDice));
 }
 const held=grab.snapshot.state.find(c=>c.id===prey.id)?.conditions.find(c=>c.name==='Restrained');assert.equal(held?.sourceId,actor.id);assert.equal(held?.durationRounds,2);
 assert.deepEqual(dispatchCombatAction(grab.snapshot,req,hit.snapshot.revision,g,{next:()=>0}).snapshot,grab.snapshot);
 const next=clockworkTick(grab.snapshot.state,[actor.id],'end').combatants.map(c=>c.id===actor.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c);
 assert.equal(chooseGrabRenewal(next.find(c=>c.id===actor.id)!,next,g.strike),prey.id);
 const renewal=dispatchCombatAction(initialCombatantSnapshot(next),monsterGrabRequest('renew-'+parent,actor.id,prey.id),0,g,{next:()=>{throw Error('Renewal must not roll');}});
 assert.ok(renewal.route.route==='resolver'&&renewal.route.result.status==='completed',JSON.stringify(renewal.route));
 assert.equal(renewal.snapshot.state.find(c=>c.id===prey.id)?.conditions.find(c=>c.name==='Restrained')?.durationRounds,2);
 assert.equal(renewal.snapshot.state.find(c=>c.id===actor.id)?.attacksThisTurn,0);
 assert.equal(renewal.snapshot.receipts.at(-1)!.changes.find(c=>c.type===STRIKE_FOLLOWUP)?.data.renew,true);
 assert.ok(monsterGrabIssue(next.map(c=>c.id===prey.id?{...c,x:7}:c),actor.id,prey.id,g.strike));
 const unrelated={name:'Grabbed' as const,sourceId:'other-holder',expiresOnId:'other-holder',expiresAt:'end' as const,durationRounds:2};
 const heldState=renewal.snapshot.state.map(c=>c.id===prey.id?{...c,conditions:[...c.conditions,unrelated]}:c);
 const killed=applyCombatDamage(heldState,{targetId:actor.id,rawDamage:1000,damageType:'force',extra:{attackerId:prey.id}},prey.id,()=>1).state;
 assert.ok(killed.find(c=>c.id===actor.id)?.defeated);
 assert.ok(!killed.find(c=>c.id===prey.id)?.conditions.some(c=>c.sourceId===actor.id&&(c.name==='Grabbed'||c.name==='Restrained')));
 assert.ok(killed.find(c=>c.id===prey.id)?.conditions.some(c=>c.sourceId==='other-holder'));
}
for(const parent of [giantRatRootId,giantMorayRootId]){
 const fight={...packEncounter,ambientLight:'dark' as const,enemies:[instantiateCreature({compendiumId:parent,id:'scent-test',spawnX:1,spawnY:1})]};
 const actor={...initializeCombatants([],fight,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,actionsRemaining:3};
 const prey:Combatant={...guardTarget,id:'scent-prey',x:3,y:1,zFt:0,conditions:[{name:'Undetected',vsId:actor.id}],skills:{...guardTarget.skills,stealth:0}};
 const g={encounter:fight,tileMap:packTiles,strike:{...direG.strike,encounter:fight,tileMap:packTiles,turnOwnerId:actor.id,lightSources:[],darknessZones:[]}};
 assert.ok(hasReviewedPackScent(actor));assert.equal(hasReviewedPackScent({...actor,monsterSaveRoot:undefined}),false);
 assert.equal(decideEnemyAction(actor,[actor,prey],fight,packTiles,1,[],[],g).type,'pack-seek');
 const seek=dispatchCombatAction(initialCombatantSnapshot([actor,prey]),packSeekRequest('scent-'+parent,actor.id),0,g,{next:()=>0.99});
 assert.ok(seek.route.route==='resolver'&&seek.route.result.status==='completed',JSON.stringify(seek.route));assert.equal(seek.snapshot.state.find(c=>c.id===prey.id)?.conditions.find(c=>c.vsId===actor.id)?.name,'Hidden');
}
console.log('Brine Shark, Giant Moray Eel and Mist Stalker native Grab and renewal; Giant Rat and Moray scent passed.');

// Same primitive as Raise a Shield and parries, with source-owned recipient.
import {CONDITION_TRANSITION} from '../src/lib/rules/integration/conditionTransitionDefinitions';
const plateReceipt=allyPlate.snapshot.receipts[0].changes.filter(c=>c.type===CONDITION_TRANSITION);
assert.equal(plateReceipt.length,1);
assert.equal(plateReceipt[0].data.targetId,clockAlly.id);
assert.equal(plateReceipt[0].entityId,clockSoldier.id);
