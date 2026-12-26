import type {Combatant} from '../../../types/pf2e';
import {lookupEquipmentByName} from '../../equipmentCompendium';
import {changeOrdinaryHeldItem} from '../../combatCarriedItems';
import {normItemName} from '../../inventorySynthesis';
import {equipWeapon,weaponHeld} from '../../playerEquipmentRules';
import {ownsCoreFinishFeat} from './classFeatsL4CoreFinish';

/** Call Wizardly Tools (feats:9j90iE61ZToFR8cu): the bonded item appears in the
 * wizard's free hand, out of a pack or off the ground. The spellbook does
 * nothing in a fight, so only the bonded item is called. */
const heavy=(name:string)=>{const bulk=lookupEquipmentByName(name)?.bulk;return typeof bulk==='number'&&bulk>1;};
export function callWizardlyTools(actor:Combatant):{hands:Partial<Combatant>;name:string}|{issue:string}{
 const bond=actor.daily?.arcaneBond;
 if(!ownsCoreFinishFeat(actor,'callWizardlyTools'))return {issue:'Call Wizardly Tools is not acquired'};
 if(!bond||bond.familiarId||!actor.arcaneBondItem)return {issue:'You need a bonded item. Choose one at your daily preparations'};
 if(heavy(bond.itemName))return {issue:'Your bonded item is over 1 Bulk'};
 const weapon=actor.weapons.find(w=>normItemName(w.name)===normItemName(bond.itemName)),item=weapon?undefined:actor.carriedItems?.find(i=>i.id===bond.itemId);
 if(weapon?weaponHeld(actor,weapon):item&&actor.heldItemHands?.[item.id])return {issue:'You already hold your bonded item'};
 if(!weapon&&!item)return {issue:'Your bonded item is not one you hold in your hands'};
 const hands=weapon?equipWeapon(actor,weapon,true):changeOrdinaryHeldItem(actor,item!.id,true);
 return hands?{hands,name:bond.itemName}:{issue:'You need a free hand for your bonded item'};
}
