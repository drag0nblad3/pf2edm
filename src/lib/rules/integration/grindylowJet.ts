import {heldBy} from './conditionDependencies';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {ownedSenseSource} from './publishedSenseSource';
import dni from '../../../data/compendium/content-dni.json';
import {combatActionRestrictions} from './combatConditionProjection';
import {waterFootprint} from '../combat/waterMovement';
import {diagonalSteps,footprintStepFits,occupiedSquareKeys,canShareFootprint,tileKey} from '../combat/gridGeometry';
import {applyLegacyMovementPlacement} from '../combat/legacyBoardMovement';
import {reconcileReachBoundConditions} from '../combat/conditionState';
import {equalJson,isJson} from '../core/predicates';

export const GRINDYLOW_JET='creature:grindylow-jet';
export const JET_EFFECT='movement.straight-water';
const root='pathfinder-monster-core:sC4B1pjGrKFXhjOQ';
const source={id:GRINDYLOW_JET,kind:'creature' as const,name:'Jet',origin:root};
const text='Published rule (manual unless separately automated): The grindylow moves up to 60 feet in a straight line through the water without triggering reactions.';
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function ownsGrindylowJet(a:Combatant){
 const published=ownedSenseSource(a);
 const rows=published?.abilities?.filter(v=>v.name==='Jet')??[];
 const owned=a.abilities?.filter(v=>v.name==='Jet'||v.ruleSlug==='jet')??[];
 return published?.id===root&&dni.archiveRevision===a.monsterSaveRoot?.revision&&
  !dni.entries.some(e=>e.status==='DNI'&&(e.id===root||('root' in e&&e.root===root&&'ability' in e&&e.ability==='Jet')))&&
  rows.length===1&&rows[0].action==='action'&&rows[0].actions===2&&equal(rows[0].traits,['move'])&&text==='Published rule (manual unless separately automated): '+rows[0].text&&
  owned.length===1&&owned[0].name==='Jet'&&owned[0].ruleSlug==='jet'&&owned[0].actions===2&&owned[0].type==='manual'&&owned[0].description===text&&equal(owned[0].traits,['move']);
}
type Geometry=Pick<StrikeGeometry,'encounter'|'tileMap'|'turnOwnerId'>;
type PathPoint={x:number;y:number};
export function planJet(a:Combatant,state:readonly Combatant[],g:Geometry,x:number,y:number):PathPoint[]|undefined{
 if(!ownsGrindylowJet(a)||g.turnOwnerId!==a.id||a.defeated||a.currentHp<=0||a.mountedOnId||a.mountedRiderId||a.conditions.some(c=>['Flying','Climbing','Hidden','Undetected','Confused','Fleeing','Controlled','Prone','Grabbed','Restrained','Immobilized'].includes(c.name))||combatActionRestrictions(a,{id:GRINDYLOW_JET,traits:['move']}).length||!waterFootprint(a,g.tileMap))return;
 if(state.some(c=>c.masterCombatantId===a.id||c.conditions.some(k=>heldBy(k,a.id))))return;
 // A digital straight line between grid anchors. Cost uses the existing
 // alternating diagonal convention, including diagonals earlier this turn.
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||y<0||x>=g.encounter.gridWidth||y>=g.encounter.gridHeight)return;
 const dx=x-a.x,dy=y-a.y,n=Math.max(Math.abs(dx),Math.abs(dy));
 if(!n||n>12)return;
 const points:PathPoint[]=[{x:a.x,y:a.y}];
 let cost=0,diag=diagonalSteps(a);
 for(let i=1;i<=n;i++){
  const prev=points[i-1],next={...a,x:a.x+Math.round(dx*i/n),y:a.y+Math.round(dy*i/n)};
  const diagonal=prev.x!==next.x&&prev.y!==next.y;
  cost+=diagonal?(++diag%2===0?10:5):5;
  if(cost>60||!footprintStepFits({...a,...prev},next,g.encounter,g.tileMap)||!waterFootprint(next,g.tileMap)||!canShareFootprint(next,[...state])||occupiedSquareKeys(next).some(k=>!!g.tileMap.get(k)?.objectKind))return;
  points.push({x:next.x,y:next.y});
 }
 return points;
}
export function chooseJet(a:Combatant,state:readonly Combatant[],g:Geometry,target:Combatant,reachable:ReadonlyMap<string,unknown>){
 if(a.actionsRemaining<2||!ownsGrindylowJet(a))return;
 const distance=(x:number,y:number)=>Math.max(Math.abs(x-target.x),Math.abs(y-target.y));
 let best=distance(a.x,a.y),point:PathPoint|undefined;
 for(const k of reachable.keys()){const [x,y]=k.split(',').map(Number);best=Math.min(best,distance(x,y));}
 for(let y=Math.max(0,a.y-12);y<=Math.min(g.encounter.gridHeight-1,a.y+12);y++)for(let x=Math.max(0,a.x-12);x<=Math.min(g.encounter.gridWidth-1,a.x+12);x++){
  const d=distance(x,y);if(d>=best||!planJet(a,state,g,x,y))continue;
  best=d;point={x,y};
 }
 return point;
}
export const jetDefinition:ActionDefinition={id:GRINDYLOW_JET,source,automation:'automated',traits:{action:[{id:'move'}]},costs:[{id:GRINDYLOW_JET+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:GRINDYLOW_JET+':effect',type:JET_EFFECT,data:{rangeFt:60,terrain:'water',straight:true,suppressReactions:true}}]};
export function jetRequest(id:string,actorId:string,x:number,y:number):ActionRequest{return {id,actorId,actionId:GRINDYLOW_JET,targetIds:[],choices:{x,y}};}
export function createJetHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],v:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const ctx=v.action.context,a=state.find(c=>c.id===ctx.actorId),x=ctx.facts['jet.x'],y=ctx.facts['jet.y'];
  if(!a||typeof x!=='number'||typeof y!=='number'||!ctx.instance||ctx.instance.actorId!==a.id||ctx.instance.actionId!==GRINDYLOW_JET||ctx.targetIds.length||v.targetId!==undefined||!equal(v.action.definition,jetDefinition)||!equal(v.effect,jetDefinition.effects[0])||v.occurrenceId!==JSON.stringify([ctx.instance.id,v.effect.id]))return;
  const path=planJet(a,state,g,x,y);if(path)return {a,x,y,path};
 };
 return {type:JET_EFFECT,validate(state,v){return read(state,v)?[]:[{code:'jet-unavailable',ruleId:GRINDYLOW_JET,message:'Exact Jet owner and legal straight aquatic path required',source}];},begin(state,v){
  const p=read(state,v);if(!p)throw Error('Invalid Jet');
  return {status:'continue',changes:[{id:v.occurrenceId,entityId:p.a.id,type:JET_EFFECT,source,data:{x:p.x,y:p.y,fromX:p.a.x,fromY:p.a.y,encounterId:g.encounter.id,path:p.path.map(p=>tileKey(p.x,p.y))}}],events:[],trace:[]};
 }};
}
export function applyJetChange(state:readonly Combatant[],change:StateChange,g:Geometry|undefined):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),d=change.data;
 if(!g||!a||change.type!==JET_EFFECT||!equal(change.source,source)||Object.keys(d).length!==6||typeof d.x!=='number'||typeof d.y!=='number'||d.fromX!==a.x||d.fromY!==a.y||d.encounterId!==g.encounter.id)throw Error('Unbound Jet movement');
 const path=planJet(a,state,g,d.x,d.y);
 if(!path||!equal(d.path,path.map(p=>tileKey(p.x,p.y))))throw Error('Jet path changed');
 let working=[...state];
 for(let i=1;i<path.length;i++){const current=working.find(c=>c.id===a.id)!;const p=path[i];working=reconcileReachBoundConditions(applyLegacyMovementPlacement(working,current,p.x,p.y,current.zFt??0,[tileKey(current.x,current.y),tileKey(p.x,p.y)]));}
 return working;
}
