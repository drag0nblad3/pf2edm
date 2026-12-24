import {timedConsumableRecurringGrants,timedConsumableFullHealthGrants} from './timedConsumableEffects';
import {compiledMutagen} from '../effects/compiledMutagens';
import {reconcileBattleForm} from './battleFormState';
import type {Combatant} from '../../../types/pf2e';
import {grantTemporaryHp,expireTemporaryHp,effectiveMaxHp,type Vitality} from '../effects/vitality';
import {advanceDuration,isValidEffectDuration,type Boundary,type EffectDuration} from '../effects/durations';
import {removeCompiledEffect} from '../effects/compiledEffects';
/** Its bonus to Will saves lasts only while its temporary Hit Points do. */
export const HELLBREAKERS_RESOLVE='feats:24LBBYT1op52Pm4J';
type TurnDuration=Extract<EffectDuration,{kind:'turns'}>;
type Pool=Pick<Combatant,'tempHp'|'temporaryHpSource'|'temporaryHpExpiresWith'|'temporaryHpTurnDuration'|'rageTempHp'|'hymnTempHpSourceId'>;
function vitality(actor:Pool):Vitality{
 return {hp:0,maxHp:0,temporaryHp:actor.tempHp,temporarySource:actor.temporaryHpSource,dying:0,wounded:0,doomed:0,drained:0,dead:false};
}
/** Exactly one pool, with a stable grant ID. Displaced grants never return. */
export function grantCombatTemporaryHp<T extends Pool>(actor:T,amount:number,source:string,replace=amount>actor.tempHp,expiresWith?:Combatant['temporaryHpExpiresWith'],expiresAtStartOf?:string,duration?:TurnDuration):T{
 const clock:TurnDuration|undefined=expiresAtStartOf?{kind:'turns',actorId:expiresAtStartOf,boundary:'start',remaining:1}:duration;
 if(expiresAtStartOf&&duration||clock&&!isValidEffectDuration(clock))throw Error('Invalid temporary HP duration');
 const next=grantTemporaryHp(vitality(actor),amount,source,replace);
 if(!replace)return actor;
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:amount>0?source:undefined,temporaryHpExpiresWith:amount>0?expiresWith:undefined,temporaryHpTurnDuration:amount>0&&clock?{...clock}:undefined,rageTempHp:false,hymnTempHpSourceId:undefined};
}
export function expireCombatTemporaryHp<T extends Pool>(actor:T,source:string):T{
 if(actor.temporaryHpSource!==source)return actor;
 const next=expireTemporaryHp(vitality(actor),source);
 return {...actor,tempHp:next.temporaryHp,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,temporaryHpTurnDuration:undefined,rageTempHp:false,hymnTempHpSourceId:undefined};
}
/** Damage consumes the selected pool; its identity survives partial absorption. */
export function settleCombatTemporaryHp<T extends Pool>(actor:T,remaining:number):T{
 return remaining>0?{...actor,tempHp:remaining}:{...actor,tempHp:0,temporaryHpSource:undefined,temporaryHpExpiresWith:undefined,temporaryHpTurnDuration:undefined,rageTempHp:false,hymnTempHpSourceId:undefined};
}

/** One generic condition-bound expiration, used at live condition boundaries. */
export function reconcileCombatTemporaryHp<T extends Pool & Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'battleForm'|'compiledEffects'>>>(actor:T):T{
 actor=reconcileBattleForm(actor);
 const spent=actor.compiledEffects?.groups.find(g=>g.sourceId===HELLBREAKERS_RESOLVE&&actor.temporaryHpSource!==HELLBREAKERS_RESOLVE);
 if(spent){const left=removeCompiledEffect(actor.compiledEffects!,spent.id,spent.ownerId).state;actor={...actor,compiledEffects:left.groups.length?left:undefined};}
 const expires=actor.temporaryHpExpiresWith;
 if(!expires||!actor.temporaryHpSource||actor.conditions.some(c=>c.name===expires.name&&c.sourceId===expires.sourceId&&c.applicationId===expires.applicationId))return actor;
 return expireCombatTemporaryHp(actor,actor.temporaryHpSource);
}

/** Expiry is owned by the selected pool, not a specific spell. */
export function advanceCombatTemporaryHp<T extends Pool>(actor:T,ownerIds:ReadonlySet<string>,boundary:Boundary):T{
 const clock=actor.temporaryHpTurnDuration;
 if(!clock)return actor;
 if(actor.tempHp<=0||!actor.temporaryHpSource)return {...actor,temporaryHpTurnDuration:undefined};
 if(!ownerIds.has(clock.actorId)||clock.boundary!==boundary)return actor;
 const next=advanceDuration(clock,{kind:'turn',actorId:clock.actorId,boundary});
 return next?.kind==='turns'?{...actor,temporaryHpTurnDuration:next}:expireCombatTemporaryHp(actor,actor.temporaryHpSource);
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


/** Source-bound recurring temporary HP uses the existing non-stacking pool.
 * Choose the strongest current grant, preserving an equal or larger pool
 * from another source. On expiration the chosen grant disappears, not the
 * unrelated pool. The action/turn transaction owns the timing and replay. */
export function grantRecurringConsumableTemporaryHp(actor:Combatant,sourceId?:string):Combatant{
 if(actor.defeated)return actor;
 const grants=timedConsumableRecurringGrants(actor.conditions,'temporaryHp').filter(g=>sourceId===undefined||g.condition.sourceId===sourceId);
 const strongest=grants.sort((a,b)=>b.amount-a.amount||(a.condition.sourceId??'').localeCompare(b.condition.sourceId??''))[0];
 if(!strongest||strongest.amount<=actor.tempHp)return actor;
 const c=strongest.condition,source=JSON.stringify(['recurring-temporary-hp',actor.id,c.sourceId,c.applicationId]);
 return grantCombatTemporaryHp(actor,strongest.amount,source,true,{name:c.name,sourceId:c.sourceId,applicationId:c.applicationId});
}

/** A full-health grant uses the same single temporary pool and condition-bound
 * lifetime as all other grants; the amount is not a healing transaction. */
function atFullHealth(actor:Combatant):boolean{
 const drained=Math.max(0,...actor.conditions.filter(c=>c.name==='Drained').map(c=>c.value??1));
 const cap=effectiveMaxHp(actor.maxHp,drained,actor.level??1);
 return !actor.defeated&&cap>0&&actor.currentHp===cap;
}
function setFullHealthClock(actor:Combatant,sourceId:string|undefined,since:number|undefined):Combatant{
 let changed=false;
 const conditions=actor.conditions.map(c=>{
  if(c.sourceId!==sourceId||c.name!=='Consumable Effect'||c.fullHpSinceSeconds===since)return c;
  changed=true;
  const {fullHpSinceSeconds:old,...rest}=c;
  return since===undefined?rest:{...rest,fullHpSinceSeconds:since};
 });
 return changed?{...actor,conditions}:actor;
}
function grantFullHealthPool(actor:Combatant,grant:ReturnType<typeof timedConsumableFullHealthGrants>[number]):Combatant{
 const c=grant.condition,source=JSON.stringify(['full-health-temporary-hp',actor.id,c.sourceId,c.applicationId]);
 return grantCombatTemporaryHp(actor,grant.amount,source,grant.amount>actor.tempHp,{name:c.name,sourceId:c.sourceId,applicationId:c.applicationId});
}
/** Start a new condition's initial pool and full-health observation at the
 * actual activation time. Unanchored contexts cannot manufacture elapsed time. */
export function activateFullHealthTemporaryHp(actor:Combatant,sourceId:string|undefined,nowSeconds:number|undefined):Combatant{
 const grant=timedConsumableFullHealthGrants(actor.conditions).find(g=>g.condition.sourceId===sourceId);
 if(!grant)return actor;
 const now=Number.isSafeInteger(nowSeconds)&&nowSeconds!>=0?nowSeconds:undefined;
 return setFullHealthClock(grantFullHealthPool(actor,grant),sourceId,atFullHealth(actor)?now:undefined);
}
/** Any observed loss of full HP invalidates the continuous interval, including
 * legacy mutation reconciliation, not only at a round boundary. */
export function reconcileFullHealthTemporaryHp(actor:Combatant):Combatant{
 if(atFullHealth(actor))return actor;
 return timedConsumableFullHealthGrants(actor.conditions).reduce((a,g)=>setFullHealthClock(a,g.condition.sourceId,undefined),actor);
}
/** Advance only on a trusted elapsed boundary. A missing start timestamp is
 * established now rather than crediting unobserved time. No catch-up rolls. */
export function advanceFullHealthTemporaryHp(actor:Combatant,nowSeconds:number):Combatant{
 if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0)throw Error('Invalid full-health clock');
 if(!atFullHealth(actor))return reconcileFullHealthTemporaryHp(actor);
 let next=actor;
 for(const grant of timedConsumableFullHealthGrants(actor.conditions)){
  const c=grant.condition,since=c.fullHpSinceSeconds;
  if(c.expiresAtSeconds===undefined||c.expiresAtSeconds<=nowSeconds)continue;
  const earliest=c.expiresAtSeconds-(compiledMutagen(c.sourceId)?.seconds??0);
  if(!Number.isSafeInteger(since)||since!<Math.max(0,earliest)||since!>nowSeconds){next=setFullHealthClock(next,c.sourceId,nowSeconds);continue;}
  if(nowSeconds-since!>=grant.intervalSeconds){
   next=grantFullHealthPool(next,grant);
   next=setFullHealthClock(next,c.sourceId,nowSeconds);
  }
 }
 return next;
}
