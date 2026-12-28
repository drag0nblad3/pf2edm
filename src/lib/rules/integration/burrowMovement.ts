import type {Combatant} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import {battleFormRank} from './battleFormState';
import {ownedMonsterBurrowSpeed} from './publishedMonsterSpeeds';
import {ownedRuleSpeed} from '../imports/ownedSpeedRules';
import {ownedSenseSource} from './publishedSenseSource';
import {compiledLandings} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {canPlaceFootprint,footprintsOverlap,footprintCells,getTileElevationFt,tileKey,withinCreatureReach} from '../combat/gridGeometry';
import {containedById} from '../effects/internalContainment';
import {combatActionRestrictions} from './combatConditionProjection';
import {movementAllowanceFt} from '../combat/reachability';

export const BURROW='basic:burrow';
const source={id:BURROW,kind:'basic' as const,name:'Burrow'};
export const burrowDefinition:ActionDefinition={id:BURROW,source,automation:'automated',traits:{action:[{id:'move'}]},costs:[{id:BURROW+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:BURROW+':effect',type:BURROW,data:{}}]};
export function burrowRequest(id:string,actorId:string,x:number,y:number,surface:boolean):ActionRequest{return {id,actorId,actionId:BURROW,targetIds:[],choices:{x,y,surface}};}
/** Only the unconditional pinned glossary form with an underground predicate.
 * The existing fast-healing family owns start timing and nonstacking. */
export function undergroundFastHealing(a:Combatant):number|undefined{
 const rows=ownedSenseSource(a)?.abilities?.filter(r=>r.slug==='fast-healing')??[],r=rows[0];
 const owned=a.abilities?.filter(r=>r.ruleSlug==='fast-healing')??[];
 if(rows.length!==1||owned.length!==1||r.action!=='passive'||r.actions!==null||r.traits.length!==0||owned[0].type!=='passive'||owned[0].actions!=='free'||r.text!=='[Reference: FastHealing]'||owned[0].name!==r.name||owned[0].description!=='Published rule (manual unless separately automated): '+r.text)return;
 const amount=Number(/^Fast Healing (\d+) \(While Underground\)$/.exec(r.name)?.[1]);
 return Number.isSafeInteger(amount)&&amount>0?amount:undefined;
}
/** Burrow Speed of a published creature, of a battle form, or of a character's own feats. */
export const reviewedBurrowSpeed=(a:Combatant)=>a.battleForm?battleFormRank(a)?.speeds.burrow:ownedMonsterBurrowSpeed(a)??ownedRuleSpeed(a,'burrow');
type Destination={x:number;y:number;surface:boolean;cost:number};
/** Shallow soil only: full swept footprint, level floor, no water, stone,
 * structures or uncertain hazardous substrate. Vertical transition costs 5 ft.
 * Diagonal paths use alternating 5/10-foot costs and cannot cut corners. */
export function burrowDestinations(state:readonly Combatant[],a:Combatant,g:GroundGeometry|undefined,movementPenaltyFt=0):Destination[]{
 const speed=reviewedBurrowSpeed(a),under=a.burrowDepthFt===5;
 if(!g?.strike||g.strike.turnOwnerId!==a.id||!speed||cannotAct(a)||a.currentHp<=0||a.mountedOnId||a.mountedRiderId||a.masterCombatantId||a.companionKind||containedById(a)||state.some(c=>containedById(c)===a.id)||hasCondition(a,'Flying')||hasCondition(a,'Prone')||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||combatActionRestrictions(a,{id:BURROW,traits:['move']}).length||g.strike.regeneration?.grants.length)return [];
 const budget=movementAllowanceFt(a,state,'stride',speed,5,g.strike.nowSeconds,movementPenaltyFt),floor=a.zFt??0;
 const soil=(x:number,y:number)=>footprintCells({...a,x,y,burrowDepthFt:undefined}).every(p=>{
  const t=g.tileMap.get(tileKey(p.x,p.y));
  return p.x>=0&&p.y>=0&&p.x<g.encounter.gridWidth&&p.y<g.encounter.gridHeight&&getTileElevationFt(p.x,p.y,g.tileMap)===floor&&(!t||!t.objectKind&&(t.terrain==='open'&&(!t.floorMaterial||t.floorMaterial==='earth')||t.floorMaterial==='earth'&&(t.terrain==='difficult'||t.terrain==='greater_difficult')));
 })&&!state.some(c=>c.id!==a.id&&!c.defeated&&c.burrowDepthFt===5&&footprintsOverlap({...a,x,y,burrowDepthFt:undefined},{...c,burrowDepthFt:undefined}));
 if(!soil(a.x,a.y))return [];
 // Track diagonal parity: a longer arrival can have a cheaper next diagonal.
 // Select the lowest total cost for each destination across both parity states.
 const start={x:a.x,y:a.y,cost:under?0:5,parity:0},q=[start],best=new Map([[tileKey(a.x,a.y)+'|0',start.cost]]),destinations=new Map<string,Destination>();
 const remember=(p:Destination)=>{const key=tileKey(p.x,p.y)+'|'+p.surface;if(p.cost<(destinations.get(key)?.cost??Infinity))destinations.set(key,p);};
 while(q.length){
  q.sort((a,b)=>b.cost-a.cost);
  const p=q.pop()!;
  if(p.cost>budget||best.get(tileKey(p.x,p.y)+'|'+p.parity)!==p.cost)continue;
  if(p.cost>0&&(!under||p.x!==a.x||p.y!==a.y))remember({x:p.x,y:p.y,cost:p.cost,surface:false});
  if(under&&p.cost+5<=budget&&canPlaceFootprint({...a,x:p.x,y:p.y,burrowDepthFt:undefined},g.encounter,g.tileMap,state))remember({x:p.x,y:p.y,surface:true,cost:p.cost+5});
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const x=p.x+dx,y=p.y+dy,diagonal=!!dx&&!!dy,parity=diagonal?1-p.parity:p.parity;
   const cost=p.cost+(diagonal&&p.parity?10:5),key=tileKey(x,y)+'|'+parity;
   if(cost>budget||cost>=(best.get(key)??Infinity)||!soil(x,y)||diagonal&&(!soil(x,p.y)||!soil(p.x,y)))continue;
   best.set(key,cost);q.push({x,y,cost,parity});
  }
 }
 const out=[...destinations.values()];
 // Never enter a layer that has no currently legal surface exit.
 return under?out:out.filter(p=>canPlaceFootprint({...a,x:p.x,y:p.y,burrowDepthFt:undefined},g.encounter,g.tileMap,state));
}
export function planBurrowDestination(state:readonly Combatant[],actorId:string,x:unknown,y:unknown,surface:unknown,g?:GroundGeometry,movementPenaltyFt=0){
 const a=state.find(c=>c.id===actorId);
 return a&&typeof surface==='boolean'&&burrowDestinations(state,a,g,movementPenaltyFt).find(d=>d.x===x&&d.y===y&&d.surface===surface);
}
export function applyBurrowChange(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined):Combatant[]{
 const d=change.data,p=planBurrowDestination(state,change.entityId,d.x,d.y,d.surface,g);
 if(change.type!==BURROW||change.source.id!==BURROW||!p||p.cost!==d.cost||Object.keys(d).length!==4)throw Error('Invalid burrow receipt');
 return state.map(c=>c.id===change.entityId?{...c,x:p.x,y:p.y,burrowDepthFt:p.surface?undefined:5}:c);
}
export function chooseBurrow(a:Combatant,state:readonly Combatant[],g?:GroundGeometry):Destination|undefined{
 const under=a.burrowDepthFt===5;
 // One that pounces out of the ground dives with its last action, if nobody is in its reach.
 const pounces=!under&&a.actionsRemaining===1&&compiledLandings.get(publishedRoot(a)??'')?.mode==='leap'&&!state.some(c=>c.side!==a.side&&!c.defeated&&a.weapons.some(w=>!w.isRanged&&withinCreatureReach(a,c,w.reachFt)));
 if(!under&&!pounces&&(!undergroundFastHealing(a)||a.actionsRemaining!==1||a.currentHp>a.maxHp-2))return;
 const choices=burrowDestinations(state,a,g);
 if(under){const surface=choices.filter(c=>c.surface).sort((a,b)=>a.cost-b.cost)[0];return surface??choices.sort((a,b)=>a.cost-b.cost)[0];}
 return choices.filter(c=>!c.surface).sort((a,b)=>a.cost-b.cost)[0];
}
