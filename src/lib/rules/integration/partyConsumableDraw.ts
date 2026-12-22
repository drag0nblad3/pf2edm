import type {Combatant} from '../../../types/pf2e';
import {dispatchCombatAction,equipmentRequest,initialCombatantSnapshot} from './basicCombatActions';
import {availableHands} from '../../playerEquipmentRules';
import {probeCasterSpells} from './spellGreenlight';

const rng={next:()=>0.999999};
type CarriedLink=NonNullable<Combatant['carriedItems']>[number];
/** A full-handed owner frees a hand the way a player would: Stow one held
 * weapon of the needed hands (an Interact action), then Draw the item. */
export function freeHandAndDraw(start:ReturnType<typeof initialCombatantSnapshot>,owner:Combatant,link:CarriedLink,g:import('./atomicStrike').StrikeGeometry,issues:string[],label:string){
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 if(availableHands(owner)<link.hands){
  const weaponId=Object.entries(owner.heldWeaponHands??{}).find(([,hands])=>hands===link.hands)?.[0];
  const stow=weaponId&&dispatchCombatAction(start,equipmentRequest(label+'-probe:stow',owner.id,'basic:stow',{kind:'weapon',weaponId}),start.revision,geometry,rng);
  if(!stow||stow.route.route!=='resolver'||stow.route.result.status!=='completed'){issues.push('probe:'+label+'-free-hand-unavailable');return;}
  if(stow.snapshot.state.find(c=>c.id===owner.id)!.actionsRemaining!==owner.actionsRemaining-1){issues.push('probe:'+label+'-free-hand-debit');return;}
  start=stow.snapshot;
 }
 const draw=dispatchCombatAction(start,equipmentRequest(label+'-probe:draw',owner.id,'basic:draw',{kind:'item',itemId:link.id}),start.revision,geometry,rng);
 if(draw.route.route!=='resolver'||draw.route.result.status!=='completed'){issues.push('probe:'+label+'-draw-unavailable');return;}
 return draw.snapshot;
}
/** A spell scroll is cast, not activated: once drawn, its scroll cast option
 * must settle through the same native spell route as a prepared casting. */
export function probeScrollCast(actor:Combatant,item:NonNullable<Combatant['consumables']>[number],g:import('./atomicStrike').StrikeGeometry,issues:string[]){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 if(links.length!==1||item.quantity<=item.usedThisSession){issues.push('bind:scroll-physical-stock-unverified');return false;}
 const drawn=actor.heldItemHands?.[links[0].id]===links[0].hands?initialCombatantSnapshot([actor]):freeHandAndDraw(initialCombatantSnapshot([actor]),actor,links[0],g,issues,'scroll');
 if(!drawn)return false;
 const reader=drawn.state.find(c=>c.id===actor.id)!;
 const casts=probeCasterSpells(reader,undefined,o=>o.kind==='scroll'&&o.key.endsWith(':'+item.id));
 if(!casts.length){issues.push('probe:scroll-cast-option-unavailable');return false;}
 for(const cast of casts)for(const issue of cast.issues)issues.push('probe:scroll-cast:'+issue);
 if(casts.some(c=>!c.testedModes?.length))issues.push('probe:scroll-cast-untested');
 return !issues.length;
}
