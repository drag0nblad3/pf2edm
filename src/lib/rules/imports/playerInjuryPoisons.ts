import {lookupEquipment} from '../../equipmentCompendium';
import {compiledInjuryPoison} from './compiledPoisons';

/** The affliction of an owned injury poison, by equipment ID. Each one is
 * applied to a weapon and delivered by a Strike; the affliction's source item
 * is the equipment ID itself. */
export function playerInjuryPoison(equipmentId:string){
 const poison=compiledInjuryPoison(equipmentId),row=poison&&lookupEquipment(equipmentId);
 if(!poison||!row)return;
 const {itemId,slug,...rest}=poison;
 return {source:{rootId:'equipment',itemId,slug},...rest,sourceLevel:row.l,originTraits:[] as string[]};
}
export const isPlayerInjuryPoison=(equipmentId:string|undefined)=>!!equipmentId&&!!playerInjuryPoison(equipmentId);
