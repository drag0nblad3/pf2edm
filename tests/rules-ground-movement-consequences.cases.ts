import {isAirborne,contactsGroundDuringMove} from '../src/lib/rules/combat/groundContact';
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
const mover={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,speedFt:25,reactionAvailable:true,conditions:[]} as unknown as Combatant;
const geometry={encounter:{gridWidth:8,gridHeight:8} as CombatEncounterData,tileMap:buildTileMap([])};

// Production square-entry integration: explicit hazards, disabled hazards, fall
// interruption, and damage through the common HP transition.
{
 const walker={...mover,level:1,initiative:15,currentHp:12,maxHp:12,tempHp:0,actionsRemaining:3,quickenedAction:false,tandemBonusAction:false,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const terrain=buildTileMap([{x:1,y:0,terrain:'hazard',hazardKind:'environmental',hazardDC:15,hazardDamage:'3'},{x:3,y:0,terrain:'hazard',hazardKind:'trap',hazardDC:15,hazardDamage:'3'}]);
 const route=['0,0','1,0','2,0','3,0'];
 const authority={encounterLevel:1,hazardsDisabled:false,turnOwnerId:walker.id};
 const g={...geometry,tileMap:terrain,movementConsequences:authority};
 const start=initialCombatantSnapshot([walker]);
 const r=moveRequest('hazard-route',walker.id,'stride',3,0,route);
 const preview=previewBasicAction(start,r,g);assert.ok(preview.route==='resolver'&&preview.result.allowed);
 const done=dispatchCombatAction(start,r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(done.state[0].x,3);assert.equal(done.state[0].currentHp,6);assert.equal(done.state[0].actionsRemaining,2);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.spentFt),[5,10,15]);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.actionId==='movement:entry-consequence'&&e.type==='damage.after').map(e=>e.data.square),['1,0','3,0']);
 const fragile=initialCombatantSnapshot([{...walker,currentHp:2}]);
 const interrupted=dispatchCombatAction(fragile,r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(interrupted.receipts[0].status,'disrupted');assert.equal(interrupted.state[0].x,1);assert.equal(interrupted.state[0].currentHp,0);
 assert.equal(interrupted.receipts[0].events.filter(e=>e.type==='movement.enter').length,1);
 const safe=dispatchCombatAction(start,r,0,{...g,movementConsequences:{...authority,hazardsDisabled:true}},{next:()=>{throw Error('Disabled hazard rolled');}}).snapshot;
 assert.equal(safe.state[0].currentHp,12);assert.equal(safe.state[0].x,3);
 const fall=initialCombatantSnapshot([{...walker,zFt:10}]);
 const fallingGeometry={...geometry,tileMap:buildTileMap([{x:0,y:0,terrain:'open',elevationFt:10}]),movementConsequences:authority};
 const landed=dispatchCombatAction(fall,moveRequest('fall-route',walker.id,'stride',3,0,route),0,fallingGeometry,{next:()=>0.5}).snapshot;
 assert.equal(landed.receipts[0].status,'disrupted');assert.equal(landed.state[0].x,1);assert.ok(landed.state[0].conditions.some(c=>c.name==='Prone'));assert.equal(landed.state[0].currentHp,7);
}

// Ground contact depends on active flight, never terrain height alone.
assert.equal(isAirborne({...mover,zFt:30}),false);
assert.equal(contactsGroundDuringMove(mover,'stride'),true);
assert.equal(contactsGroundDuringMove(mover,'leap'),true); // landing contact
assert.equal(contactsGroundDuringMove(mover,'fly'),false);
const airborne={...mover,conditions:[{name:'Flying' as const}]};
assert.equal(isAirborne(airborne),true);
assert.equal(contactsGroundDuringMove(airborne,'stride'),false);
