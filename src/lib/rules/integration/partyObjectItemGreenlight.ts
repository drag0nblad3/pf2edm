import {applyCoatingRequest,coatingTargets} from './itemCoating';
import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {RandomSource} from '../core/contracts';
import {dispatchCombatAction,initialCombatantSnapshot} from './basicCombatActions';
import {projectBattlefieldTiles} from './battlefieldObjects';
import {ladderClimbDc,objectItemRequest,objectItemReview,LADDER_CLIMB_DC} from './transformedObjectItems';
import {tileKey} from '../combat/gridGeometry';

type Snapshot=ReturnType<typeof initialCombatantSnapshot>;
type Draw=(start:Snapshot,owner:Combatant,link:NonNullable<Combatant['carriedItems']>[number],g:StrikeGeometry,issues:string[],label:string)=>Snapshot|undefined;
export {objectItemReview};
/** Settle a reviewed transform-into-object activation through the native
 * resolver: draw, activate into an adjacent square, spend the item, free the
 * hand, project the object onto the map, and use it (a ladder lowers the Climb DC). */
export function probeObjectItem(actor:Combatant,target:Combatant,item:NonNullable<Combatant['consumables']>[number],g:StrikeGeometry,issues:string[],draw:Draw,rng:RandomSource){
 const review=objectItemReview(item.equipmentSourceId);
 if(!review){issues.push('bind:object-item-not-reviewed');return false;}
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 if(links.length!==1){issues.push('bind:object-item-physical-stock-unverified');return false;}
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 try{
  const start=draw(initialCombatantSnapshot([actor,target]),actor,links[0],g,issues,'object');
  if(!start)return false;
  const before=start.state.find(c=>c.id===actor.id)!,place={itemId:item.id,x:actor.x,y:actor.y+1};
  const run=dispatchCombatAction(start,objectItemRequest('object-item-probe',actor.id,place),start.revision,geometry,rng);
  if(run.route.route!=='resolver'||run.route.result.status!=='completed'){issues.push('probe:object-item-activation-unavailable');return false;}
  const a=run.snapshot.state.find(c=>c.id===actor.id)!,stock=a.consumables?.find(i=>i.id===item.id);
  if(a.actionsRemaining!==before.actionsRemaining-1||stock?.usedThisSession!==item.usedThisSession+1||a.heldItemHands?.[links[0].id])issues.push('probe:object-item-debit');
  const tiles=projectBattlefieldTiles(g.encounter,run.snapshot.receipts,run.snapshot.state,g.tileMap),placed=tiles.get(tileKey(place.x,place.y));
  if(placed?.objectKind!==review.objectKind||placed.label!==review.label)issues.push('probe:object-item-not-placed');
  if(review.objectKind==='ladder'){
   const top={x:place.x,y:place.y+1};
   tiles.set(tileKey(top.x,top.y),{...top,terrain:'open',elevationFt:review.heightFt});
   const up={points:[{x:place.x,y:place.y,zFt:0},{...top,zFt:review.heightFt}],cost:5,suppressReactions:false};
   if(ladderClimbDc(up,tiles)!==LADDER_CLIMB_DC)issues.push('probe:ladder-climb-dc');
   if(ladderClimbDc({...up,points:[{x:place.x+3,y:place.y,zFt:0},{x:place.x+3,y:place.y+1,zFt:0}]},tiles)!==undefined)issues.push('probe:ladder-climb-scope');
  }
  const again=dispatchCombatAction(run.snapshot,objectItemRequest('object-item-probe:spent',actor.id,{...place,x:actor.x+1}),run.snapshot.revision,geometry,rng);
  if(again.route.route==='resolver'&&again.route.result.status==='completed')issues.push('probe:object-item-exhaustion');
  return issues.length===0;
 }catch(e){issues.push('probe:object-item:'+(e instanceof Error?e.message:String(e)));return false;}
}
/** An owned oil must be drawn, coat something of its owner's and be spent. */
export function probeCoating(actor:Combatant,item:NonNullable<Combatant['consumables']>[number],g:StrikeGeometry,issues:string[]){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[],geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 if(links.length!==1){issues.push('bind:oil-physical-stock-unverified');return false;}
 // Both hands are needed, so begin with nothing else held.
 const ready={...actor,heldWeaponHands:{},heldItemHands:{[links[0].id]:1},shieldHeld:false,freeHands:1,...(links[0].initialContainerId?{unpackedItemIds:[links[0].id]}:{})};
 const start=initialCombatantSnapshot([ready]),[target]=coatingTargets(start.state,actor.id,item.id,g);
 if(!target){issues.push('probe:oil-has-nothing-to-coat');return false;}
 const run=dispatchCombatAction(start,applyCoatingRequest('oil-probe',actor.id,item.id,target),0,geometry,{next:()=>0.999999}),after=run.snapshot.state[0];
 if(run.route.route!=='resolver'||run.route.result.status!=='completed'){issues.push('probe:oil-activation-unavailable');return false;}
 if(after.actionsRemaining!==ready.actionsRemaining-1||after.consumables?.find(i=>i.id===item.id)?.usedThisSession!==item.usedThisSession+1||after.heldItemHands?.[links[0].id])issues.push('probe:oil-debit');
 if(!after.conditions.some(c=>c.name==='Item Coating'&&c.sourceId===item.equipmentSourceId&&c.weaponId===target.weaponId))issues.push('probe:oil-not-applied');
 return !issues.length;
}
