import type {Combatant,GridTile} from '../../../types/pf2e';
import type {RuleSnapshot,TransactionReceipt} from '../core/transactions';
import {blessAuraSourceReview as source} from './reviewedBlessSource';
import type {ReviewedAuraEncounter} from './reviewedAuraTransactions';
import type {ReviewedAuraCounteractPolicy,NativeAuraCounteractTargetFacts} from './reviewedAuraCounteract';
import {checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {evaluateCheckDegree} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {equalJson} from '../core/predicates';
import type {ReviewedPaidAuraCast} from './reviewedAuraCast';
import type {Json} from '../core/contracts';

const stamp=(s:{id:string;fingerprint:string})=>({...s,revision:source.revision});
export const opposingAuraPolicy:ReviewedAuraCounteractPolicy={
 reviewId:'bane-counteracts-bless-v1',sourceSpell:stamp(source.opposingSpell),targetSpell:stamp(source.spell),targetParent:stamp(source.effect)
};
export const reverseOpposingAuraPolicy:ReviewedAuraCounteractPolicy={
 reviewId:'bless-counteracts-bane-v1',sourceSpell:stamp(source.spell),targetSpell:stamp(source.opposingSpell),targetParent:stamp(source.opposingSpell)
};
type OpposingAuraPolicy=ReviewedAuraCounteractPolicy;
function sourceParent(policy:OpposingAuraPolicy){return policy.sourceSpell.id===source.spell.id?stamp(source.effect):policy.sourceSpell;}
/** Both source directions share the same paid action and target admission. */
export function opposingPolicyForReview(review:ReviewedPaidAuraCast):OpposingAuraPolicy|undefined{
 const policy=review.counteractPolicy==='opposing-bless'?opposingAuraPolicy:review.counteractPolicy==='opposing-bane'?reverseOpposingAuraPolicy:undefined;
 if(!policy)return;
 const p=sourceParent(policy),d=review.definition;
 if(d.occurrence.source.id!==p.id||d.sourceFingerprint!==p.fingerprint||d.occurrence.revision!==p.revision||review.spell.publishedSpellSourceId!==policy.sourceSpell.id)return;
 if(policy.sourceSpell.id===source.spell.id&&(review.grantedEffect?.spellSourceId!==source.spell.id||review.grantedEffect.spellSourceFingerprint!==source.spell.fingerprint))return;
 return policy;
}
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
export const OPPOSING_AURA_ACTION='spell:reviewed-aura-counteract';

function requestMatchesSource(c:TransactionReceipt['request']['choices'],spell:OpposingAuraPolicy['sourceSpell'],parent:OpposingAuraPolicy['targetParent']){
 if(!c||c.sourceId!==parent.id||c.sourceFingerprint!==parent.fingerprint||c.sourceRevision!==parent.revision)return false;
 if(spell.id===parent.id)return c.grantedEffect===undefined;
 const dependency=c.grantedEffect as Record<string,Json>|undefined;
 return !!dependency&&typeof dependency==='object'&&!Array.isArray(dependency)&&dependency.spellSourceId===spell.id&&dependency.spellSourceFingerprint===spell.fingerprint&&
  dependency.effectSourceId===parent.id&&dependency.effectSourceFingerprint===parent.fingerprint&&dependency.revision===parent.revision;
}
/** Only the native paid source receipt supplies target rank and original DC.
 * Bane's initial save DC is already committed with its paid cast. */
function targetFacts(receipt:TransactionReceipt,groupId:string,policy:OpposingAuraPolicy):NativeAuraCounteractTargetFacts|undefined{
 const c=receipt.request.choices,a=receipt.changes.find(x=>x.type==='aura.cast');
 const dc=policy.targetSpell.id===source.opposingSpell.id?c?.saveDC:a?.data.castDC;
 if(receipt.request.actionId!=='spell:reviewed-aura'||receipt.status!=='completed'||groupId!==receipt.request.id+':aura'||
  !a||a.data.groupId!==groupId||a.entityId!==receipt.request.actorId||a.source?.id!==policy.targetParent.id||
  !requestMatchesSource(c,policy.targetSpell,policy.targetParent)||!bounded(c?.rank,1,10)||!bounded(dc,1,100))return;
 return {groupId,originId:receipt.request.actorId,spell:policy.targetSpell,parent:policy.targetParent,rank:c.rank,dc};
}
export function opposingAuraTarget(value:ReviewedAuraEncounter,actor:Combatant,groupId:string,radiusFt:number,tiles:Map<string,GridTile>,policy:OpposingAuraPolicy=opposingAuraPolicy){
 const parent=value.authority.applications.find(e=>e.application.groupId===groupId)?.application;
 const group=value.authority.groups.find(g=>g.id===groupId);
 if(!parent||!group||parent.definition.occurrence.source.id!==policy.targetParent.id||parent.definition.sourceFingerprint!==policy.targetParent.fingerprint||
  parent.definition.occurrence.revision!==policy.targetParent.revision||group.ownerId!==parent.originId)return;
 const origin=value.snapshot.state.find(a=>a.id===parent.originId);
 if(!origin||origin.defeated||origin.side===actor.side||creatureDistanceFt(actor,origin)>radiusFt||checkCreatureLine(actor,origin,tiles,radiusFt).blocked)return;
 const r=value.snapshot.receipts.find(r=>r.request.id+':aura'===groupId);
 const target=r&&targetFacts(r,groupId,policy);
 return target?.originId===origin.id?target:undefined;
}
/** Recheck the committed check's exact target and rank/degree arithmetic,
 * so successful counteractions cannot reappear when aura authority is restored. */
export function counteractedAuraGroups(snapshot:RuleSnapshot<Combatant[]>):Set<string>{
 const ended=new Set<string>();
 for(const r of snapshot.receipts){
  if(r.request.actionId!==OPPOSING_AURA_ACTION)continue;
  const c=r.request.choices,groupId=c?.counteractGroupId;
  const policy=[opposingAuraPolicy,reverseOpposingAuraPolicy].find(p=>requestMatchesSource(c,p.sourceSpell,sourceParent(p)));
  if(typeof groupId!=='string'||!policy||!c||!bounded(c.rank,1,10)||c.cost!==2||r.request.targetIds.length!==0||
   r.changes[0]?.type!=='spell.debit'||r.changes[0].entityId!==r.request.actorId)throw Error('Invalid opposing aura cast receipt');
  if(r.status==='disrupted'){if(r.changes.length!==1)throw Error('Disrupted opposing aura receipt');continue;}
  const before=snapshot.receipts.find(p=>p.revision<r.revision&&p.request.id+':aura'===groupId);
  const target=before&&targetFacts(before,groupId,policy);
  const change=r.changes[1],d=change?.data;
  if(!target||ended.has(groupId)||r.changes.length!==2||change.type!=='aura.counteract'||change.entityId!==r.request.actorId||
   change.source?.id!==sourceParent(policy).id||!bounded(d.natural,1,20)||!bounded(d.modifier,-100,100))throw Error('Invalid opposing aura check receipt');
  const total=d.natural+d.modifier,degree=evaluateCheckDegree(d.natural,total,target.dc);
  const expected={reviewId:policy.reviewId,sourceSpellId:policy.sourceSpell.id,targetSpellId:policy.targetSpell.id,
   targetGroupId:groupId,targetOriginId:target.originId,natural:d.natural,total,modifier:d.modifier,degree,sourceRank:c.rank,
   ...counteract(c.rank,{kind:'spell',rank:target.rank,dc:target.dc},degree)};
  if(!equal(d,expected))throw Error('Invalid opposing aura check outcome');
  if(expected.counteracted)ended.add(groupId);
 }
 return ended;
}
