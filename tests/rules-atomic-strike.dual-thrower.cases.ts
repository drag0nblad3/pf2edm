import assert from 'node:assert/strict';
import {pairedDoubleSliceHands} from '../src/lib/rules/integration/pairedHandOwnership';
import {lookupEquipmentByName,equipmentWeaponRange,equipmentWeaponReload} from '../src/lib/equipmentCompendium';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {pairedActivityRequest,initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {firstWeapon,secondWeapon,dual,armoredEnemy,outcomeGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';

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
