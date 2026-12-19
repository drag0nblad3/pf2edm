import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {footprintCells,getPf2eDistanceFt,tileKey} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {objectStrikeWeapon,rollObjectStrikeSeries} from './objectStrike';
import {resolveObjectDamage} from '../resolution/objectDurability';
import {bindPublishedObjectStrikeActivity} from './publishedObjectStrikeActivity';
import {equalJson} from '../core/predicates';

export const OBJECT_STRIKE_ACTIVITY='creature:object-strike-series';
export const OBJECT_STRIKE_CHANGE='battlefield.object-strike-series';
const source={id:OBJECT_STRIKE_ACTIVITY,kind:'creature' as const,name:'Wreck'};
export const objectStrikeActivityDefinition:ActionDefinition={id:OBJECT_STRIKE_ACTIVITY,source,automation:'automated',traits:{action:[]},costs:[{id:OBJECT_STRIKE_ACTIVITY+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:OBJECT_STRIKE_ACTIVITY+':object',type:OBJECT_STRIKE_CHANGE,data:{}}]};
export const objectStrikeActivityRequest=(id:string,actorId:string,x:number,y:number):ActionRequest=>({id,actorId,actionId:OBJECT_STRIKE_ACTIVITY,targetIds:[],choices:{x,y}});
function plan(actor:Combatant|undefined,x:unknown,y:unknown,encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 if(!actor||actor.defeated||actor.currentHp<=0||actor.zFt!==0||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||typeof x!=='number'||typeof y!=='number')return;
 const tile=tiles.get(tileKey(x,y)),o=tile?.durableObject,p=bindPublishedObjectStrikeActivity(actor,encounter);
 if(!o||tile?.terrain!=='cover'||!p||o.hp<=0||!o.sourceId)return;
 const origin=footprintCells(actor).find(c=>getPf2eDistanceFt(c.x,c.y,x,y)<=5&&!checkLineAndCover(c.x,c.y,x,y,tiles).blocked);
 if(!origin)return;
 const distanceFt=getPf2eDistanceFt(origin.x,origin.y,x,y);
 if(p.weaponIds.some(id=>!objectStrikeWeapon(actor,id,distanceFt,encounter)))return;
 return {p,o,x,y,originX:origin.x,originY:origin.y,target:{id:'object:'+tileKey(x,y),sourceId:o.sourceId,ac:o.ac,distanceFt,lineOfEffect:true,criticalImmune:true,precisionImmune:true}};
}
export function chooseBattlefieldObjectStrike(actor:Combatant,encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 if(actor.actionsRemaining<1||!bindPublishedObjectStrikeActivity(actor,encounter))return;
 return [...tiles.values()].filter(t=>t.durableObject).map(t=>plan(actor,t.x,t.y,encounter,tiles)).find(p=>p!==undefined);
}
function settle(actor:Combatant,x:unknown,y:unknown,g:StrikeGeometry,roll:DieRoller){
 const p=plan(actor,x,y,g.encounter,g.tileMap);if(!p)return;
 const rolls:number[]=[];
 const result=rollObjectStrikeSeries(actor,p.p.weaponIds,p.target,g.encounter,s=>{const r=roll(s);rolls.push(r);return r;});
 if(!result)return;
 const damage=resolveObjectDamage(p.o,result.amount);
 return {x:p.x,y:p.y,originX:p.originX,originY:p.originY,sourceId:p.o.sourceId,sourceAbility:p.p.root+'/item:'+p.p.item,rolls,amount:result.amount,beforeHp:p.o.hp,afterHp:damage.object.hp};
}
export function createBattlefieldObjectStrikeHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{const a=state.find(c=>c.id===i.action.context.actorId);return g&&a&&g.turnOwnerId===a.id&&plan(a,i.action.context.facts['object.x'],i.action.context.facts['object.y'],g.encounter,g.tileMap)?a:undefined;};
 return {type:OBJECT_STRIKE_CHANGE,validate(state,i){return read(state,i)?[]:[{code:'object-strike-unavailable',ruleId:OBJECT_STRIKE_ACTIVITY,message:'Requires a reachable durable unattended object and owned activity'}];},begin(state,i,rng){
  const a=read(state,i),f=i.action.context.facts,d=a&&g&&settle(a,f['object.x'],f['object.y'],g,dieRollerFromRandom(rng));
  if(!d)throw Error('Object Strike unavailable');
  const change:StateChange={id:i.occurrenceId,type:OBJECT_STRIKE_CHANGE,entityId:a!.id,source,data:d};
  return {status:'continue',changes:[change],events:[],trace:[]};
 }};
}
export function applyBattlefieldObjectStrikeChange(state:readonly Combatant[],c:StateChange,g:StrikeGeometry|undefined){
 const a=state.find(x=>x.id===c.entityId),rolls=c.data.rolls;let i=0;
 if(!a||!g||g.turnOwnerId!==a.id||!Array.isArray(rolls)||JSON.stringify(c.source)!==JSON.stringify(source))throw Error('Invalid object Strike receipt');
 const result=settle(a,c.data.x,c.data.y,g,s=>{const v=rolls[i++];if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1||v>s)throw Error('Invalid object Strike die');return v;});
 if(!result||i!==rolls.length||!equalJson(result,c.data))throw Error('Invalid object Strike settlement');
 return [...state];
}
/** Project only committed terrain mutations, from the authored object and its
 * previous HP. The live mutation validates all dice before publication. */
export function projectBattlefieldObjectStrike(encounter:CombatEncounterData,tiles:Map<string,GridTile>,r:TransactionReceipt,actors:readonly Combatant[]){
 const c=r.changes.filter(c=>c.type===OBJECT_STRIKE_CHANGE);
 if(r.request.actionId!==OBJECT_STRIKE_ACTIVITY||r.status!=='completed'||c.length!==1)throw Error('Invalid battlefield object receipt');
 const {x,y,originX,originY,sourceId,sourceAbility,amount,beforeHp,afterHp}=c[0].data;
 const a=actors.find(a=>a.id===r.request.actorId),p=a&&bindPublishedObjectStrikeActivity(a,encounter,true);
 if(!p||c[0].entityId!==a!.id||JSON.stringify(c[0].source)!==JSON.stringify(source)||sourceAbility!==p.root+'/item:'+p.item||
 typeof x!=='number'||typeof y!=='number'||typeof originX!=='number'||typeof originY!=='number'||![x,y,originX,originY].every(Number.isSafeInteger)||x!==r.request.choices?.x||y!==r.request.choices?.y||getPf2eDistanceFt(originX,originY,x,y)>5||checkLineAndCover(originX,originY,x,y,tiles).blocked)throw Error('Invalid object Strike authority');
 const key=tileKey(x,y),tile=tiles.get(key),o=tile?.durableObject;
 if(!o||o.sourceId!==sourceId||o.hp!==beforeHp||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<0||resolveObjectDamage(o,amount).object.hp!==afterHp)throw Error('Invalid object durability delta');
 const next=new Map(tiles);
 if(afterHp===0){const {durableObject,label,spriteId,...ground}=tile!;next.set(key,{...ground,terrain:'open',blocksLight:false});}
 else next.set(key,{...tile!,durableObject:{...o,hp:afterHp as number}});
 return next;
}
