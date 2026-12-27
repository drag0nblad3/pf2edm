import {lookupEquipment} from '../../equipmentCompendium';
import {compiledInjuryPoison} from './compiledPoisons';
import {extendPoisonMaximum} from '../effects/afflictions';

/** Marks a dose made by an alchemist with Tenacious Toxins in its source item id. */
export const TENACIOUS_DOSE='#tenacious';

/** The affliction of an owned injury poison, by equipment ID. Each one is
 * applied to a weapon and delivered by a Strike; the affliction's source item
 * is the equipment ID itself. */
export function playerInjuryPoison(sourceItemId:string){
 const tenacious=sourceItemId.endsWith(TENACIOUS_DOSE),equipmentId=tenacious?sourceItemId.slice(0,-TENACIOUS_DOSE.length):sourceItemId;
 const poison=compiledInjuryPoison(equipmentId),row=poison&&lookupEquipment(equipmentId);
 if(!poison||!row)return;
 const {itemId,slug,...rest}=poison;
 return {source:{rootId:'equipment',itemId,slug},...rest,...(tenacious?{review:{...rest.review,definition:extendPoisonMaximum(rest.review.definition)}}:{}),sourceLevel:row.l,originTraits:[] as string[]};
}
export const isPlayerInjuryPoison=(equipmentId:string|undefined)=>!!equipmentId&&!!playerInjuryPoison(equipmentId);
