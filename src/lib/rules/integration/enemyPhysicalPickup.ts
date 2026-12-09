import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {GroundGeometry} from './groundMovement';
import type {RuleSnapshot} from '../core/transactions';
import {standalonePhysicalBinding,physicalGripKey,physicalModeReady} from './physicalWeaponModes';
import {PICKUP_PHYSICAL,projectExpendedPhysicalCopies,physicalGroundCell,physicalLandingChoiceIssue,type PhysicalGroundCell} from './physicalGroundInventory';
import {planEquipmentAction} from './equipmentActions';
import {footprintCells,getTileElevationFt} from '../combat/gridGeometry';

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
