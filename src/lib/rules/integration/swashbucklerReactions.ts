import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {hasActionGrant} from '../imports/actionGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {hasCondition} from '../combat/conditionState';
import {extravagantParryBonus} from '../../playerRules';

/** Temporary panache "until the end of your next turn": one turn end if it
 * is someone else's turn now, two if it is the owner's own turn. Permanent
 * panache (no duration) is never shortened; a longer temporary one is kept. */
export function grantTemporaryPanache(actor:Combatant,turnOwnerId:string|undefined):Combatant{
 const rounds=turnOwnerId===actor.id?2:1;
 const existing=actor.conditions.filter(c=>c.name==='Panache');
 if(existing.some(c=>c.durationRounds===undefined||c.durationRounds>=rounds&&c.expiresAt==='end'&&c.expiresOnId===actor.id))return actor;
 const panache:ConditionInstance={name:'Panache',durationRounds:rounds,expiresAt:'end',expiresOnId:actor.id};
 return {...actor,conditions:[...actor.conditions.filter(c=>c.name!=='Panache'),panache]};
}

/** Flashy Dodge (Player Core 2 swashbuckler L1, feats:TnYHtN9gQASqOnii).
 * Trigger: a creature you can see targets you with an attack. Requirements:
 * you aren't encumbered. +2 circumstance AC against the triggering attack;
 * if the Strike misses, panache until the end of your next turn. */
export const FLASHY_DODGE='reaction:flashy-dodge';
export const FLASHY_DODGE_PAYMENT='strike.flashy-dodge';
export const FLASHY_DODGE_PANACHE='strike.flashy-dodge-panache';
const flashySource={id:'feats:TnYHtN9gQASqOnii',kind:'feat' as const,name:'Flashy Dodge'};
const flashyAction={id:FLASHY_DODGE,traits:[] as string[],reaction:true};
export function flashyDodgeEligible(defender:Combatant,attacker:Combatant,canSeeAttacker:boolean,alreadyPaid=false):boolean{
 return defender.side==='pc'&&defender.id!==attacker.id&&!defender.masterCombatantId&&!defender.defeated&&defender.currentHp>0&&canSeeAttacker&&
  !hasCondition(defender,'Encumbered')&&hasActionGrant(defender,FLASHY_DODGE)&&combatReactionEligible(defender,flashyAction,alreadyPaid);
}
export function flashyDodgePayment(id:string,defenderId:string,attackerId:string,eventId:string):StateChange{
 return {id,type:FLASHY_DODGE_PAYMENT,entityId:defenderId,source:flashySource,data:{attackerId,eventId}};
}
export function applyFlashyDodgePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {attackerId,eventId}=change.data;
 const defender=state.find(c=>c.id===change.entityId),attacker=state.find(c=>c.id===attackerId);
 if(change.type!==FLASHY_DODGE_PAYMENT||change.source.id!==flashySource.id||Object.keys(change.data).length!==2||typeof eventId!=='string'||!eventId||
  !defender||!attacker||!hasActionGrant(defender,FLASHY_DODGE)||!combatReactionEligible(defender,flashyAction))throw Error('Invalid Flashy Dodge payment');
 return state.map(c=>c.id===defender.id?spendCombatReaction(c,flashyAction):c);
}
export function flashyDodgePanacheChange(id:string,defenderId:string,turnOwnerId:string|undefined):StateChange{
 return {id,type:FLASHY_DODGE_PANACHE,entityId:defenderId,source:flashySource,data:turnOwnerId===undefined?{}:{turnOwnerId}};
}
export function applyFlashyDodgePanache(state:readonly Combatant[],change:StateChange):Combatant[]{
 const t=state.find(c=>c.id===change.entityId),turn=change.data.turnOwnerId;
 if(change.type!==FLASHY_DODGE_PANACHE||change.source.id!==flashySource.id||!t||turn!==undefined&&typeof turn!=='string'||!hasActionGrant(t,FLASHY_DODGE))throw Error('Invalid Flashy Dodge panache');
 return state.map(c=>c===t?grantTemporaryPanache(c,turn as string|undefined):c);
}

/** Extravagant Parry (feats:WcY7H7mRiK2VDquV): a creature missing you with a
 * Strike while the parry bonus applies grants panache until the end of
 * your next turn. The bonus itself is the 'Extravagant Parry' condition. */
export const EXTRAVAGANT_PARRY_PANACHE='strike.extravagant-parry-panache';
const parrySource={id:'feats:WcY7H7mRiK2VDquV',kind:'feat' as const,name:'Extravagant Parry'};
export function extravagantParryPanacheChange(id:string,defenderId:string,turnOwnerId:string|undefined):StateChange{
 return {id,type:EXTRAVAGANT_PARRY_PANACHE,entityId:defenderId,source:parrySource,data:turnOwnerId===undefined?{}:{turnOwnerId}};
}
export function applyExtravagantParryPanache(state:readonly Combatant[],change:StateChange):Combatant[]{
 const t=state.find(c=>c.id===change.entityId),turn=change.data.turnOwnerId;
 if(change.type!==EXTRAVAGANT_PARRY_PANACHE||change.source.id!==parrySource.id||!t||turn!==undefined&&typeof turn!=='string'||!extravagantParryBonus(t))throw Error('Invalid Extravagant Parry panache');
 return state.map(c=>c===t?grantTemporaryPanache(c,turn as string|undefined):c);
}
