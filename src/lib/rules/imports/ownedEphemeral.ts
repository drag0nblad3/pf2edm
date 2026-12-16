import type {Combatant} from '../../../types/pf2e';
import type {RuleContext} from '../core/contracts';
import {isPredicate} from '../core/predicates';
import {translatePredicate} from './foundryTranslation.mjs';

const selectors=['strike-attack-roll','spell-attack-roll','strike-damage','attack-spell-damage'];
const frightened='target:condition:frightened',firstRound='encounter:round:1';
const statPrefix='self:participant:initiative:stat:';
const ownerRank='self:participant:initiative:rank',targetRank='target:participant:initiative:rank';
const stats=['perception','stealth','deception'];
export const allEphemeralOptions=()=>new Map([frightened,firstRound,...stats.map(s=>statPrefix+s)].map(s=>[s,s]));
export const allEphemeralNumericFacts=()=>new Map([[ownerRank,ownerRank],[targetRank,targetRank]]);
/** These four selectors have one native target-local attack/AC and damage
 * owner. A narrower Strike-only selector requires explicit authority that
 * the published owner has no spell entries. Existing callers stay strict. */
export function translateEphemeralOffGuard(raw:Record<string,unknown>,options:ReadonlyMap<string,string>,numericFacts:ReadonlyMap<string,string>=new Map(),allowStrikeOnly=false){
 const scope=allowStrikeOnly&&Array.isArray(raw.selectors)&&raw.selectors.length===2?['strike-attack-roll','strike-damage']:selectors;
 if(raw.key!=='EphemeralEffect'||raw.uuid!=='Compendium.pf2e.conditionitems.Item.Off-Guard'||
    Object.keys(raw).some(k=>!['key','uuid','predicate','selectors','ignored'].includes(k))||
    (raw.ignored!==undefined&&raw.ignored!==false)||
    !Array.isArray(raw.selectors)||raw.selectors.length!==scope.length||
    new Set(raw.selectors).size!==scope.length||!scope.every(s=>(raw.selectors as unknown[]).includes(s))||
    !Array.isArray(raw.predicate)||!raw.predicate.length)
  return {code:'unsupported-ephemeral-shape'} as const;
 const t=translatePredicate(raw.predicate,new Map(options),new Map(numericFacts));
 if(t.status!=='candidate'||!('predicate' in t)||!isPredicate(t.predicate))
  return {code:t.code??'unmapped-ephemeral-predicate'} as const;
 return {predicate:t.predicate} as const;
}
type Participant=Pick<Combatant,'id'|'initiativeStatistic'|'firstRoundActive'|'firstTurnStarted'>;
export type AttackEphemeralContext={owner:Participant;target:Participant;initiativeOrder:readonly Pick<Combatant,'id'>[];deniesSurprise?:boolean;nativeSoloDancerAuthority?:boolean;nativeAssassinSurpriseAuthority?:boolean};
/** Use the native snapshot's initiative order, never sorted initiative
 * totals (ties and Dying can change the actual order). Unknown domains
 * are absent rather than false, including under a negated predicate. */
export function attackEphemeralScope(ownerId:string,targetId:string,conditions:{has(name:string):boolean},context?:AttackEphemeralContext){
 const options=new Map([[frightened,frightened]]),activeOptions=conditions.has('frightened')?[frightened]:[];
 const numericFacts=new Map<string,string>(),facts:Record<string,number>={};
 if(context&&context.owner.id===ownerId&&context.target.id===targetId&&ownerId!==targetId){
  const {owner,target,initiativeOrder}=context;
  if(typeof owner.firstRoundActive==='boolean'&&owner.firstRoundActive===target.firstRoundActive){
   options.set(firstRound,firstRound);if(owner.firstRoundActive)activeOptions.push(firstRound);
  }
  if(owner.initiativeStatistic&&stats.includes(owner.initiativeStatistic)){
   for(const stat of stats)options.set(statPrefix+stat,statPrefix+stat);
   activeOptions.push(statPrefix+owner.initiativeStatistic);
  }
  const ids=initiativeOrder.map(a=>a.id),i=ids.indexOf(ownerId),j=ids.indexOf(targetId);
  if(ids.length===new Set(ids).size&&i>=0&&j>=0&&ids.every(id=>!!id)){
   for(const k of [ownerRank,targetRank])numericFacts.set(k,k);
   facts[ownerRank]=i;facts[targetRank]=j;
  }
 }
 return {options,activeOptions,numericFacts,facts:facts as RuleContext['facts']};
}
// Deny Advantage explicitly names Surprise Attack (not every initiative
// off-guard effect). Keep the exact published interactions separate from
// admission; this set neither authorizes nor excludes other source roots.
const surpriseIds=new Set(['class-features:w6rMqmGzhUahdnA7','feats:io6eJGrw701WbmYe']);
export function suppressEphemeralSource(sourceId:string,context?:AttackEphemeralContext){
 // The native Solo Dancer projection owns prerequisite and source validation.
 if(sourceId==='feats:0Rr1uS9pmYa5j9f9'&&context?.nativeSoloDancerAuthority)return true;
 if(sourceId==='feats:io6eJGrw701WbmYe'&&context?.nativeAssassinSurpriseAuthority)return true;
 return surpriseIds.has(sourceId)&&!!context&&(context.deniesSurprise===true||context.target.firstTurnStarted!==false);
}
/** Compatibility only: old class sheets without a source-linked feature
 * retain the prior class grant; an explicitly linked feature must use the
 * validated registry path rather than bypassing rejection by display name. */
export function hasLinkedSurpriseAttack(owner:Pick<Combatant,'feats'>){
 return (owner.feats??[]).some(f=>{
  const id=f.sourceLink?.documentId??f.publishedFeatSourceId??(f.id?.includes(':')?f.id:undefined);
  return !!id&&(surpriseIds.has(id)||f.name.trim().toLowerCase()==='surprise attack'&&/^(feats|class-features):/.test(id));
 });
}
