import type {CombatantSnapshot} from './basicCombatSnapshots';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {activeClassStance,MONK_STANCES} from '../../earlyClassFeatures';

export type PreviousMovementEvidence={actorId:string;actionId:'basic:climb'|'basic:stride'|'basic:leap';receiptId:string};
const qualifies=(id:string):id is PreviousMovementEvidence['actionId']=>id==='basic:climb'||id==='basic:stride'||id==='basic:leap';
/** Only the current, completed root transaction can supply a previous action.
 * Legacy updates advance revision; subordinate movements do not qualify. */
export function previousMovementEvidence(snapshot:CombatantSnapshot):PreviousMovementEvidence|undefined{
 const receipt=snapshot.receipts.at(-1);
 if(snapshot.pending||!receipt||receipt.revision!==snapshot.revision||receipt.status!=='completed'||!qualifies(receipt.request.actionId))return;
 if(!snapshot.state.some(a=>a.id===receipt.request.actorId&&!a.defeated))return;
 return {actorId:receipt.request.actorId,actionId:receipt.request.actionId,receiptId:receipt.request.id};
}
export function rammingHorn(actor:Combatant,weapon:WeaponAttack):boolean{
 return activeClassStance(actor)==='Rushing Goat Stance'&&weapon.requiresStance==='Rushing Goat Stance'&&!weapon.isRanged&&weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed');
}
export function rushingGoatDamage(actor:Combatant,weapon:WeaponAttack,previous?:PreviousMovementEvidence){
 return rammingHorn(actor,weapon)&&previous?.actorId===actor.id&&qualifies(previous.actionId)&&!!previous.receiptId
  ?[{source:MONK_STANCES['Rushing Goat Stance'].sourceId,type:'circumstance' as const,value:weapon.damageDice}]:[];
}
