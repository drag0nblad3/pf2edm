import type {Combatant} from '../../../types/pf2e';
import {grantTemporaryHp,expireTemporaryHp,type Vitality} from '../effects/vitality';
type Pool=Pick<Combatant,'tempHp'|'temporaryHpSource'|'temporaryHpExpiresWith'|'rageTempHp'|'chaliceTempHp'|'hymnTempHpSourceId'>;
function vitality(actor:Pool):Vitality{
 return {hp:0,maxHp:0,temporaryHp:actor.tempHp,temporarySource:actor.temporaryHpSource,dying:0,wounded:0,doomed:0,drained:0,dead:false};
}
/** Exactly one pool, with a stable grant ID. Displaced grants never return. */
export function grantCombatTemporaryHp<T extends Pool>(actor:T,amount:number,source:string,replace=amount>actor.tempHp,expiresWith?:Combatant['temporaryHpExpiresWith']):T{
 const next=grantTemporaryHp(vitality(actor),amount,source,replace);
 if(!replace)return actor;
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:amount>0?source:undefined,temporaryHpExpiresWith:amount>0?expiresWith:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
export function expireCombatTemporaryHp<T extends Pool>(actor:T,source:string):T{
 if(actor.temporaryHpSource!==source)return actor;
 const next=expireTemporaryHp(vitality(actor),source);
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
/** Damage consumes the selected pool; its identity survives partial absorption. */
export function settleCombatTemporaryHp<T extends Pool>(actor:T,remaining:number):T{
 return remaining>0?{...actor,tempHp:remaining}:{...actor,tempHp:0,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}

/** One generic condition-bound expiration, used at live condition boundaries. */
export function reconcileCombatTemporaryHp<T extends Pool & Pick<Combatant,'conditions'>>(actor:T):T{
 const expires=actor.temporaryHpExpiresWith;
 if(!expires||!actor.temporaryHpSource||actor.conditions.some(c=>c.name===expires.name&&c.sourceId===expires.sourceId&&c.applicationId===expires.applicationId))return actor;
 return expireCombatTemporaryHp(actor,actor.temporaryHpSource);
}
