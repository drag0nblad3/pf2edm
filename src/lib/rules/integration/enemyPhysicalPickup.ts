import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {planGroundMovement,projectGroundMove,type GroundGeometry} from './groundMovement';
import {computeReachableCells} from '../combat/reachability';
import {availableHands} from '../../playerEquipmentRules';
import type {RuleSnapshot} from '../core/transactions';
import {standalonePhysicalBinding,physicalGripKey,physicalModeReady} from './physicalWeaponModes';
import {PICKUP_PHYSICAL,projectExpendedPhysicalCopies,physicalGroundCell,physicalLandingChoiceIssue,type PhysicalGroundCell} from './physicalGroundInventory';
import {planEquipmentAction} from './equipmentActions';
import {footprintCells,getTileElevationFt,getPf2eDistanceFt3D} from '../combat/gridGeometry';

/** Project committed ground authority only for a relevant actor. A failed
 * projection never permits the AI to invent or recover a physical copy. */
export function enemyPickupGeometry(snapshot:RuleSnapshot<Combatant[]>,actor:Combatant,g:GroundGeometry):GroundGeometry{
 if(!g.strike||!standalonePhysicalBinding(actor))return g;
 try{return {...g,physicalGroundCopies:projectExpendedPhysicalCopies(snapshot,g.encounter,g.strike.round)};}
 catch{return {...g,physicalGroundCopies:undefined};}
}
export function chooseEnemyPickup(actor:Combatant,state:readonly Combatant[],g?:GroundGeometry){
 if(!g?.physicalGroundCopies?.length||actor.side!=='enemy'||actor.actionsRemaining<1)return;
 const binding=standalonePhysicalBinding(actor);
 if(!binding)return;
 const weapon=actor.weapons.find(w=>w.id===physicalGripKey(binding));
 if(!weapon||physicalModeReady(actor,binding,weapon))return;
 // Prefer drawing a carried spare when available. Recovery is only for an
 // actually placed, owner-bound item which can be picked up now.
 if(planEquipmentAction(state,actor.id,'basic:draw',{kind:'weapon',weaponId:weapon.id},g).route==='resolver')return;
 for(const copy of g.physicalGroundCopies){
  if(copy.ownerId!==actor.id||!copy.landing)continue;
  const selection={kind:'weapon' as const,weaponId:weapon.id,groundItemId:copy.id};
  if(planEquipmentAction(state,actor.id,PICKUP_PHYSICAL,selection,g).route==='resolver')return {type:'pickup' as const,weapon,groundItemId:copy.id};
 }
}

/** Deterministic GM convention: land a thrown physical weapon on a legal
 * square of the target's ground footprint, on a hit or miss. If no such
 * square is available, leave the copy unplaced for adjudication. */
export function enemyPhysicalLanding(actor:Combatant,weapon:WeaponAttack,target:Combatant,g?:GroundGeometry):PhysicalGroundCell|undefined{
 const binding=standalonePhysicalBinding(actor);
 if(!g?.strike||!binding||weapon.id!==binding.thrownId||g.strike.turnOwnerId!==actor.id)return;
 for(const {x,y} of footprintCells(target)){
  const cell=physicalGroundCell({x,y,zFt:getTileElevationFt(x,y,g.tileMap)},g.encounter,g.tileMap);
  if(cell&&target.zFt===cell.zFt&&!physicalLandingChoiceIssue(actor,weapon.id,cell,g.encounter,g.tileMap))return cell;
 }
}

/** A weapon thrown at a wall falls at its foot, on the thrower's side. */
export function wallThrowLanding(actor:Combatant,weapon:WeaponAttack,at:{x:number;y:number},g?:GroundGeometry):PhysicalGroundCell|undefined{
 const cells=[at,...[[0,-1],[-1,0],[1,0],[0,1]].map(([dx,dy])=>({x:at.x+dx,y:at.y+dy}))];
 const near=cells.sort((a,b)=>Math.hypot(a.x-actor.x,a.y-actor.y)-Math.hypot(b.x-actor.x,b.y-actor.y));
 for(const {x,y} of near){
  const cell=g&&enemyPhysicalLanding(actor,weapon,{...actor,x,y,size:'Medium',zFt:getTileElevationFt(x,y,g.tileMap)},g);
  if(cell)return cell;
 }
}

/** Search at most two Strides ahead, but return only the first paid move. */
export function chooseEnemyPickupApproach(actor:Combatant,state:readonly Combatant[],g?:GroundGeometry){
 return pickupApproach(actor,state,g,true);
}
function pickupApproach(actor:Combatant,state:readonly Combatant[],g:GroundGeometry|undefined,lookahead:boolean):{type:'move';moveMode:'stride';destX:number;destY:number}|undefined{
 if(!g?.strike||g.strike.turnOwnerId!==actor.id||!g.physicalGroundCopies?.length||actor.side!=='enemy'||actor.actionsRemaining<1||availableHands(actor)<1)return;
 const binding=standalonePhysicalBinding(actor),weapon=binding&&actor.weapons.find(w=>w.id===physicalGripKey(binding));
 if(!binding||!weapon||physicalModeReady(actor,binding,weapon)||planEquipmentAction(state,actor.id,'basic:draw',{kind:'weapon',weaponId:weapon.id},g).route==='resolver')return;
 const copies=g.physicalGroundCopies.filter(c=>c.ownerId===actor.id&&c.landing&&c.weaponId===binding.thrownId);
 if(!copies.length)return;
 const cells=computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride');
 const options=[...cells].map(([key,cell])=>({xy:key.split(',').map(Number),cost:cell.cost})).filter(({xy:[x,y]})=>x!==actor.x||y!==actor.y).sort((a,b)=>a.cost-b.cost||a.xy[0]-b.xy[0]||a.xy[1]-b.xy[1]);
 for(const {xy:[x,y]} of options){
  const zFt=getTileElevationFt(x,y,g.tileMap);
  if(!copies.some(c=>footprintCells({...actor,x,y}).some(p=>getPf2eDistanceFt3D(p.x,p.y,zFt,c.landing!.x,c.landing!.y,c.landing!.zFt)<=5)))continue;
  const plan=planGroundMovement(state,actor.id,'stride',x,y,g);
  if(plan.route!=='resolver'||plan.path.length<2)continue;
  const projected=projectGroundMove(state,actor.id,plan,g),moved=projected.find(c=>c.id===actor.id);
  if(moved&&chooseEnemyPickup(moved,projected,g))return {type:'move',moveMode:'stride',destX:x,destY:y};
 }
 if(!lookahead)return;
 // Bound additional work. Prefer closer landing squares, but require a
 // real second native Stride and pickup from the projected first endpoint.
 const distance=(x:number,y:number)=>Math.min(...copies.flatMap(c=>footprintCells({...actor,x,y}).map(p=>getPf2eDistanceFt3D(p.x,p.y,getTileElevationFt(x,y,g.tileMap),c.landing!.x,c.landing!.y,c.landing!.zFt))));
 const start=distance(actor.x,actor.y);
 const candidates=options.map(o=>({...o,distance:distance(o.xy[0],o.xy[1])})).filter(o=>o.distance<start).sort((a,b)=>a.distance-b.distance||a.cost-b.cost||a.xy[0]-b.xy[0]||a.xy[1]-b.xy[1]).slice(0,12);
 for(const {xy:[x,y]} of candidates){
  const plan=planGroundMovement(state,actor.id,'stride',x,y,g);
  if(plan.route!=='resolver'||plan.path.length<2)continue;
  const projected=projectGroundMove(state,actor.id,plan,g),moved=projected.find(c=>c.id===actor.id);
  if(moved&&pickupApproach(moved,projected,g,false))return {type:'move',moveMode:'stride',destX:x,destY:y};
 }
}
