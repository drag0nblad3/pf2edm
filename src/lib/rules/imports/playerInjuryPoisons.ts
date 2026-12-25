import type {NumericModifier} from '../resolution/modifiers';
import {lookupEquipment} from '../../equipmentCompendium';
import {compiledInjuryPoison} from './compiledPoisons';
import {extendPoisonMaximum} from '../effects/afflictions';

/** Marks a dose made by an alchemist with Tenacious Toxins in its source item id. */
export const TENACIOUS_DOSE='#tenacious';

/** Marks a dose tailored to this creature, or to another one (Personalized Poisoning). */
const TAILORED='#tailored',UNSUITED='#unsuited';
export const tailoredDose=(sourceItemId:string,suits:boolean)=>sourceItemId+(suits?TAILORED:UNSUITED);
/** What a dose's own making adds to every save against it. */
export const doseSaveModifiers=(poison:object):readonly NumericModifier[]=>'saveModifiers' in poison?poison.saveModifiers as readonly NumericModifier[]:[];
const without=(id:string,mark:string)=>id.endsWith(mark)?id.slice(0,-mark.length):undefined;

/** The affliction of an owned injury poison, by equipment ID. Each one is
 * applied to a weapon and delivered by a Strike; the affliction's source item
 * is the equipment ID itself. */
export function playerInjuryPoison(sourceItemId:string){
 const suited=without(sourceItemId,TAILORED),unsuited=without(sourceItemId,UNSUITED),dose=suited??unsuited??sourceItemId;
 const equipmentId=without(dose,TENACIOUS_DOSE)??dose,tenacious=equipmentId!==dose;
 const poison=compiledInjuryPoison(equipmentId),row=poison&&lookupEquipment(equipmentId);
 if(!poison||!row)return;
 const {itemId,slug,...rest}=poison;
 return {source:{rootId:'equipment',itemId,slug},...rest,...(tenacious?{review:{...rest.review,definition:extendPoisonMaximum(rest.review.definition)}}:{}),sourceLevel:row.l,originTraits:[] as string[],
  ...(suited||unsuited?{saveModifiers:[{source:'Personalized Poisoning',type:'circumstance' as const,value:suited?-2:2}]}:{})};
}
export const isPlayerInjuryPoison=(equipmentId:string|undefined)=>!!equipmentId&&!!playerInjuryPoison(equipmentId);
