import type {Combatant} from '../../../types/pf2e';
import {compiledRecurringHealing} from '../effects/compiledRecurringHealing';
import {liveEffectRules} from '../imports/liveEffectRules';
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
const lasting='compiled-effect-temp';
/** Temporary Hit Points a spell gives when it takes effect. They end with it. */
export function grantCompiledTemporaryHp(actor:Combatant,groupId:string):Combatant{
 const amounts=liveEffectRules(actor).flatMap(r=>r.groupId!==groupId||r.rule.key!=='TempHP'?[]:r.rule.value==='@actor.level'?[actor.level]:typeof r.rule.value==='number'?[r.rule.value]:[]);
 const amount=Math.max(0,...amounts);
 return amount?grantCombatTemporaryHp(actor,amount,JSON.stringify([lasting,groupId]),amount>actor.tempHp):actor;
}
/** Removing the granting group expires only its still-selected pool, never
 * an unrelated replacement grant. Ordinary next-turn expiry remains generic. */
export function reconcileCompiledSustainTemporaryHp(actor:Combatant):Combatant{
 if(!actor.temporaryHpSource)return actor;
 let id:unknown;
 try{id=JSON.parse(actor.temporaryHpSource);}catch{return actor;}
 if(!Array.isArray(id)||id.length!==2||id[0]!==marker&&id[0]!==lasting||typeof id[1]!=='string')return actor;
 const active=actor.compiledEffects?.groups.some(g=>g.id===id[1]&&(id[0]===lasting||g.duration.kind==='sustained-turn'));
 return active?actor:expireCombatTemporaryHp(actor,actor.temporaryHpSource);
}
