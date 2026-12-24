import {routeNativeSpellgun} from './nativeSpellgun';
import {applyCoatingRequest,coatingTargets} from './itemCoating';
import {itemSaveActivity,thrownEmanation} from '../effects/compiledItemActivities';
import {routePlayerSaveAbility} from './playerSaveAbilities';
import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {RandomSource} from '../core/contracts';
import {weaponAttackHands} from '../../playerEquipmentRules';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from './basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from './combatPrompt';
import {activateAmmunitionRequest,ammunitionWeapons} from './ammunitionActivation';
import {compiledCoating} from '../effects/compiledCoatings';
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
/** Draw the spellgun, shoot the foe, and see it spent. */
export function probeSpellgun(actor:Combatant,target:Combatant,item:NonNullable<Combatant['consumables']>[number],g:StrikeGeometry,issues:string[],draw:Draw,rng:RandomSource){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 if(links.length!==1){issues.push('bind:spellgun-physical-stock-unverified');return false;}
 const start=actor.heldItemHands?.[links[0].id]?initialCombatantSnapshot([actor,target]):draw(initialCombatantSnapshot([actor,target]),actor,links[0],g,issues,'spellgun');
 if(!start)return false;
 const run=routeNativeSpellgun(initialCombatantSnapshot(start.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c)),'spellgun-probe',actor.id,target.id,{itemId:item.id},g,rng);
 if(run.kind!=='native'||run.result.status!=='completed'){issues.push('probe:spellgun:'+(run.kind==='native'?run.result.status:run.reason));return false;}
 const after=run.result.snapshot.state.find(c=>c.id===actor.id)!;
 if(after.actionsRemaining!==1||after.consumables?.find(i=>i.id===item.id)?.usedThisSession!==item.usedThisSession+1||after.heldItemHands?.[links[0].id])issues.push('probe:spellgun-debit');
 return !issues.length;
}
/** Draw the item, use it where its area reaches a foe, and see it spent. */
export function probeItemActivity(actor:Combatant,target:Combatant,item:NonNullable<Combatant['consumables']>[number],g:StrikeGeometry,issues:string[],draw:Draw,rng:RandomSource){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[],activity=itemSaveActivity(item.equipmentSourceId),foe={...target,saves:target.saves??{fortitude:0,reflex:0,will:0}};
 if(links.length!==1||!activity||!item.equipmentSourceId){issues.push('bind:activity-item-physical-stock-unverified');return false;}
 const start=actor.heldItemHands?.[links[0].id]?initialCombatantSnapshot([actor,foe]):draw(initialCombatantSnapshot([actor,foe]),actor,links[0],g,issues,'activity-item');
 if(!start)return false;
 const ready=start.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c),aimed=activity.target.kind==='area'&&(activity.target.shape!=='emanation'||thrownEmanation(activity.target));
 const run=routePlayerSaveAbility(initialCombatantSnapshot(ready),'activity-item-probe',actor.id,{kind:'item-activity',sourceId:item.equipmentSourceId,...(aimed?{aim:{x:foe.x,y:foe.y}}:{})},g,rng);
 if(run.kind!=='native'||run.result.status!=='completed'){issues.push('probe:activity-item:'+(run.kind==='native'?run.result.status:run.reason));return false;}
 const after=run.result.snapshot.state.find(c=>c.id===actor.id)!;
 if(after.actionsRemaining!==3-activity.actions||after.consumables?.find(i=>i.id===item.id)?.usedThisSession!==item.usedThisSession+1||after.heldItemHands?.[links[0].id])issues.push('probe:activity-item-debit');
 if(!run.result.receipt.events.some(e=>e.type==='check.degree'&&e.targetIds[0]===foe.id))issues.push('probe:activity-item-save');
 return !issues.length;
}
/** Activate a piece for the owner's own fitting weapon and shoot it. */
export function probeAmmunition(actor:Combatant,target:Combatant,item:NonNullable<Combatant['consumables']>[number],g:StrikeGeometry,issues:string[]){
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g},random={next:()=>0.999999};
 const armed=actor.weapons.map(w=>({...actor,heldWeaponHands:{[w.id]:Math.max(1,weaponAttackHands(w))},heldItemHands:{},freeHands:2-Math.max(1,weaponAttackHands(w)),shieldHeld:false,weapons:actor.weapons.map(x=>x.id===w.id?{...x,loaded:true}:x)}));
 const foe={...target,saves:target.saves??{fortitude:0,reflex:0,will:0}};
 const ready=armed.find(a=>ammunitionWeapons([a],a.id,item.id,g).length);
 if(!ready){issues.push('probe:no-owned-weapon-shoots-it');return false;}
 const [weapon]=ammunitionWeapons([ready],ready.id,item.id,g);
 let run=dispatchCombatAction(initialCombatantSnapshot([ready,foe]),activateAmmunitionRequest('ammunition-probe',ready,item.id,weapon.id),0,geometry,random);
 if(run.route.route!=='resolver'||run.route.result.status!=='completed'){issues.push('probe:ammunition-activation-unavailable');return false;}
 run=dispatchCombatAction(run.snapshot,strikeRequest('ammunition-probe:strike',ready.id,target.id,weapon.id),run.snapshot.revision,geometry,random);
 for(let i=0;run.snapshot.pending&&i<20;i++){
  const prompt=pendingCombatPrompt(run.snapshot)!;
  run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,prompt.requiredChoice?prompt.choices[0].id:null),run.snapshot.revision,geometry,random);
 }
 if(run.route.route!=='resolver'||run.route.result.status!=='completed'){issues.push('probe:ammunition-strike-unavailable');return false;}
 const after=run.snapshot.state.find(c=>c.id===ready.id)!;
 if(after.actionsRemaining!==ready.actionsRemaining-2||after.consumables?.find(i=>i.id===item.id)?.usedThisSession!==item.usedThisSession+1)issues.push('probe:ammunition-debit');
 return !issues.length;
}
/** An owned oil must be drawn, coat something of its owner's and be spent. */
export function probeCoating(actor:Combatant,item:NonNullable<Combatant['consumables']>[number],g:StrikeGeometry,issues:string[]){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[],geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 if(links.length!==1){issues.push('bind:oil-physical-stock-unverified');return false;}
 // Both hands are needed, so begin with nothing else held.
 const ready={...actor,heldWeaponHands:{},heldItemHands:{[links[0].id]:1},shieldHeld:false,freeHands:1,...(links[0].initialContainerId?{unpackedItemIds:[links[0].id]}:{})};
 const start=initialCombatantSnapshot([ready]),[target]=coatingTargets(start.state,actor.id,item.id,g);
 if(!target){issues.push('probe:oil-has-nothing-to-coat');return false;}
 const coating=compiledCoating(item.equipmentSourceId),run=dispatchCombatAction(start,applyCoatingRequest('oil-probe',actor.id,item,target),0,geometry,{next:()=>0.999999}),after=run.snapshot.state[0];
 if(run.route.route!=='resolver'||run.route.result.status!=='completed'){issues.push('probe:oil-activation-unavailable');return false;}
 if(after.actionsRemaining!==ready.actionsRemaining-(coating?.actions??1)||after.consumables?.find(i=>i.id===item.id)?.usedThisSession!==item.usedThisSession+1||after.heldItemHands?.[links[0].id])issues.push('probe:oil-debit');
 if(coating?.seconds&&!after.conditions.some(c=>c.name==='Item Coating'&&c.sourceId===item.equipmentSourceId&&c.weaponId===target.weaponId))issues.push('probe:oil-not-applied');
 return !issues.length;
}
