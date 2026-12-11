import type {Combatant,DamagePacket} from '../../../types/pf2e';
import {compiledRecurringHealing} from '../effects/compiledRecurringHealing';
import {regenerationPreventsDeath,suppressRegenerationFromDamage,type RegenerationGrant} from './regeneration';

function rows(actor:Combatant){
 return compiledRecurringHealing(actor.compiledEffects,actor.id).filter(r=>r.member.family==='regeneration'&&
  (r.member.eligibility==='any'||r.member.eligibility==='living'&&!actor.voidHealing&&!actor.traits?.includes('undead')&&!actor.traits?.includes('construct')));
}
export function compiledRegenerationGrants(actor:Combatant):RegenerationGrant[]{
 return rows(actor).map(r=>({recipientId:actor.id,sourceId:r.id,amount:r.member.amount,deactivationTypes:r.member.deactivationTypes!,activation:'active'}));
}
/** The existing regeneration kernel evaluates exact active grants and actual
 * damage facts. Dynamic spell suppression is an owned occurrence's ordinary
 * end-boundary clock, not a second encounter authority or turn counter. */
export function compiledRegenerationPreventsDeath(actor:Combatant):boolean{
 const grants=compiledRegenerationGrants(actor);
 return grants.length>0&&regenerationPreventsDeath(grants,rows(actor).filter(r=>r.suppressedUntil).map(r=>({recipientId:actor.id,sourceId:r.id,throughTurnEnd:1})),actor.id);
}
export function suppressCompiledRegeneration(actor:Combatant,packets:readonly DamagePacket[],turnOwnerId:string|undefined):Combatant{
 const grants=compiledRegenerationGrants(actor);
 if(!grants.length)return actor;
 if(!turnOwnerId)throw Error('Regeneration damage requires authoritative turn owner');
 const affected=new Set(suppressRegenerationFromDamage(grants,[],actor.id,packets,0).map(r=>r.sourceId));
 if(!affected.size)return actor;
 return {...actor,compiledEffects:{...actor.compiledEffects!,recurringHealing:actor.compiledEffects!.recurringHealing!.map(r=>affected.has(r.id)?{...r,suppressedUntil:{kind:'turns' as const,actorId:actor.id,boundary:'end' as const,remaining:Math.max(r.suppressedUntil?.remaining??0,turnOwnerId===actor.id?2:1)}}:r)}};
}
