import type {Combatant} from '../../../types/pf2e';
import {grantTemporaryHp,expireTemporaryHp,type Vitality} from '../effects/vitality';
type Pool=Pick<Combatant,'tempHp'|'temporaryHpSource'|'rageTempHp'|'chaliceTempHp'|'hymnTempHpSourceId'>;
function vitality(actor:Pool):Vitality{
 return {hp:0,maxHp:0,temporaryHp:actor.tempHp,temporarySource:actor.temporaryHpSource,dying:0,wounded:0,doomed:0,drained:0,dead:false};
}
/** Exactly one pool, with a stable grant ID. Displaced grants never return. */
export function grantCombatTemporaryHp<T extends Pool>(actor:T,amount:number,source:string,replace=amount>actor.tempHp):T{
 const next=grantTemporaryHp(vitality(actor),amount,source,replace);
 if(!replace)return actor;
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:amount>0?source:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
export function expireCombatTemporaryHp<T extends Pool>(actor:T,source:string):T{
 if(actor.temporaryHpSource!==source)return actor;
 const next=expireTemporaryHp(vitality(actor),source);
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
/** Damage consumes the selected pool; its identity survives partial absorption. */
export function settleCombatTemporaryHp<T extends Pool>(actor:T,remaining:number):T{
 return remaining>0?{...actor,tempHp:remaining}:{...actor,tempHp:0,temporaryHpSource:undefined,rageTempHp:false,chaliceTempHp:undefined,hymnTempHpSourceId:undefined};
}
