import type {SessionModule} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {loadSessionProgress,saveSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {equalJson} from '../rules/core/predicates';
import type {Json} from '../rules/core/contracts';
import type {RuleSnapshot,TransactionReceipt} from '../rules/core/transactions';
import type {HazardSettlementState} from '../rules/exploration/hazardSettlement';
import {restoreSimpleHazardState,type BoundSimpleHazard} from '../rules/exploration/hazardState';
import {projectSessionTemporaryHp} from '../rules/integration/sessionTemporaryHp';

const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
/** Combat damage canonicalizes an empty rage-temp marker to false. Omission
 * and false are equivalent only for this marker, not arbitrary booleans or
 * resource fields. Preserve exact comparison of every other field. */
const canonicalActor=(actor:Record<string,unknown>)=>({...actor,rageTempHp:actor.rageTempHp??false});
type Settlement={snapshot:RuleSnapshot<HazardSettlementState>;receipt:TransactionReceipt};
type Projection={status:'applied'|'replayed';progress:SavedSessionProgress};
/** The current campaign save can represent HP and persistent conditions,
 * but not every combat response, temp HP debit or ongoing dying encounter.
 * Reject unrepresentable effects rather than dropping them. This projection
 * is a leaf of the native owner; it never generates rolls or a receipt. */
export function projectHazardCheckpoint(progress:SavedSessionProgress,hazard:BoundSimpleHazard,before:RuleSnapshot<HazardSettlementState>,settlement:Settlement,nowSeconds?:number):Projection|undefined{
 const id=hazard.placementId;
 const saved=restoreSimpleHazardState(hazard,progress.simpleHazardStates?.[id]);
 const previous=restoreSimpleHazardState(hazard,before.state.hazard);
 const next=restoreSimpleHazardState(hazard,settlement.snapshot.state.hazard);
 const receipt=settlement.receipt;
 if(!saved||!previous||previous.phase!=='trigger-pending'||!next||next.phase!=='spent'||
  next.transactionId!==previous.transactionId||next.targetId!==previous.targetId||
  receipt.status!=='completed'||receipt.request.id!==next.transactionId||
  receipt.request.actionId!==hazard.strike.triggerId||receipt.request.actorId!==id||
  !equal(receipt.request.targetIds,[next.targetId])||
  receipt.request.choices?.sourceId!==hazard.sourceId||receipt.request.choices?.strikeId!==hazard.strike.sourceId||
  receipt.revision!==before.revision+1||settlement.snapshot.revision!==receipt.revision||
  before.pending||settlement.snapshot.pending||
  !equal(settlement.snapshot.receipts,[...before.receipts,receipt])||
  receipt.events.filter(e=>e.type==='action.completed'&&e.data.placementId===id&&e.data.sourceId===hazard.sourceId).length!==1)return;
 const oldReceipt=progress.simpleHazardReceipts?.[id];
 if(oldReceipt)return saved.phase==='spent'&&equal(saved,next)&&equal(oldReceipt,receipt)?{status:'replayed',progress}:undefined;
 if(!equal(saved,previous))return;
 const from=before.state.combatants,to=settlement.snapshot.state.combatants;
 if(from.length!==to.length||new Set(from.map(c=>c.id)).size!==from.length||!from.some(c=>c.id===next.targetId))return;
 const hp={...progress.partyHp},conditions={...progress.partyConditions},temporaryHp={...progress.partyTemporaryHp};
 for(const old of from){
  const updated=to.find(c=>c.id===old.id);
  if(!updated||old.side!=='pc'||!Object.hasOwn(hp,old.id)||hp[old.id]!==old.currentHp||
   !equal(conditions[old.id]??[],old.conditions)||old.currentHp<=0||
   !Number.isSafeInteger(updated.currentHp)||updated.currentHp<=0||updated.currentHp>old.maxHp||
   updated.defeated)return;
  const damageEvent=receipt.events.find(e=>e.type==='damage.after');
  const damage=old.id===next.targetId?damageEvent?.data.amount??0:0;
  if(typeof damage!=='number')return;
  if(old.tempHp!==0||updated.tempHp!==0||temporaryHp[old.id]!==undefined){
   if(nowSeconds===undefined)return;
   const projected=projectSessionTemporaryHp(temporaryHp[old.id],old,updated,damage,nowSeconds);
   if(!projected)return;
   if(projected.pool)temporaryHp[old.id]=projected.pool;else delete temporaryHp[old.id];
  }
  // Only changes in the campaign-supported vitality fields are representable
  // here. Reject any extra effect on companions/resources/reactions/clocks.
  const {currentHp:_oldHp,conditions:_oldConditions,tempHp:_oldTemp,temporaryHpSource:_oldSource,...oldRest}=old;
  const {currentHp:_newHp,conditions:_newConditions,tempHp:_newTemp,temporaryHpSource:_newSource,...newRest}=updated;
  if(!equal(canonicalActor(oldRest),canonicalActor(newRest)))return;
  if(old.id!==next.targetId&&!equal(canonicalActor({...old}),canonicalActor({...updated})))return;
  if(!equal(old.conditions,updated.conditions))return; // no condition timeline owner yet
  if(old.id===next.targetId){
   const hits=receipt.events.filter(e=>e.type==='damage.after');
   const checks=receipt.events.filter(e=>e.type==='check.degree');
   if(checks.length!==1||hits.length>1)return;
   const hit=checks[0].data.degree==='success'||checks[0].data.degree==='criticalSuccess';
   const lost=hits[0]?.data.hpLost??0,amount=hits[0]?.data.amount??0;
   if(hit!==Boolean(hits.length)||typeof lost!=='number'||!Number.isSafeInteger(lost)||lost<0||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<lost||old.currentHp-updated.currentHp!==lost)return;
  }
  hp[old.id]=updated.currentHp;
  conditions[old.id]=structuredClone(updated.conditions);
 }
 return {status:'applied',progress:{...progress,partyHp:hp,partyConditions:conditions,...(progress.partyTemporaryHp?{partyTemporaryHp:temporaryHp}:{}),
  simpleHazardStates:{...progress.simpleHazardStates,[id]:next},
  simpleHazardReceipts:{...progress.simpleHazardReceipts,[id]:structuredClone(receipt)}}};
}
/** Use the existing durable storage draft transaction, not two independent
 * writes. The live owner must synchronize React state after acknowledgment
 * and prevent concurrent autosave while the transaction is pending. */
export async function commitHazardCheckpoint(campaignId:string,session:SessionModule,expected:SavedSessionProgress,hazard:BoundSimpleHazard,before:RuleSnapshot<HazardSettlementState>,settlement:Settlement,nowSeconds?:number){
 let result:Projection|undefined;
 await replaceCampaignStorage(draft=>{
  const current=loadSessionProgress(campaignId,session,draft);
  if(!current||!equal(current,expected))throw Error('Stale hazard session checkpoint');
  const node=session.nodes[current.currentNodeId];
  if(node?.type!=='exploration'||!node.hazardPlacements?.some(h=>h.id===hazard.placementId&&h.sourceId===hazard.sourceId))throw Error('Hazard is not in the active scene');
  result=projectHazardCheckpoint(current,hazard,before,settlement,nowSeconds);
  if(!result)throw Error('Hazard result is not representable by the current session owner');
  if(result.status==='applied')saveSessionProgress(campaignId,session,result.progress,draft);
 });
 return result!;
}
