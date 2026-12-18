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
import type {Json} from '../core/contracts';

const stamp=(s:{id:string;fingerprint:string})=>({...s,revision:source.revision});
export const opposingAuraPolicy:ReviewedAuraCounteractPolicy={
 reviewId:'bane-counteracts-bless-v1',sourceSpell:stamp(source.opposingSpell),targetSpell:stamp(source.spell),targetParent:stamp(source.effect)
};
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
export const OPPOSING_AURA_ACTION='spell:reviewed-aura-counteract';

/** Only an actual native paid Bless receipt can supply target rank and the
 * original casting DC. Neither the current sheet nor an aura label is evidence. */
function blessTarget(receipt:TransactionReceipt,groupId:string):NativeAuraCounteractTargetFacts|undefined{
 const c=receipt.request.choices, a=receipt.changes.find(x=>x.type==='aura.cast');
 const dependency=c?.grantedEffect as Record<string,Json>|undefined;
 if(receipt.request.actionId!=='spell:reviewed-aura'||receipt.status!=='completed'||groupId!==receipt.request.id+':aura'||
  !a||a.data.groupId!==groupId||a.entityId!==receipt.request.actorId||a.source?.id!==source.effect.id||
  c?.sourceId!==source.effect.id||c.sourceFingerprint!==source.effect.fingerprint||c.sourceRevision!==source.revision||
  !dependency||typeof dependency!=='object'||Array.isArray(dependency)||
  dependency.spellSourceId!==source.spell.id||dependency.spellSourceFingerprint!==source.spell.fingerprint||
  dependency.effectSourceId!==source.effect.id||dependency.effectSourceFingerprint!==source.effect.fingerprint||dependency.revision!==source.revision||
  !bounded(c.rank,1,10)||!bounded(a.data.castDC,1,100))return;
 return {groupId,originId:receipt.request.actorId,spell:opposingAuraPolicy.targetSpell,parent:opposingAuraPolicy.targetParent,rank:c.rank,dc:a.data.castDC};
}
export function opposingAuraTarget(value:ReviewedAuraEncounter,actor:Combatant,groupId:string,radiusFt:number,tiles:Map<string,GridTile>){
 const parent=value.authority.applications.find(e=>e.application.groupId===groupId)?.application;
 const group=value.authority.groups.find(g=>g.id===groupId);
 if(!parent||!group||parent.definition.occurrence.source.id!==source.effect.id||parent.definition.sourceFingerprint!==source.effect.fingerprint||
  parent.definition.occurrence.revision!==source.revision||group.ownerId!==parent.originId)return;
 const origin=value.snapshot.state.find(a=>a.id===parent.originId);
 if(!origin||origin.defeated||origin.side===actor.side||creatureDistanceFt(actor,origin)>radiusFt||checkCreatureLine(actor,origin,tiles,radiusFt).blocked)return;
 const r=value.snapshot.receipts.find(r=>r.request.id+':aura'===groupId);
 const target=r&&blessTarget(r,groupId);
 return target?.originId===origin.id?target:undefined;
}
/** Recheck the committed check's exact target and rank/degree arithmetic,
 * so successful counteractions cannot reappear when aura authority is restored. */
export function counteractedAuraGroups(snapshot:RuleSnapshot<Combatant[]>):Set<string>{
 const ended=new Set<string>();
 for(const r of snapshot.receipts){
  if(r.request.actionId!==OPPOSING_AURA_ACTION)continue;
  const c=r.request.choices,groupId=c?.counteractGroupId;
  if(typeof groupId!=='string'||c?.sourceId!==source.opposingSpell.id||c.sourceFingerprint!==source.opposingSpell.fingerprint||
   c.sourceRevision!==source.revision||!bounded(c.rank,1,10)||c.cost!==2||r.request.targetIds.length!==0||
   r.changes[0]?.type!=='spell.debit'||r.changes[0].entityId!==r.request.actorId)throw Error('Invalid opposing aura cast receipt');
  if(r.status==='disrupted'){if(r.changes.length!==1)throw Error('Disrupted opposing aura receipt');continue;}
  const before=snapshot.receipts.find(p=>p.revision<r.revision&&p.request.id+':aura'===groupId);
  const target=before&&blessTarget(before,groupId);
  const change=r.changes[1],d=change?.data;
  if(!target||ended.has(groupId)||r.changes.length!==2||change.type!=='aura.counteract'||change.entityId!==r.request.actorId||
   change.source?.id!==source.opposingSpell.id||!bounded(d.natural,1,20)||!bounded(d.modifier,-100,100))throw Error('Invalid opposing aura check receipt');
  const total=d.natural+d.modifier,degree=evaluateCheckDegree(d.natural,total,target.dc);
  const expected={reviewId:opposingAuraPolicy.reviewId,sourceSpellId:source.opposingSpell.id,targetSpellId:source.spell.id,
   targetGroupId:groupId,targetOriginId:target.originId,natural:d.natural,total,modifier:d.modifier,degree,sourceRank:c.rank,
   ...counteract(c.rank,{kind:'spell',rank:target.rank,dc:target.dc},degree)};
  if(!equal(d,expected))throw Error('Invalid opposing aura check outcome');
  if(expected.counteracted)ended.add(groupId);
 }
 return ended;
}
