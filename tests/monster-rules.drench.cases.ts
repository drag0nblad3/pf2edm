import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {drenchRequest,ordinaryFlamesInEmanation,chooseDrench} from '../src/lib/rules/integration/areaFireExtinguish';
import {illuminationCondition,TORCH_SOURCE,LIGHT_SOURCE} from '../src/lib/rules/integration/illumination';

const encounter=defenseEncounter('Living Waterfall');
const actor={...initializeCombatants([],encounter,[])[0],x:2,y:2,zFt:0,size:'Medium' as const,spaceSquares:undefined,actionsRemaining:3,conditions:[]};
const torch=(ownerId:string,id:string,expires=500)=>illuminationCondition({sourceId:TORCH_SOURCE,ownerId,brightRadiusFt:20,dimRadiusFt:40,magical:false,heldHands:1},id,expires);
const light=(ownerId:string)=>illuminationCondition({sourceId:LIGHT_SOURCE,ownerId,brightRadiusFt:20,dimRadiusFt:40,magical:true,untilDailyPreparations:true},'light:'+ownerId);
const target=(id:string,x:number,y:number):Combatant=>({...actor,id,x,y,side:'pc',monsterSaveRoot:undefined,abilities:[],conditions:[torch(id,'torch:'+id),light(id),{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}]});
const candleSource='equipment:Ti4gWILk69LPxKuU',sparklerSource='equipment:hd8D1Dm6aVhMYpEL',glowRodSource='equipment:y4WJY8rCbY6d1MET';
const lamp=(sourceId:string,ownerId:string,brightRadiusFt:number,dimRadiusFt:number,expiry:number)=>illuminationCondition({sourceId,ownerId,brightRadiusFt,dimRadiusFt,magical:false,heldHands:1},sourceId+':'+ownerId,expiry);
const near=target('near',3,2),second=target('second',2,3),far=target('far',6,6);
const expired={...target('expired',1,2),conditions:[torch('expired','expired',100)]};
const tileMap=buildTileMap([]);
const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:100};
const geometry={encounter,tileMap,strike};
const candle={...target('candle',1,2),conditions:[lamp(candleSource,'candle',0,10,200)]};
const sparkler={...target('sparkler',2,1),conditions:[lamp(sparklerSource,'sparkler',10,20,150)]};
// Multiple independent light types on one bearer distinguish combustion
// from mere illumination, and ensure removal does not clear the whole group.
const glow={...near,conditions:[...near.conditions,lamp(glowRodSource,'near',20,60,500)]};
const state=[actor,glow,second,far,expired,candle,sparkler];
assert.deepEqual(ordinaryFlamesInEmanation(state,actor,5,strike).map(f=>f.bearerId),['candle','near','second','sparkler']);
assert.equal(chooseDrench(actor,state,strike),true);
assert.equal(chooseDrench({...actor,actionsRemaining:0},state,strike),false);
const original=initialCombatantSnapshot(state);
const request=drenchRequest('drench',actor.id);
const result=dispatchCombatAction(original,request,0,geometry,{next:()=>{throw Error('Ordinary fire needs no check');}});
assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
const after=result.snapshot.state;
assert.equal(after.find(a=>a.id===actor.id)?.actionsRemaining,2);
assert.equal(after.find(a=>a.id===actor.id)?.attacksThisTurn,actor.attacksThisTurn);
for(const id of ['near','second']){
 const t=after.find(a=>a.id===id)!;
 assert.equal(t.conditions.some(c=>c.sourceId===TORCH_SOURCE),false);
 assert.equal(t.conditions.some(c=>c.sourceId===LIGHT_SOURCE),true);
 assert.equal(t.conditions.some(c=>c.damageType==='bleed'),true);
}
assert.equal(after.find(a=>a.id==='far')?.conditions.some(c=>c.sourceId===TORCH_SOURCE),true);
assert.equal(after.find(a=>a.id==='candle')?.conditions.some(c=>c.sourceId===candleSource),false);
assert.equal(after.find(a=>a.id==='sparkler')?.conditions.some(c=>c.sourceId===sparklerSource),false);
assert.equal(after.find(a=>a.id==='near')?.conditions.some(c=>c.sourceId===glowRodSource),true);
assert.equal(after.find(a=>a.id==='expired')?.conditions.some(c=>c.sourceId===TORCH_SOURCE),true);
const replay=dispatchCombatAction(result.snapshot,request,result.snapshot.revision,geometry,{next:()=>0.5});
assert.equal(replay.snapshot.state.find(a=>a.id===actor.id)?.actionsRemaining,2);
const forged={...actor,abilities:[]};
const denied=dispatchCombatAction(initialCombatantSnapshot([forged,near]),drenchRequest('forged',forged.id),0,geometry,{next:()=>0.5});
assert.equal(denied.snapshot.state.find(a=>a.id===actor.id)?.actionsRemaining,3);
console.log('Drench ordinary flames: source, emanation, debit, replay, unrelated conditions and magical Light preservation.');
