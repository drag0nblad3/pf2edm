import type {Combatant} from '../../../types/pf2e';
import type {RuleIssue,RuleSource,Json} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {liveCompiledEffectIssue,validateLiveCompiledEffects} from './liveCompiledEffects';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import {projectGroupedEffectSource} from './groupedEffectSources';
import type {StampedRuntimeSource} from '../core/reviewedRollProjection';

/** Independent, reviewed definition and committed cast binding. This must
 * come from trusted route review/activation evidence, not a loaded group. */
export interface ReviewedEffectApplication{
 readonly requestId:string;
 readonly originId:string;
 readonly recipientId:string;
 readonly rank:number;
 readonly optionKey:string;
 /** Exact native spell debit source, distinct from the applied effect document. */
 readonly spellSource:RuleSource;
 readonly actionCost:1|2|3;
 readonly revision:string;
 readonly fingerprint:string;
 readonly definition:CompiledEffectDefinition;
}
export interface ReviewedLiveEffectOccurrence extends StampedRuntimeSource{
 readonly occurrenceId:string;
 readonly nativeOccurrenceId:string;
 readonly ownership:'native-owned';
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const same=(a:unknown,b:unknown)=>a===undefined||b===undefined?a===b:equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
/** Bind native persisted application/member IDs to the committed transaction
 * and exact reviewed definition. No independent clock or second executor.
 * This validates only the current closed native group/member inventory;
 * historical receipts are not cryptographic signatures. */
export function collectReviewedLiveEffects(snapshot:RuleSnapshot<Combatant[]>,approved:readonly ReviewedEffectApplication[]):
 {occurrences:readonly ReviewedLiveEffectOccurrence[];issues:readonly RuleIssue[]}{
 const issues:RuleIssue[]=[],occurrences:ReviewedLiveEffectOccurrence[]=[];
 const fail=(code:string,ruleId:string,message:string)=>issues.push({code,ruleId,message});
 const rejected=()=>({occurrences:[],issues});
 const ids=new Set(snapshot.state.map(a=>a.id));
 if(ids.size!==snapshot.state.length||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0||
    new Set(snapshot.receipts.map(r=>r.request.id)).size!==snapshot.receipts.length||
    new Set(approved.map(a=>a.requestId)).size!==approved.length){
  fail('invalid-effect-evidence','effects','Unique actor, receipt and review identities required');return rejected();
 }
 const proofs=new Map(approved.map(a=>[a.requestId+':effect',a]));
 const receiptById=new Map(snapshot.receipts.map(r=>[r.request.id,r]));
 const groupIds=new Set<string>();
 for(const actor of snapshot.state){
  const state=actor.compiledEffects;if(!state)continue;
  const invalid=validateLiveCompiledEffects(state,actor.id,ids);
  if(invalid){fail('invalid-live-effect-inventory',actor.id,invalid);continue;}
  for(const group of state.groups){
   if(groupIds.has(group.id)){fail('duplicate-effect-application',group.id,'Application identity is globally unique');continue;}
   groupIds.add(group.id);
   const a=proofs.get(group.id);
   if(!a||!text(a.requestId)||!text(a.revision)||!hash(a.fingerprint)||!text(a.optionKey)||a.spellSource?.kind!=='spell'||!text(a.spellSource.id)||!text(a.spellSource.name)||!Number.isSafeInteger(a.rank)||a.rank<0||a.rank>10||
    ![1,2,3].includes(a.actionCost)||a.recipientId!==actor.id||a.originId!==group.ownerId||
    a.definition.source.id!==group.sourceId||liveCompiledEffectIssue(a.definition)){
    fail('unreviewed-effect-application',group.id,'Independent exact application/definition review required');continue;
   }
   const receipt=receiptById.get(a.requestId);
   if(!receipt||receipt.status!=='completed'||!Number.isSafeInteger(receipt.revision)||receipt.revision<1||receipt.revision>snapshot.revision||
    receipt.request.actorId!==a.originId||receipt.request.actionId!=='spell:compiled-effect:'+a.actionCost||
    !same(receipt.request.targetIds,[a.recipientId])||!same(receipt.request.choices,{optionKey:a.optionKey,rank:a.rank})){
    fail('missing-effect-receipt',group.id,'Exact completed native cast receipt required');continue;
   }
   const changes=receipt.changes.filter(c=>c.type==='spell.compiled-effect');
   const debits=receipt.changes.filter(c=>c.type==='spell.debit');
   const duration=a.definition.duration;
   if(duration.kind!=='origin-start-or-elapsed'||group.duration.kind!=='turns'||group.duration.remaining>duration.rounds||
    changes.length!==1||changes[0].id!==a.requestId+':apply'||changes[0].entityId!==actor.id||
    !same(changes[0].source,a.definition.source)||
    !same(changes[0].data,{groupId:group.id,originId:a.originId,effectName:a.definition.source.name,rounds:duration.rounds})||
    debits.length!==1||debits[0].id!==a.requestId+':debit'||debits[0].entityId!==a.originId||!same(debits[0].source,a.spellSource)||
    !same(debits[0].data,{optionKey:a.optionKey,rank:a.rank,cost:a.actionCost})){
    fail('invalid-effect-receipt',group.id,'Cast, debit, source and clock must agree with reviewed application');continue;
   }
   if(group.members.length!==a.definition.members.length){
    fail('incomplete-effect-members',group.id,'Complete reviewed native modifier set required');continue;
   }
   for(const link of group.members){
    const m=state.modifiers.find(m=>m.id===link.occurrenceId)!;
    const expected=a.definition.members.find(d=>d.id===m.member.id);
    if(!expected||!same(expected,m.member)||!same(m.source,a.definition.source)){
     fail('stale-effect-member',link.occurrenceId,'Native member differs from reviewed source definition');continue;
    }
    occurrences.push({acquisition:projectGroupedEffectSource(state.groups,{groupId:group.id,originId:group.ownerId,documentId:group.sourceId,member:link}),
      revision:a.revision,fingerprint:a.fingerprint,occurrenceId:expected.id,nativeOccurrenceId:link.occurrenceId,ownership:'native-owned'});
   }
  }
 }
 return issues.length?rejected():{occurrences:occurrences.sort((a,b)=>a.nativeOccurrenceId<b.nativeOccurrenceId?-1:a.nativeOccurrenceId>b.nativeOccurrenceId?1:0),issues};
}
