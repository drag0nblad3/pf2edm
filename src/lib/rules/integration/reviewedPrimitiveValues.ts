import {resolveContextualNumber,type ContextualNumber} from '../core/contextualNumbers';
import type {RuntimeContext} from '../core/runtimeOwnership';
import {isRecord,isNonemptyString} from '../core/predicates';
import {parseDamageFormula,type DamageTerm} from '../resolution/damageFormula';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {rollFormula} from '../../pf2eRules';

/** Approved aliases bind a translator's symbolic source to an exact native
 * fact key. Neither the raw input nor arbitrary paths into an actor can
 * create a fact. Existing contextual-number evaluator owns arithmetic. */
export type ReviewedNumericValue=
 | {kind:'literal';value:number}
 | {kind:'binding';name:string}
 | {kind:'expression';expression:ContextualNumber};
export interface ReviewedValueScope {
 readonly runtime:RuntimeContext;
 readonly bindings:Readonly<Record<string,string>>;
}
export type BoundValue={ok:true;value:number}|{ok:false;reason:string};
export function bindReviewedNumericValue(input:ReviewedNumericValue,scope:ReviewedValueScope):BoundValue{
 const reject=(reason:string):BoundValue=>({ok:false,reason});
 if(!isRecord(input)||Object.keys(input).length!==2)return reject('invalid reviewed numeric input');
 let expression:ContextualNumber;
 if(input.kind==='literal')expression={constant:input.value};
 else if(input.kind==='binding'){
  if(!isNonemptyString(input.name)||!Object.hasOwn(scope.bindings,input.name)||!isNonemptyString(scope.bindings[input.name]))return reject('unbound numeric alias');
  expression={fact:scope.bindings[input.name]};
 }else if(input.kind==='expression')expression=input.expression;
 else return reject('unsupported numeric kind');
 return resolveContextualNumber(expression,scope.runtime);
}

/** Check requests are bound before any roll. Literal or exact approved
 * instance/owning-action facts can supply the DC. A retry needs independently
 * established original-save metadata; never infer a DC or statistic from
 * a degree-only event. Native check resolver owns actual rolling. */
export type SaveStatistic='fortitude'|'reflex'|'will';
export interface ReviewedSaveRequest {
 readonly statistic:SaveStatistic;
 readonly dc:ReviewedNumericValue;
 readonly basic:boolean;
 readonly actor:'recipient'|'each-recipient';
}
export function bindReviewedSaveRequest(input:ReviewedSaveRequest,scope:ReviewedValueScope,recipientId:string){
 if(!input||!['fortitude','reflex','will'].includes(input.statistic)||!['recipient','each-recipient'].includes(input.actor)||typeof input.basic!=='boolean'||!isNonemptyString(recipientId)||
  !scope.runtime.context.targetIds.includes(recipientId))return {ok:false as const,reason:'unbound save recipient or statistic'};
 // Resolve separately for each recipient: a root action fact is not a
 // substitute for the subject's authoritative roll scope.
 const roll=scope.runtime.context.roll;
 if(!roll||roll.kind!=='save'||roll.subjectId!==recipientId||roll.selector!==input.statistic)return {ok:false as const,reason:'save roll scope mismatch'};
 const dc=bindReviewedNumericValue(input.dc,scope);
 if(!dc.ok)return dc;
 return {ok:true as const,recipientId,statistic:input.statistic,dc:dc.value,basic:input.basic};
}

/** Strict reviewed formula admission wraps the existing additive grammar.
 * The live parser historically clamps dice sizes/counts: reject these
 * inputs here rather than silently altering a translated definition. */
export function bindReviewedFormula(formula:unknown):readonly DamageTerm[]|undefined{
 if(typeof formula!=='string'||formula.length>256)return;
 const normalized=formula.replace(/\s+/g,'').toLowerCase();
 const terms=parseDamageFormula(normalized);
 if(!terms||!terms.length||terms.length>32)return;
 for(const m of normalized.matchAll(/(\d*)d(\d+)/g)){
  const count=Number(m[1]||1),sides=Number(m[2]);
  if(!Number.isSafeInteger(count)||count<1||count>100||!Number.isSafeInteger(sides)||sides<2||sides>1000)return;
 }
 const max=terms.reduce((sum,t)=>sum+(t.kind==='dice'?t.count*t.sides:Math.abs(t.value)),0);
 if(!Number.isSafeInteger(max))return;
 return terms;
}
/** Existing checked die kernel; return an unscaled amount, not applied
 * damage/healing. Shared vs per-recipient roll identity, replay tape and
 * commit belong to the native transaction; no global RNG or caching. */
export function rollReviewedFormula(formula:unknown,roll:DieRoller):number{
 const terms=bindReviewedFormula(formula);
 if(!terms)throw Error('Unsupported reviewed formula');
 return rollFormula(formula as string,sides=>checkedDie(roll,sides)).total;
}

/** Nonnegative mechanical amount, for both damage and healing leaves. A
 * dice expression retains the native minimum; negative flat amounts are
 * not a healing/damage instruction. Keep admission and evaluation shared. */
export function isReviewedAmountFormula(value:unknown):value is string{
 if(typeof value!=='string')return false;
 const terms=bindReviewedFormula(value);
 return !!terms&&(terms.some(t=>t.kind==='dice')||terms.reduce((sum,t)=>sum+(t.kind==='flat'?t.value:0),0)>=0);
}
