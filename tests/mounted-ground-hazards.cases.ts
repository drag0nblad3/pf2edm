import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
const mover={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,speedFt:25,reactionAvailable:true,conditions:[]} as unknown as Combatant;
const geometry={encounter:{gridWidth:8,gridHeight:8} as CombatEncounterData,tileMap:buildTileMap([])};
{
 const actor={...mover,level:1,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{acrobatics:0,athletics:10,stealth:0},saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const g={...geometry,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id}};
 const path=['0,0','1,0','2,0','3,0'];
 const rider={...actor,id:'rider',size:'Small' as const,mountedOnId:actor.id};
 const mount={...actor,size:'Medium' as const,companionKind:'animal_companion' as const,commandedThisTurn:true,isMount:true,masterCombatantId:rider.id,mountedRiderId:rider.id};
 const moved=dispatchCombatAction(initialCombatantSnapshot([mount,rider]),moveRequest('mounted',actor.id,'stride',3,0,path),0,g,{next:()=>0.5}).snapshot;
 assert.deepEqual(moved.state.map(c=>c.x),[3,3]);assert.equal(moved.state[1].actionsRemaining,3);
 const mountedPath=moveRequest('mounted-hazard',mount.id,'stride',3,0,path);
 const hazardBoard={...g,movementConsequences:{...g.movementConsequences,turnOwnerId:rider.id},
  tileMap:buildTileMap([{x:1,y:0,terrain:'hazard',hazardDC:15,hazardDamage:'3',hazardKind:'environmental'}])};
 const cross=(hp:number)=>dispatchCombatAction(initialCombatantSnapshot([{...mount,currentHp:hp},rider]),mountedPath,0,hazardBoard,{next:()=>0.5}).snapshot;
 const crossed=cross(20);
 assert.deepEqual(crossed.state.map(c=>[c.x,c.currentHp,c.actionsRemaining]),[[3,17,2],[3,20,3]]);
 assert.equal(crossed.state[1].mountedOnId,mount.id);
 const down=cross(1);
 assert.deepEqual(down.state.map(c=>c.x),[1,1]);
 assert.equal(down.state[0].mountedRiderId,undefined);
 assert.equal(down.state[1].mountedOnId,undefined);
 assert.ok(down.state[1].conditions.some(c=>c.name==='Prone'));
 const disabled={...hazardBoard,movementConsequences:{...hazardBoard.movementConsequences,hazardsDisabled:true}};
 const safe=dispatchCombatAction(initialCombatantSnapshot([mount,rider]),mountedPath,0,disabled,{next:()=>{throw Error('Disabled hazard rolled')}}).snapshot;
 assert.deepEqual(safe.state.map(c=>[c.x,c.currentHp]),[[3,20],[3,20]]);
 const large={...mount,size:'Large' as const};
 const wide=dispatchCombatAction(initialCombatantSnapshot([large,{...rider,mountedWidth:2}]),mountedPath,0,
  {...hazardBoard,tileMap:buildTileMap([{x:2,y:1,terrain:'hazard',hazardDC:15,hazardDamage:'3',hazardKind:'trap'}])},{next:()=>0.5}).snapshot;
 assert.deepEqual(wide.state.map(c=>[c.x,c.currentHp]),[[3,17],[3,20]]);
 const descend=(protectedRider=false,protectedMount=false)=>{
  const climbers:Combatant[]=[{...mount,zFt:10,hasCatFall:protectedMount,skillRanks:{acrobatics:2}},{...rider,zFt:10,hasCatFall:protectedRider,skillRanks:{acrobatics:2}}];
  return dispatchCombatAction(initialCombatantSnapshot(climbers),mountedPath,0,{...hazardBoard,
   tileMap:buildTileMap([{x:0,y:0,terrain:'open',elevationFt:10}])},{next:()=>0.5}).snapshot;
 };
 const fallen=descend();
 assert.deepEqual(fallen.state.map(c=>[c.x,c.zFt,c.currentHp]),[[1,0,15],[1,0,15]]);
 assert.equal(fallen.state[0].mountedRiderId,undefined);
 assert.equal(fallen.state[1].mountedOnId,undefined);
 assert.ok(fallen.state.every(c=>c.conditions.some(k=>k.name==='Prone')));
 assert.deepEqual(fallen.receipts[0].events.filter(e=>e.type==='damage.after').map(e=>e.targetIds),[[mount.id],[rider.id]]);
 assert.deepEqual(descend(true).state.map(c=>c.currentHp),[15,20]);
 const thrown=descend(false,true);
 assert.deepEqual(thrown.state.map(c=>[c.x,c.currentHp]),[[1,20],[1,15]]);
 assert.equal(thrown.state[0].mountedRiderId,undefined);
 assert.equal(thrown.state[1].mountedOnId,undefined);
 assert.deepEqual(descend(true,true).state.map(c=>[c.x,c.currentHp]),[[3,20],[3,20]]);
}
