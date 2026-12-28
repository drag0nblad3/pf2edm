import assert from 'node:assert/strict';
import {pairedDoubleSliceHands} from '../src/lib/rules/integration/pairedHandOwnership';
import {lookupEquipmentByName,equipmentWeaponRange,equipmentWeaponReload} from '../src/lib/equipmentCompendium';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {pairedActivityRequest,initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {firstWeapon,secondWeapon,dual,armoredEnemy,outcomeGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';
import {routeNativeDoubleSliceBombs} from '../src/lib/rules/integration/nativeBomb';
import {planFlensingSlice,flensingSliceIssue} from '../src/lib/rules/integration/pairedActivities';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {alchemicalItemByName} from '../src/lib/alchemistClass';

// Dual Thrower reuses Double Slice's existing deferred MAP and damage transaction.
{
 const source=lookupEquipmentByName('Hand Crossbow')!;
 assert.equal(source.usage,'held-in-one-hand');
 const ranged={...firstWeapon,id:'hand-crossbow',name:source.n,equipmentSourceId:source.id,isRanged:true,rangeIncrementFt:equipmentWeaponRange(source),reload:equipmentWeaponReload(source)!,loaded:true,handsRequired:1 as const,attackHands:1 as const,traits:[],damageType:'piercing' as const};
 const root=classifyImportedFeat('Dual-Weapon Warrior Dedication','Archetype',2),follow=classifyImportedFeat('Dual Thrower','Archetype',4);
 const actor={...dual,level:4,feats:[root,follow],weapons:[ranged,secondWeapon],heldWeaponHands:{[ranged.id]:1,[secondWeapon.id]:1}};
 assert.ok(pairedDoubleSliceHands(actor,ranged,secondWeapon));
 assert.equal(pairedDoubleSliceHands({...actor,feats:[root]},ranged,secondWeapon),false);
 assert.equal(pairedDoubleSliceHands({...actor,feats:[root,follow,follow]},ranged,secondWeapon),false);
 assert.equal(pairedDoubleSliceHands(actor,{...ranged,attackHands:2},secondWeapon),false);
 assert.equal(pairedDoubleSliceHands(actor,{...ranged,loaded:false},secondWeapon),false);
 assert.equal(pairedDoubleSliceHands(actor,{...ranged,traits:['Thrown 20']},secondWeapon),false);
 const request=pairedActivityRequest('dual-thrower','double-slice',actor.id,armoredEnemy.id,[ranged.id,secondWeapon.id]);
 const snapshot=dispatchCombatAction(initialCombatantSnapshot([actor,armoredEnemy]),request,0,outcomeGeometry,new SeededRandom(42)).snapshot;
 assert.equal(snapshot.state[0].actionsRemaining,1);
 assert.equal(snapshot.state[0].attacksThisTurn,3);
 assert.equal(snapshot.state[0].weapons[0].loaded,false);
 assert.equal(snapshot.receipts[0].status,'completed');
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...actor,feats:[root]},armoredEnemy]),request,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
}

// Dual Thrower with genuine thrown weapons, Double Slice with bombs, and Flensing Slice (L8).
{

 const root=classifyImportedFeat('Dual-Weapon Warrior Dedication','Archetype',2);
 const dualThrower=classifyImportedFeat('Dual Thrower','Archetype',4);
 const flensing=classifyImportedFeat('Flensing Slice','Archetype',8);
 const invDed=classifyImportedFeat('Investigator Dedication','Archetype',2);
 const invStrat=classifyImportedFeat("Investigator's Stratagem",'Archetype',4);

 // 1. Genuine one-handed thrown weapon (Dagger) passes Dual Thrower.
 const daggerSrc=lookupEquipmentByName('Dagger')!;
 const thrownDagger={...firstWeapon,id:'dagger-thrown',name:daggerSrc.n,equipmentSourceId:daggerSrc.id,isRanged:true,rangeIncrementFt:10,reload:0,loaded:true,handsRequired:1 as const,attackHands:1 as const,traits:['Agile','Finesse','Thrown 10','Versatile S'],damageType:'piercing' as const};
 const thrownActor={...dual,level:8,feats:[root,dualThrower,flensing],weapons:[thrownDagger,secondWeapon],heldWeaponHands:{[thrownDagger.id]:1,[secondWeapon.id]:1}};
 assert.ok(pairedDoubleSliceHands(thrownActor,thrownDagger,secondWeapon),'genuine thrown weapon allowed with Dual Thrower');

 // 2. Double Slice with two bombs (Dual Thrower) + Devise a Stratagem on first bomb + Flensing Slice follow-up.
 const fireMod=alchemicalItemByName("Alchemist's Fire (Moderate)")!;
 const b1={...fireMod,id:'bomb-1',quantity:2,usedThisSession:0,infused:true};
 const bomberDual={
  ...dual,
  className:'Alchemist',
  playerSubclass:'Bomber',
  level:8,
  classDC:24,
  playerAttributes:{str:0,dex:4,con:2,int:4,wis:2,cha:0},
  actionsRemaining:3,
  attacksThisTurn:0,
  heldWeaponHands:{},
  shieldHeld:false,
  feats:[root,dualThrower,flensing,invDed,invStrat],
  consumables:[b1],
  devisedTargetId:armoredEnemy.id,
  devisedRoll:19,
  stratagemMode:'attack' as const,
 };
 const resistantEnemy={...armoredEnemy,ac:16,currentHp:120,maxHp:120,resistances:[{type:'fire',value:5},{type:'slashing',value:8}]};
 const bombGeom={...outcomeGeometry.strike!,turnOwnerId:bomberDual.id};
 // Without Dual Thrower, bomb Double Slice fails closed.
 const noThrower=routeNativeDoubleSliceBombs(initialCombatantSnapshot([{...bomberDual,feats:[root]},resistantEnemy]),'ds-bomb-no',bomberDual.id,resistantEnemy.id,['bomb-1','bomb-1'],bombGeom,new SeededRandom(7));
 assert.equal(noThrower.kind,'unsupported','Double Slice with bombs requires Dual Thrower');

 const dsBomb=routeNativeDoubleSliceBombs(initialCombatantSnapshot([bomberDual,resistantEnemy]),'ds-bomb-1',bomberDual.id,resistantEnemy.id,['bomb-1','bomb-1'],bombGeom,{next:()=>0.85});
 assert.equal(dsBomb.kind,'native','Double Slice with two bombs routes natively');
 if(dsBomb.kind!=='native')throw Error('Expected native bomb Double Slice');
 assert.equal(dsBomb.result.status,'completed','Double Slice with two bombs completes');
 const afterActor=dsBomb.result.snapshot.state.find(c=>c.id===bomberDual.id)!;
 assert.equal(afterActor.actionsRemaining,1,'Double Slice with bombs costs 2 actions');
 assert.equal(afterActor.attacksThisTurn,2,'Double Slice advances MAP by 2 after both bombs');
 assert.equal(afterActor.devisedRoll,null,'first bomb Strike consumes Devise a Stratagem roll');
 assert.equal(afterActor.consumables![0].usedThisSession,2,'both bombs are expended');
 assert.equal(afterActor.lastActionStrike?.doubleSlice?.bothHit,true,'records bothHit Double Slice for Flensing Slice');
 assert.equal(afterActor.lastActionStrike?.doubleSlice?.maxDamageDice,2,'records max damage dice from Moderate Alchemist Fire (2d8)');

 // 3. Flensing Slice (1 action) after both-hit Double Slice: 2d8 persistent bleed, Off-Guard, and -5 physical resistance.
 assert.equal(flensingSliceIssue(dsBomb.result.snapshot.state,afterActor.id,resistantEnemy.id,afterActor.id,bombGeom.round),undefined);
 const flensed=planFlensingSlice(dsBomb.result.snapshot.state,afterActor.id,resistantEnemy.id,afterActor.id,bombGeom.round);
 assert.ok(flensed.ok,'Flensing Slice succeeds after both-hit Double Slice');
 assert.equal(flensed.bleedFormula,'2d8','Flensing Slice deals 1d8 bleed per max weapon damage die');
 const flensedActor=flensed.state.find(c=>c.id===afterActor.id)!;
 const flensedTarget=flensed.state.find(c=>c.id===resistantEnemy.id)!;
 assert.equal(flensedActor.actionsRemaining,0,'Flensing Slice costs 1 action');
 assert.ok(flensedTarget.conditions.some(c=>c.name==='Off-Guard'&&c.expiresOnId===afterActor.id),'target becomes Off-Guard until start of next turn');
 assert.ok(flensedTarget.conditions.some(c=>c.name==='Persistent Damage'&&c.damageFormula==='2d8'&&c.damageType==='bleed'),'target takes 2d8 persistent bleed');
 // Physical resistance 8 reduced by 5 -> 3; 10 slashing damage deals 7 instead of 2.
 const mitigated=resolveDamagePackets(flensedTarget,[{type:'slashing',amount:10}]);
 assert.equal(mitigated.total,7,'Flensing Slice reduces physical resistances by 5 (8 -> 3)');
 // Cannot chain Flensing Slice twice (most recent action is no longer Double Slice).
 assert.equal(planFlensingSlice(flensed.state,flensedActor.id,flensedTarget.id,flensedActor.id,bombGeom.round).ok,false,'cannot repeat Flensing Slice');
}
