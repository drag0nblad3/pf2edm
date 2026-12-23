import type {Combatant,GridTile} from '../../../types/pf2e';
import type {RuleSnapshot,TransactionReceipt} from '../core/transactions';
import {opposingAuraPolicies} from './compiledSpellAuras';
import type {ReviewedAuraEncounter} from './reviewedAuraTransactions';
import type {ReviewedAuraCounteractPolicy,NativeAuraCounteractTargetFacts} from './reviewedAuraCounteract';
import {checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {evaluateCheckDegree} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {equalJson} from '../core/predicates';
import type {ReviewedPaidAuraCast} from './reviewedAuraCast';
import type {Json} from '../core/contracts';

type OpposingAuraPolicy=ReviewedAuraCounteractPolicy;
/** Both source directions share the same paid action and target admission. */
export function opposingPolicyForReview(review:ReviewedPaidAuraCast):OpposingAuraPolicy|undefined{
 const policy=review.counteractPolicy==='opposing'?opposingAuraPolicies.find(p=>p.sourceSpell.id===review.spell.publishedSpellSourceId):undefined;
 if(!policy)return;
 const {sourceSpell:s,sourceParent:p}=policy,d=review.definition,g=review.grantedEffect;
 if(d.occurrence.source.id!==p.id||d.sourceFingerprint!==p.fingerprint||d.occurrence.revision!==p.revision||s.id!==p.id&&(g?.spellSourceId!==s.id||g.spellSourceFingerprint!==s.fingerprint))return;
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
/** Only the native paid source receipt supplies target rank and original DC:
 * a creature's printed one, or the one a character had as they cast. */
function targetFacts(receipt:TransactionReceipt,groupId:string,policy:OpposingAuraPolicy):NativeAuraCounteractTargetFacts|undefined{
 const c=receipt.request.choices,a=receipt.changes.find(x=>x.type==='aura.cast');
 const dc=c?.saveDC??a?.data.castDC;
 if(receipt.request.actionId!=='spell:reviewed-aura'||receipt.status!=='completed'||groupId!==receipt.request.id+':aura'||
  !a||a.data.groupId!==groupId||a.entityId!==receipt.request.actorId||a.source?.id!==policy.targetParent.id||
  !requestMatchesSource(c,policy.targetSpell,policy.targetParent)||!bounded(c?.rank,1,10)||!bounded(dc,1,100))return;
 return {groupId,originId:receipt.request.actorId,spell:policy.targetSpell,parent:policy.targetParent,rank:c.rank,dc};
}
export function opposingAuraTarget(value:ReviewedAuraEncounter,actor:Combatant,groupId:string,radiusFt:number,tiles:Map<string,GridTile>,policy:OpposingAuraPolicy){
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
  const policy=opposingAuraPolicies.find(p=>requestMatchesSource(c,p.sourceSpell,p.sourceParent));
  if(typeof groupId!=='string'||!policy||!c||!bounded(c.rank,1,10)||c.cost!==2||r.request.targetIds.length!==0||
   r.changes[0]?.type!=='spell.debit'||r.changes[0].entityId!==r.request.actorId)throw Error('Invalid opposing aura cast receipt');
  if(r.status==='disrupted'){if(r.changes.length!==1)throw Error('Disrupted opposing aura receipt');continue;}
  const before=snapshot.receipts.find(p=>p.revision<r.revision&&p.request.id+':aura'===groupId);
  const target=before&&targetFacts(before,groupId,policy);
  const change=r.changes[1],d=change?.data;
  if(!target||ended.has(groupId)||r.changes.length!==2||change.type!=='aura.counteract'||change.entityId!==r.request.actorId||
   change.source?.id!==policy.sourceParent.id||!bounded(d.natural,1,20)||!bounded(d.modifier,-100,100))throw Error('Invalid opposing aura check receipt');
  const total=d.natural+d.modifier,degree=evaluateCheckDegree(d.natural,total,target.dc);
  const expected={reviewId:policy.reviewId,sourceSpellId:policy.sourceSpell.id,targetSpellId:policy.targetSpell.id,
   targetGroupId:groupId,targetOriginId:target.originId,natural:d.natural,total,modifier:d.modifier,degree,sourceRank:c.rank,
   ...counteract(c.rank,{kind:'spell',rank:target.rank,dc:target.dc},degree)};
  if(!equal(d,expected))throw Error('Invalid opposing aura check outcome');
  if(expected.counteracted)ended.add(groupId);
 }
 return ended;
}
