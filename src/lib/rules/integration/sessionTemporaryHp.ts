import type {Combatant} from '../../../types/pf2e';
import {advanceDuration,isValidEffectDuration,type EffectDuration} from '../effects/durations';
import {grantTemporaryHp,expireTemporaryHp,loseHp,type Vitality} from '../effects/vitality';
/** A single source-owned pool with an explicit absolute campaign expiry.
 * Encounter-turn and condition-bound pools cannot cross this boundary
 * without their original lifecycle owner. Zero is represented by absence. */
export type SessionTemporaryHp={amount:number;source:string;duration:Extract<EffectDuration,{kind:'elapsed'}>};
export type SessionTemporaryHpPools=Record<string,SessionTemporaryHp>;
const validTime=(n:number)=>Number.isFinite(n)&&n>=0;
export function validSessionTemporaryHp(value:unknown):value is SessionTemporaryHp{
 if(!value||typeof value!=='object')return false;
 const p=value as SessionTemporaryHp;
 return Number.isSafeInteger(p.amount)&&p.amount>0&&typeof p.source==='string'&&!!p.source.trim()&&
  isValidEffectDuration(p.duration)&&p.duration.kind==='elapsed';
}
export function activeSessionTemporaryHp(pool:SessionTemporaryHp|undefined,nowSeconds:number){
 if(!validTime(nowSeconds)||pool!==undefined&&!validSessionTemporaryHp(pool))throw Error('Invalid session temporary HP clock or pool');
 if(!pool)return;
 const remaining=advanceDuration(pool.duration,{kind:'time',nowSeconds});
 return remaining?pool:undefined;
}
const vitality=(pool:SessionTemporaryHp|undefined):Vitality=>({hp:0,maxHp:0,temporaryHp:pool?.amount??0,temporarySource:pool?.source,dying:0,wounded:0,doomed:0,drained:0,dead:false});
/** Reuse native replace/keep semantics; expiry of a displaced grant never
 * restores the older pool. The grant owner must authorize amount and duration. */
export function selectSessionTemporaryHp(pool:SessionTemporaryHp|undefined,grant:SessionTemporaryHp,nowSeconds:number,replace:boolean){
 const active=activeSessionTemporaryHp(pool,nowSeconds);
 if(!validSessionTemporaryHp(grant)||!activeSessionTemporaryHp(grant,nowSeconds))throw Error('Invalid or expired temporary HP grant');
 const next=grantTemporaryHp(vitality(active),grant.amount,grant.source,replace);
 return replace?{...grant,amount:next.temporaryHp}:active;
}
export function removeSessionTemporaryHp(pool:SessionTemporaryHp|undefined,source:string){
 if(pool!==undefined&&!validSessionTemporaryHp(pool))throw Error('Invalid session temporary HP');
 return expireTemporaryHp(vitality(pool),source).temporaryHp?pool:undefined;
}
/** Exact debit from a native damage result, with no new grant or lifecycle
 * change. An unknown positive combat pool is deliberately not imported. */
export function projectSessionTemporaryHp(pool:SessionTemporaryHp|undefined,before:Combatant,after:Combatant,damage:number,nowSeconds:number):{pool:SessionTemporaryHp|undefined}|undefined{
 if(!validTime(nowSeconds)||pool!==undefined&&!validSessionTemporaryHp(pool)||!Number.isSafeInteger(damage)||damage<0)return;
 const active=activeSessionTemporaryHp(pool,nowSeconds);
 if(before.tempHp!==(active?.amount??0)||before.temporaryHpSource!==active?.source||
  before.temporaryHpTurnDuration||before.temporaryHpExpiresWith||before.rageTempHp||before.hymnTempHpSourceId||
  after.temporaryHpTurnDuration||after.temporaryHpExpiresWith||after.rageTempHp||after.hymnTempHpSourceId)return;
 const expected=loseHp({...vitality(active),hp:damage+1,maxHp:damage+1},damage);
 if(after.tempHp!==expected.temporaryHp||after.temporaryHpSource!==expected.temporarySource)return;
 return {pool:active&&expected.temporaryHp>0?{...active,amount:expected.temporaryHp}:undefined};
}
