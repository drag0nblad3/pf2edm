import {PUBLISHED_RULE,type CompiledEffectState} from '../effects/compiledEffects';
import {durationActivity} from '../effects/durations';
import {findCompiledEntry} from './compiledEntries';

/** What a live spell effect publishes as Foundry rules, for the same readers
 * that play the rules of owned feats. The effect stores only which rule and the
 * rank it was cast at; the rule itself always comes from the compiled entry. */
export interface LiveEffectRule {readonly rule:Readonly<Record<string,unknown>>;readonly index:number;/** The rank it was cast at. */readonly rank:number;readonly id:string;readonly name:string;readonly groupId:string}
export interface LiveEffectOwner {readonly id?:string;readonly compiledEffects?:CompiledEffectState;/** A character sheet between fights. */readonly explorationCompiledEffects?:{readonly state:CompiledEffectState;readonly nowSeconds:number}}
interface Row {readonly rank:number;readonly grants:readonly {readonly kind:string;readonly rule?:Readonly<Record<string,unknown>>}[];readonly choices?:readonly {readonly grants:Row['grants']}[]}

/** Every grant of a rank in one list: what the spell always gives, then each choice's own. */
export const grantsAt=<T extends Row>(row:T):T['grants']=>[...row.grants,...(row.choices??[]).flatMap(c=>c.grants)];
export function publishedRule(sourceId:string,rank:number,index:number){
 const effect=findCompiledEntry(sourceId)?.actions[0]?.effects[0];
 if(effect?.type!=='spell.timed-benefit')return;
 const row=(effect.data as unknown as {ranks:readonly Row[]}).ranks.find(r=>r.rank===rank);
 return row&&grantsAt(row)[index]?.rule;
}
export function liveEffectRules(owner:LiveEffectOwner):readonly LiveEffectRule[]{
 const between=owner.compiledEffects?undefined:owner.explorationCompiledEffects,state=owner.compiledEffects??between?.state;
 if(!state?.modifiers.length)return none;
 return state.modifiers.flatMap(m=>{
  if(m.member.selectors[0]!==PUBLISHED_RULE)return [];
  const index=Number(new RegExp('/rule:(\\d+)/'+PUBLISHED_RULE+'$').exec(m.member.id)?.[1]),group=state.groups.find(g=>g.id===m.groupId&&g.sourceId===m.source.id);
  if(!group||m.recipientId!==(between?'comb-pc-'+owner.id:owner.id)||between&&durationActivity(group.duration,{nowSeconds:between.nowSeconds})!==true||
   !group.members.some(l=>l.kind==='modifier'&&l.occurrenceId===m.id&&l.entityId===m.recipientId))return [];
  const rule=publishedRule(m.source.id,m.member.value,index);
  return rule?[{rule,index,rank:m.member.value,id:m.source.id,name:m.source.name,groupId:m.groupId}]:[];
 });
}
const none:readonly LiveEffectRule[]=[];
/** The rank of this spell while it runs on its owner, for what the engine plays itself. */
export const runningSpellRank=(owner:LiveEffectOwner,sourceId:string):number|undefined=>owner.compiledEffects?.modifiers.length?liveEffectRules(owner).find(r=>r.id===sourceId)?.rank:undefined;
/** Status modifiers running spells publish for a kind of attack or for the owner's own spells. */
export const runningModifiers=(owner:LiveEffectOwner,...selectors:readonly string[]):{readonly source:string;readonly type:'status';readonly value:number}[]=>owner.compiledEffects?.modifiers.length?liveEffectRules(owner).flatMap(({rule,name})=>
 rule.key==='FlatModifier'&&rule.predicate===undefined&&rule.type==='status'&&typeof rule.value==='number'&&[rule.selector].flat().some(s=>selectors.includes(String(s)))?[{source:name,type:'status' as const,value:rule.value}]:[]):[];
