import type {Combatant} from '../../../types/pf2e';
import {compiledRecurringHealing} from '../effects/compiledRecurringHealing';
import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';

const marker='compiled-sustain-temp';
const grantId=(groupId:string)=>JSON.stringify([marker,groupId]);
/** The effect group owns permission to grant. The existing temporary HP pool
 * owns replacement, absorption and the next-origin-start expiry. No new
 * pool, counter or spell-name dispatch is introduced. */
export function grantCompiledSustainTemporaryHp(actor:Combatant,groupId:string):Combatant{
 const group=actor.compiledEffects?.groups.find(g=>g.id===groupId&&g.duration.kind==='sustained-turn');
 if(!group)return actor;
 const rows=compiledRecurringHealing(actor.compiledEffects,actor.id).filter(r=>r.groupId===groupId&&r.member.temporaryHpOnSustain!==undefined);
 if(rows.length!==1)return actor;
 const amount=rows[0].member.temporaryHpOnSustain!;
 return grantCombatTemporaryHp(actor,amount,grantId(groupId),amount>=actor.tempHp,undefined,group.ownerId);
}
/** Removing the granting group expires only its still-selected pool, never
 * an unrelated replacement grant. Ordinary next-turn expiry remains generic. */
export function reconcileCompiledSustainTemporaryHp(actor:Combatant):Combatant{
 if(!actor.temporaryHpSource)return actor;
 let id:unknown;
 try{id=JSON.parse(actor.temporaryHpSource);}catch{return actor;}
 if(!Array.isArray(id)||id.length!==2||id[0]!==marker||typeof id[1]!=='string')return actor;
 const active=actor.compiledEffects?.groups.some(g=>g.id===id[1]&&g.duration.kind==='sustained-turn');
 return active?actor:expireCombatTemporaryHp(actor,actor.temporaryHpSource);
}
