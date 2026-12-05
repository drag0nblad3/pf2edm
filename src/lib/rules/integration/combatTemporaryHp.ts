import type {Combatant} from '../../../types/pf2e';
import {grantTemporaryHp,expireTemporaryHp,type Vitality} from '../effects/vitality';
import {advanceDuration} from '../effects/durations';
type Pool=Pick<Combatant,'tempHp'|'temporaryHpSource'|'temporaryHpExpiresWith'|'temporaryHpExpiresAtStartOf'|'rageTempHp'|'chaliceTempHp'|'hymnTempHpSourceId'>;
function vitality(actor:Pool):Vitality{
 return {hp:0,maxHp:0,temporaryHp:actor.tempHp,temporarySource:actor.temporaryHpSource,dying:0,wounded:0,doomed:0,drained:0,dead:false};
}
/** Exactly one pool, with a stable grant ID. Displaced grants never return. */
export function grantCombatTemporaryHp<T extends Pool>(actor:T,amount:number,source:string,replace=amount>actor.tempHp,expiresWith?:Combatant['temporaryHpExpiresWith'],expiresAtStartOf?:string):T{
 const next=grantTemporaryHp(vitality(actor),amount,source,replace);
 if(!replace)return actor;
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:amount>0?source:undefined,temporaryHpExpiresWith:amount>0?expiresWith:undefined,temporaryHpExpiresAtStartOf:amount>0?expiresAtStartOf:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
export function expireCombatTemporaryHp<T extends Pool>(actor:T,source:string):T{
 if(actor.temporaryHpSource!==source)return actor;
 const next=expireTemporaryHp(vitality(actor),source);
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,temporaryHpExpiresAtStartOf:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
/** Damage consumes the selected pool; its identity survives partial absorption. */
export function settleCombatTemporaryHp<T extends Pool>(actor:T,remaining:number):T{
 return remaining>0?{...actor,tempHp:remaining}:{...actor,tempHp:0,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,temporaryHpExpiresAtStartOf:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}

/** One generic condition-bound expiration, used at live condition boundaries. */
export function reconcileCombatTemporaryHp<T extends Pool & Pick<Combatant,'conditions'>>(actor:T):T{
 const expires=actor.temporaryHpExpiresWith;
 if(!expires||!actor.temporaryHpSource||actor.conditions.some(c=>c.name===expires.name&&c.sourceId===expires.sourceId&&c.applicationId===expires.applicationId))return actor;
 return expireCombatTemporaryHp(actor,actor.temporaryHpSource);
}

/** Expiry is owned by the selected pool, not a specific spell. */
export function expireCombatTemporaryHpAtStart<T extends Pool>(actor:T,ownerIds:readonly string[]):T{
 return actor.temporaryHpSource&&actor.temporaryHpExpiresAtStartOf&&ownerIds.includes(actor.temporaryHpExpiresAtStartOf)?expireCombatTemporaryHp(actor,actor.temporaryHpSource):actor;
}
/** A recorded pool selection is bound to the current recipient pool. A stale
 * selection must not silently overwrite a different source or remaining HP.
 * The transaction caller owns the prompt and authorization of the grant. */
export interface TemporaryHpSelection {
 expectedAmount:number;
 expectedSource?:string;
 choice:'keep'|'replace';
}
export function selectCombatTemporaryHp<T extends Pool>(actor:T,amount:number,source:string,selection:TemporaryHpSelection,expiresWith?:Combatant['temporaryHpExpiresWith'],expiresAtStartOf?:string):T{
 if(selection.expectedAmount!==actor.tempHp||selection.expectedSource!==actor.temporaryHpSource)
  throw Error('Temporary HP selection is stale');
 if(selection.choice!=='keep'&&selection.choice!=='replace')throw Error('Invalid temporary HP selection');
 return grantCombatTemporaryHp(actor,amount,source,selection.choice==='replace',expiresWith,expiresAtStartOf);
}

/** A source-declared benefit may refresh a pool without changing the effect's
 * maximum duration. Condition removal and the next source start both expire it. */
export function grantSustainedTemporaryHp(actor:Combatant,condition:import('../../../types/pf2e').ConditionInstance,selection?:TemporaryHpSelection):Combatant{
 const amount=condition.value??0,owner=condition.sourceId;
 if(condition.sustainBenefit!=='refresh-temporary-hp'||!owner||!Number.isSafeInteger(amount)||amount<=0 )return actor;
 const source=JSON.stringify(['sustain-temp',owner,condition.name,condition.applicationId??null]);
 const expiresWith={name:condition.name,sourceId:owner,applicationId:condition.applicationId};
 if(selection)return selectCombatTemporaryHp(actor,amount,source,selection,expiresWith,owner);
 return grantCombatTemporaryHp(actor,amount,source,amount>=actor.tempHp,expiresWith,owner);
}

/** Legacy chalice grants already carry their exact owner and turn-end clock.
 * Advance that clock at the shared condition boundary, including skipped
 * initiative slots. The selected pool is the only pool that can expire. */
export const CHALICE_TEMP_HP_SOURCE='class:drink-from-the-chalice';
export function expireChaliceTempHp<T extends Pool>(actor:T,endingIds:ReadonlySet<string>):T{
 const grant=actor.chaliceTempHp;
 if(!grant)return actor;
 const source=CHALICE_TEMP_HP_SOURCE+':'+grant.sourceId;
 if(actor.tempHp<=0||actor.temporaryHpSource!==source)return {...actor,chaliceTempHp:undefined};
 if(!endingIds.has(grant.sourceId))return actor;
 const remaining=advanceDuration({kind:'turns',actorId:grant.sourceId,boundary:'end',remaining:grant.turnEndsRemaining},
  {kind:'turn',actorId:grant.sourceId,boundary:'end'});
 return remaining?.kind==='turns'&&remaining.remaining===1?{...actor,chaliceTempHp:{...grant,turnEndsRemaining:1}}:expireCombatTemporaryHp(actor,source);
}
