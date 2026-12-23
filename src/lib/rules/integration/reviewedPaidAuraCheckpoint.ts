import {counteractedAuraGroups} from './reviewedOpposingAura';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {Json,StateChange} from '../core/contracts';
import {equalJson} from '../core/predicates';
import {findReceipt,type RuleSnapshot} from '../core/transactions';
import {registerEffectGroup,type EffectGroup} from '../effects/effectGroups';
import {auraAnchor,auraGrowsNow,reviewedAuraRadius} from './reviewedAuraMembership';
import {paidAuraDuration,reviewedAuraCastReceiptIssue,reviewedPaidAuraApplication,type ReviewedAuraCastProof} from './reviewedAuraCast';
import {withoutReviewedAuraChildren,reconcileReviewedIntrinsicAuras,type IntrinsicAuraCheckpointAuthority} from './reviewedIntrinsicAuras';
import {auraTurnEnds,settleReviewedAuraBoundary} from './reviewedAuraBoundary';
import {ownedInnateAura} from './reviewedInnateAura';
import {applyAuraSaveResults,validateAuraSaveRecipients,type AuraSaveResult} from './reviewedAuraSaveGate';
import type {ReviewedAuraAuthority} from './reviewedAuraEffects';

export interface PaidAuraGrowthProof {readonly requestId:string;readonly round:number;readonly nowSeconds:number;readonly saveResults?:readonly AuraSaveResult[]}
export interface PaidAuraCheckpointAuthority {
 readonly kind:'paid-aura-census';
 /** Supplied by the authoritative encounter owner, not the saved checkpoint.
  * The complete list excludes dismissed, expired and otherwise ended casts. */
 readonly nowSeconds:number;
 readonly round:number;
 readonly active:readonly {cast:ReviewedAuraCastProof;growths:readonly PaidAuraGrowthProof[]}[];
 readonly intrinsic?:IntrinsicAuraCheckpointAuthority;
}
const safe=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const equal=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
/** Reconstruct expected authority only; never repair saved actors or adopt
 * saved group clocks, source values, growth counters or membership. */
export function derivePaidAuraCheckpointAuthority(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData,tiles:Map<string,GridTile>,input:PaidAuraCheckpointAuthority,checkpointRound:number):ReviewedAuraAuthority{
 if(!safe(input.nowSeconds)||!safe(input.round)||input.round<1||input.round!==checkpointRound||
  input.intrinsic?.nowSeconds!==undefined&&input.intrinsic.nowSeconds!==input.nowSeconds)throw Error('Invalid independent paid aura checkpoint clock');
 if(new Set(input.active.map(a=>a.cast.requestId)).size!==input.active.length)throw Error('Duplicate paid aura application proof');
 const ended=counteractedAuraGroups(snapshot);
 let groups:EffectGroup[]=[];
 const applications:ReviewedAuraAuthority['applications'][number][]=[];
 for(const {cast,growths} of input.active){
  const issue=reviewedAuraCastReceiptIssue(snapshot,cast);if(issue)throw Error(issue);
  const receipt=snapshot.receipts.find(r=>r.request.id===cast.requestId)!;
  let application=reviewedPaidAuraApplication(cast);
  if(ended.has(application.groupId))throw Error('Counteracted paid aura proof');
  const owner=snapshot.state.find(a=>a.id===application.originId);
  const expiresAtSeconds=cast.castSeconds+cast.review.durationSeconds,duration=paidAuraDuration(cast.review,application.originId,cast.castSeconds,auraTurnEnds(snapshot.receipts,application.groupId,application.originId));
  if(!owner||owner.defeated||!duration||cast.castRound>input.round||cast.castSeconds>input.nowSeconds||expiresAtSeconds<=input.nowSeconds)throw Error('Expired or inactive paid aura proof');
  if(owner.side==='enemy'){const owned=ownedInnateAura(owner,encounter);if(!owned||owned.key!==cast.selection.optionKey||!equal(owned.review,cast.review))throw Error('Unowned innate aura proof');}
  const lifecycle=snapshot.receipts.filter(r=>r.changes.some(c=>c.type==='aura.lifecycle'&&c.data.groupId===application.groupId));
  if(lifecycle.length!==growths.length||new Set(growths.map(g=>g.requestId)).size!==growths.length)throw Error('Incomplete paid aura lifecycle receipt inventory');
  const growth=application.definition.growth;
  let priorRound=cast.castRound,priorSeconds=cast.castSeconds,priorRevision=receipt.revision;
  for(const [index,g] of growths.entries()){
   // A Sustained aura is also renewed by a Sustain that no longer grows it.
   const grows=safe(g.round)&&auraGrowsNow(application,g.round);
   if(!grows&&!cast.review.sustained||!safe(g.round)||!safe(g.nowSeconds)||g.round<priorRound||g.round>input.round||
      g.nowSeconds<priorSeconds||g.nowSeconds>input.nowSeconds||g.nowSeconds>=expiresAtSeconds)throw Error('Invalid paid aura growth receipt clock');
   const previousRadius=reviewedAuraRadius(application);
   if(previousRadius===undefined)throw Error('Paid aura growth exceeds reviewed cap');
   const r=findReceipt(snapshot,{id:g.requestId,actorId:application.originId,actionId:'basic:sustain',targetIds:[],choices:{groupId:application.groupId}});
   const source={id:application.definition.occurrence.source.id,kind:application.definition.occurrence.source.kind,name:application.definition.occurrence.source.name};
   const changes:StateChange[]=[{id:g.requestId+':debit',entityId:application.originId,type:'effect-action.debit',source,data:{amount:1}},
    {id:g.requestId+':aura',entityId:application.originId,type:'aura.lifecycle',source,data:{groupId:application.groupId,kind:'sustain',radiusFt:grows?Math.min(growth!.maximumRadiusFt,previousRadius+growth!.expandFt):previousRadius,round:g.round,nowSeconds:g.nowSeconds,...(grows&&application.saveGate?{saveResults:json(g.saveResults??[])}:{})}}];
   if(!r||r.status!=='completed'||r.revision<=priorRevision||r.revision>snapshot.revision||lifecycle[index].request.id!==g.requestId||!equal(r.changes,changes))throw Error('Invalid paid aura growth receipt');
   if(grows)application={...application,expansion:{...application.expansion!,count:application.expansion!.count+1,lastRound:g.round}};
   if(grows&&application.saveGate){if(!g.saveResults)throw Error('Missing aura growth saves');validateAuraSaveRecipients(snapshot.state,application.originId,g.saveResults);}
   else if(g.saveResults!==undefined)throw Error('Unexpected aura growth saves');
   application=applyAuraSaveResults(application,g.saveResults??[]);
   priorRound=g.round;priorSeconds=g.nowSeconds;priorRevision=r.revision;
  }
  groups=registerEffectGroup(groups,{id:application.groupId,ownerId:application.originId,sourceId:application.definition.occurrence.source.id,duration,members:[auraAnchor(application)]});
  applications.push({application,bindings:cast.review.bindings});
 }
 const bare=withoutReviewedAuraChildren(snapshot.state);
 const authority={groups,applications,nowSeconds:input.nowSeconds};
 // Mixed intrinsic/cast rosters use the same reconciliation and exact
 // global inventory. Neither kind can manufacture the other's authority.
 const rebuilt=input.intrinsic?reconcileReviewedIntrinsicAuras(bare,encounter,tiles,authority,input.intrinsic.census,input.intrinsic.reviewed):settleReviewedAuraBoundary(bare,encounter,tiles,authority);
 if(rebuilt.authority.applications.length<input.active.length)throw Error('Paid aura proof could not reconstruct active roster');
 return rebuilt.authority;
}
