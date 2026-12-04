import type {SpellEntry,Combatant,SpellcasterProfile} from '../../../types/pf2e';
import {buildCastOptions,expendSlot,heightenSpell,type CastOption,type CasterLike} from '../../spellcasting';
import {spendStaffCharges} from '../../dailyResources';
import {resolveCastVariant} from './spellCastVariants';

export interface CastSelection {actorId:string;optionKey:string;rank:number}
type Actor=CasterLike&{id:string};
type Resources=Pick<CasterLike,'spellcasters'|'focusPointsCurrent'|'daily'>;
export type CastResourcePlan=
 | {ok:false;reason:'wrong-actor'|'missing-option'|'ambiguous-option'|'unavailable'|'invalid-rank'|'resource-mismatch'}
 | {ok:true;option:CastOption;spell:SpellEntry;resources:Resources};

/** Rebuild the authoritative option from the current actor, rather than trusting
 * the UI's cached remaining count, selected kind or supplied spell payload.
 * Pure preflight/debit plan; the enclosing action owns atomic commitment. */
export function planCastResources(actor:Actor,selection:CastSelection):CastResourcePlan{
 if(actor.id!==selection.actorId)return {ok:false,reason:'wrong-actor'};
 const matches=buildCastOptions(actor).filter(o=>o.key===selection.optionKey);
 if(!matches.length)return {ok:false,reason:'missing-option'};
 if(matches.length!==1)return {ok:false,reason:'ambiguous-option'};
 const option=matches[0],rank=selection.rank;
 if(!Number.isSafeInteger(rank)||rank<0||rank>10)return {ok:false,reason:'invalid-rank'};
 if(!option.usable)return {ok:false,reason:'unavailable'};
 const slotted=option.kind==='prepared'||option.kind==='spontaneous';
 if(slotted){
   if(!option.ranks.some(r=>r.rank===rank&&r.free>0))return {ok:false,reason:'unavailable'};
 }else if(rank!==(option.defaultRank??option.spell.rank))return {ok:false,reason:'invalid-rank'};
 const spell=slotted&&rank!==option.spell.rank?heightenSpell(option.spell,rank):option.spell;
 const resources:Resources={};
 if(slotted){
   const casters=actor.spellcasters??[];
   const next=expendSlot(casters,option,rank);
   const oldCaster=casters[option.casterIndex],newCaster=next[option.casterIndex];
   if(!oldCaster||!newCaster||oldCaster===newCaster)return {ok:false,reason:'resource-mismatch'};
   resources.spellcasters=next;
 }else if(option.kind==='focus'){
   const points=actor.focusPointsCurrent??0;
   if(!Number.isSafeInteger(points)||points<=0)return {ok:false,reason:'resource-mismatch'};
   resources.focusPointsCurrent=points-1;
 }else if(option.kind==='innate'&&spell.innateUsesPerDay!==undefined){
   const used=actor.daily?.innateUsed?.[option.key]??0,limit=spell.innateUsesPerDay;
   if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(limit)||used>=limit)return {ok:false,reason:'resource-mismatch'};
   resources.daily={...actor.daily,innateUsed:{...actor.daily?.innateUsed,[option.key]:used+1}};
 }else if(option.kind==='staff'){
   const charges=actor.daily?.staff?.charges,cost=option.staffCost;
   if(typeof charges!=='number'||!Number.isSafeInteger(charges)||typeof cost!=='number'||!Number.isSafeInteger(cost)||cost<0||charges<cost)return {ok:false,reason:'resource-mismatch'};
   if(cost>0)resources.daily=spendStaffCharges(actor.daily,cost);
 }
 return {ok:true,option,spell,resources};
}


export interface CastExecutionSelection extends CastSelection {actionCost:1|2|3}
/** Materialize both rank and action-count choice against the same snapshot.
 * A rejected variant never returns a resource debit plan. */
export function planCastExecution(actor:Actor,selection:CastExecutionSelection){
 const plan=planCastResources(actor,selection);
 if(!plan.ok)return plan;
 const variant=resolveCastVariant(plan.spell,selection.actionCost,actor.level);
 if(!variant.ok)return variant;
 return {...plan,spell:variant.spell};
}

/** Transitional compatibility for direct SpellEntry callers only. An
 * authoritative selected cast keeps its exclusive resource plan. */
type LegacyDebit={kind:'selected';resources:Resources}|{kind:'focus'}|{kind:'slot';rank:number;used:number}|{kind:'none'};
export function planLegacyCastDebit(actor:Combatant,spell:SpellEntry,caster:SpellcasterProfile|undefined,selected?:Resources):LegacyDebit|undefined{
 if(selected!==undefined)return {kind:'selected',resources:selected};
 if(spell.isFocus&&!spell.isCantrip)return (actor.focusPointsCurrent??0)>0?{kind:'focus'}:undefined;
 if(!spell.isCantrip&&!spell.isInnate&&caster){
  const used=caster.slotsUsed[spell.rank]??0,max=caster.slotsMax[spell.rank]??0;
  return used<max?{kind:'slot',rank:spell.rank,used}:undefined;
 }
 return {kind:'none'};
}
export function applyLegacyCastDebit(state:Combatant[],actorId:string,debit:LegacyDebit):Combatant[]{
 if(debit.kind==='none')return state;
 return state.map(c=>{
  if(c.id!==actorId)return c;
  if(debit.kind==='selected')return {...c,...debit.resources};
  if(debit.kind==='focus')return {...c,focusPointsCurrent:Math.max(0,(c.focusPointsCurrent??1)-1)};
  return {...c,spellcasters:c.spellcasters?.map((s,i)=>i===0?{...s,slotsUsed:{...s.slotsUsed,[debit.rank]:debit.used+1}}:s)};
 });
}
