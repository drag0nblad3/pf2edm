import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';

/** Items whose reactions the shared Strike and save windows offer, and where each must be. */
export const REACTION_ITEMS:Readonly<Record<string,'worn'|'held'|'raised'>>={
 'equipment:jYQy2jFxbQL5y36L':'worn', // Cloak of Devouring Thorns
 'equipment:99B5wzvBZ8jZ4Ie7':'worn', // Cindergrass Cloak
 'equipment:4BDf1LVyQyNyOwka':'worn', // Beguiling Crown
 'equipment:KFWi1lxXJi46VDmz':'worn', // Mirror Goggles (Moderate)
 'equipment:E5EtHYETRbRXg4uE':'worn', // Draconal Mask
 'equipment:dlnAvDH2frZF23l8':'held', // Continuum Staff
 'equipment:f13q3i96zu2AfjJ8':'raised', // Spellshock Shield
 'equipment:La9qYc5NHsg423Jb':'raised', // Reflecting Shield
};
/** The worn item itself, invested when it must be. Hands and shields are read where they are kept. */
export function wornReactionSource(item:InventoryItemEntry):string|undefined{
 const source=item.equipmentSourceId&&REACTION_ITEMS[item.equipmentSourceId]==='worn'?lookupEquipment(item.equipmentSourceId):undefined;
 return source&&item.name===source.n&&item.quantity===1&&item.carryState==='worn'&&!item.containerId&&(item.invested||!source.t.includes('invested'))?source.id:undefined;
}
export function ownsReactionItem(actor:Combatant,sourceId:string):boolean{
 if(actor.side!=='pc'||actor.masterCombatantId||actor.battleForm)return false;
 const place=REACTION_ITEMS[sourceId];
 if(place==='worn')return !!actor.carriedItems?.some(i=>i.reactionSourceId===sourceId&&!i.borrowed);
 if(place==='held')return !!actor.carriedItems?.some(i=>i.staffSourceId===sourceId&&!i.borrowed&&!!actor.heldItemHands?.[i.id])||actor.weapons.some(w=>w.equipmentSourceId===sourceId&&!!actor.heldWeaponHands?.[w.id]);
 const shield=actor.shield;
 return place==='raised'&&shield?.equipmentSourceId===sourceId&&actor.shieldHeld===true&&actor.conditions.some(c=>c.name==='Shield Raised')&&shield.currentHp>(shield.brokenThreshold??Math.floor(shield.maxHp/2));
}
