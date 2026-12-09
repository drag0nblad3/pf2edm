import assert from 'node:assert/strict';
import {initialCombatantSnapshot,dispatchCombatAction,previewBasicAction,weaponParryRequest,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatActions';
import {weaponParryAC} from '../src/lib/rules/traits/weaponParry';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
const w:WeaponAttack={id:'weapon',name:'Parry weapon',traits:['Parry'],handsRequired:1,propertyRunes:[],isRanged:false,group:'sword',attackBonus:5,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',reachFt:5,reload:0,loaded:true};
const a={id:'owner',side:'pc',name:'Parry owner',level:1,actionsRemaining:3,conditions:[],weapons:[w],heldWeaponHands:{weapon:1},currentHp:20,maxHp:20,tempHp:0,ac:15,attacksThisTurn:0,defeated:false,x:1,y:1} as unknown as Combatant;
const encounter={id:'parry-arena',enemies:[],gridWidth:10,gridHeight:10,terrainTiles:[]} as unknown as CombatEncounterData;
const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id}};
const snapshot=initialCombatantSnapshot([a]),request=weaponParryRequest('parry',a.id,w.id);
const roll={next:()=>{throw Error('Parry rolled')}};
const done=dispatchCombatAction(snapshot,request,0,geometry as never,roll);
assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
assert.equal(done.snapshot.state[0].actionsRemaining,2);
assert.equal(weaponParryAC(done.snapshot.state[0])[0]?.value,1);
assert.deepEqual(dispatchCombatAction(done.snapshot,request,0,geometry as never,roll).snapshot,done.snapshot);
const stowed=updateLegacyCombatants(done.snapshot,cs=>cs.map(c=>({...c,heldWeaponHands:{weapon:0}})));
assert.deepEqual(weaponParryAC(stowed.state[0]),[]);
const redrawn=updateLegacyCombatants(stowed,cs=>cs.map(c=>({...c,heldWeaponHands:{weapon:1}})));
assert.deepEqual(weaponParryAC(redrawn.state[0]),[]);
for(const actor of [{...a,actionsRemaining:0},{...a,heldWeaponHands:undefined},{...a,conditions:[{name:'Fleeing' as const}]}]){
 const blocked=dispatchCombatAction(initialCombatantSnapshot([actor]),request,0,geometry as never,roll);
 assert.equal(blocked.snapshot.revision,0);
}
const offTurn=dispatchCombatAction(snapshot,request,0,{...geometry,strike:{...geometry.strike,turnOwnerId:'other'}} as never,roll);
assert.equal(offTurn.snapshot.revision,0);
console.log('Native weapon Parry: action debit, replay, wielded ownership, stow/redraw and rejection verified.');

import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
const profile={...w,damageType:'piercing',damageDice:1,damageDie:6,damageBonus:0,attackBonus:5,reachFt:5,reload:0,group:'sword' as const,loaded:true};
const wielder={...a,weapons:[profile]};
assert.equal(strikeWeaponTraitIssue(wielder,profile,encounter),undefined);
assert.equal(strikeWeaponTraitIssue({...wielder,heldWeaponHands:undefined},profile,encounter),'Unsupported weapon trait');
assert.equal(strikeWeaponTraitIssue({...wielder,weapons:[{...profile,traits:['parry','splash']}]},{...profile,traits:['parry','splash']},encounter),'Splash requires an owned ranged enemy Strike');
