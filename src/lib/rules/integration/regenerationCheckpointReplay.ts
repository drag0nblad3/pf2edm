import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,ReactionDecision,RandomSource} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';
import {END_TURN,executeEndTurn,resumeEndTurn,type NativeTurnGeometry} from './nativeTurnBoundary';
import {routeNativeDamageRequest} from './nativeDamageRequest';
import {dispatchCombatAction,resumeCombatAction} from './basicCombatActions';
import {getBasicCombatRegistry} from './basicCombatRegistry';
import {regenerationBasicActionSupported,regenerationDamageChangeCovers,regenerationHealingChangeCovers} from './nativeRegenerationAuthority';
import type {GroundGeometry} from './groundMovement';
import type {ExecutionResult} from '../core/resolverContracts';
import {combatLightsForState} from './wispAbilities';
import {projectBattlefieldTiles} from './battlefieldObjects';
import {encounterRoundSeconds} from './encounterTime';
import {projectRegenerationReceiptClock} from './regenerationReceiptClock';
import {regenerationCheckpointIssue,type RegenerationCheckpointAuthority,type RegenerationGrant,type RegenerationActorState} from './regeneration';

function fail(message:string):never{throw Error('Regeneration replay: '+message);}
const same=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a)) as Json,JSON.parse(JSON.stringify(b)) as Json);
type Snapshot=RuleSnapshot<Combatant[]>;
function states(actors:readonly Combatant[]){
 const result=new Map<string,RegenerationActorState>();
 for(const a of actors)if(a.regenerationState)result.set(a.id,structuredClone(a.regenerationState));
 return result;
}
type ReplayBinding={
 begin:(snapshot:Snapshot,request:ActionRequest,random:RandomSource)=>ExecutionResult<Combatant[]>;
 resume:(snapshot:Snapshot,decision:ReactionDecision,random:RandomSource)=>ExecutionResult<Combatant[]>;
};
function replayAction(snapshot:Snapshot,request:ActionRequest,binding:ReplayBinding,draws:unknown,decisions:readonly ReactionDecision[]){
 if(!Array.isArray(draws)||draws.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>=1))fail('invalid dice tape');
 const tape=draws as number[];let cursor=0;
 const random={next:()=>{if(cursor>=tape.length)fail('missing dice draw');return tape[cursor++];}};
 let result=binding.begin(snapshot,request,random);
 for(const decision of decisions){
  if(result.status!=='pending')fail('unexpected reaction decision');
  result=binding.resume(result.snapshot,decision,random);
 }
 if(cursor!==tape.length)fail('unused dice draws');
 return result;
}
function replayBinding(request:ActionRequest,geometry:NativeTurnGeometry,ground?:GroundGeometry):ReplayBinding{
 if(request.actionId===END_TURN)return {
  begin:(s,q,r)=>executeEndTurn(s,q,geometry,s.revision,r),
  resume:(s,d,r)=>resumeEndTurn(s,d,geometry,s.revision,r)
 };
 // Only ordinary actions bound to the shared native regeneration path.
 const grantIds=new Set(geometry.regeneration?.grants.map(g=>g.recipientId));
 if(!ground||ground.encounter.id!==geometry.encounterId||ground.strike&&ground.strike.encounter.id!==geometry.encounterId||request.actorId!==geometry.turnOwnerId||
   request.actionId==='basic:strike'&&!ground.strike)
  fail('unbound historical or pending action');
 const g:GroundGeometry={...ground,...(ground.movementConsequences?{movementConsequences:{...ground.movementConsequences,turnOwnerId:geometry.turnOwnerId}}:{}),...(ground.strike?{strike:{...ground.strike,round:geometry.round,turnOwnerId:geometry.turnOwnerId,regeneration:geometry.regeneration,nowSeconds:encounterRoundSeconds(geometry.encounterStartSeconds,geometry.round)??ground.strike.nowSeconds}}:{})};
 if(!regenerationBasicActionSupported(getBasicCombatRegistry().action(request.actionId))){
  const strike=g.strike;
  if(!strike)fail('unbound historical or pending action');
  const dispatch=(s:Snapshot,r:RandomSource,d?:ReactionDecision)=>{
   const native=routeNativeDamageRequest(s,request,strike,r,d);
   if(!native||native.route.kind!=='native')fail('unbound historical or pending action');
   return native.route.result;
  };
  return {begin:(s,_q,r)=>dispatch(s,r),resume:(s,d,r)=>dispatch(s,r,d)};
 }
 const verify=(before:Snapshot,out:ReturnType<typeof dispatchCombatAction>)=>{
  if(out.route.route!=='resolver')fail('native dispatch declined replay');
  const result=out.route.result;
  // Only a shared regeneration-bound damage change can explain an HP
  // transition. Inspect the *re-executed* changes, never saved evidence.
  const after=result.status==='pending'?result.pending.workingState:result.snapshot.state;
  const changes=result.status==='pending'?result.pending.changes:result.status==='completed'||result.status==='disrupted'?result.receipt.changes:[];
  for(const id of grantIds){
   if(changes.some(c=>regenerationDamageChangeCovers(c,id)||regenerationHealingChangeCovers(c,id)))continue;
   const a=before.state.find(c=>c.id===id),b=after.find(c=>c.id===id);
   if(!a||!b||a.currentHp!==b.currentHp||a.defeated!==b.defeated||
     !same(a.regenerationState??null,b.regenerationState??null))fail('regeneration recipient requires native damage authority');
  }
  return result;
 };
 return {begin:(s,q,r)=>verify(s,dispatchCombatAction(s,q,s.revision,g,r)),
  resume:(s,d,r)=>verify(s,resumeCombatAction(s,d,s.revision,g,r))};
}

/** Exact bounded checkpoint reconstruction. Trusted encounter-start actors,
 * grants and geometry are external inputs, not taken from the saved roster.
 * Re-execute the actual native resolver using recorded dice and choices,
 * rather than treating raw damage events as post-mitigation evidence.
 * This intentionally rejects any action that is not yet replay-bound here.
 * Recorded dice are replay inputs, not proof of random fairness. */
export function replayRegenerationCheckpoint(
 encounterId:string,initialActors:readonly Combatant[],grants:readonly RegenerationGrant[],
 geometry:Omit<NativeTurnGeometry,'turnOwnerId'|'round'|'encounterId'|'regeneration'>,
 saved:Snapshot,savedOwnerId:string,savedRound:number,ground?:GroundGeometry
):RegenerationCheckpointAuthority{
 const roster=initialActors.filter(a=>!a.masterCombatantId).map(a=>a.id);
 if(!roster.length||initialActors.some(a=>a.regenerationState))fail('requires independent encounter-start state');
 let current:Snapshot={state:structuredClone([...initialActors]),receipts:[],revision:0};
 let owner=roster[0],round=1;
 let clock=projectRegenerationReceiptClock(encounterId,roster,grants,current,owner,round);
 const rosterKey=JSON.stringify([...roster].sort());
 const geometryFor=():NativeTurnGeometry=>{
  const tiles=ground?projectBattlefieldTiles(ground.encounter,current.receipts,current.state,ground.tileMap):undefined;
  return {...geometry,...(geometry.sizeGeometry&&tiles?{sizeGeometry:{...geometry.sizeGeometry,tileMap:tiles}}:{}),...(geometry.auraGeometry?{auraGeometry:{...geometry.auraGeometry,lightSources:combatLightsForState(geometry.auraGeometry.lightSources,current.state)}}:{}),turnOwnerId:owner,round,encounterId,regeneration:clock};
 };
 const groundFor=()=>ground?.strike?{...ground,strike:{...ground.strike,lightSources:combatLightsForState(ground.strike.lightSources,current.state)}}:ground;
 for(const receipt of saved.receipts){
  const result=replayAction(current,receipt.request,replayBinding(receipt.request,geometryFor(),groundFor()),receipt.randomDraws,receipt.decisions??[]);
  if((result.status!=='completed'&&result.status!=='disrupted')||!same(result.receipt,receipt))fail('native receipt differs from replay');
  current=result.snapshot;
  // Initiative order is the output of the actual native settlement, not
  // reconstructed from unverified saved events. Reordering is allowed;
  // creating/removing a primary slot still requires lifecycle ownership.
  if(JSON.stringify(current.state.filter(a=>!a.masterCombatantId).map(a=>a.id).sort())!==rosterKey)fail('primary roster changed');
  if(receipt.request.actionId===END_TURN){
   const changes=result.receipt.changes.filter(c=>c.type==='lifecycle.turn-boundary');
   if(changes.length!==1)fail('missing native boundary receipt');
   const next=current.state[Number(changes[0].data.nextIndex)];
   const nextRound=changes[0].data.nextRound;
   if(!next||next.defeated||next.masterCombatantId||typeof nextRound!=='number'||!Number.isSafeInteger(nextRound)||nextRound<round||nextRound>round+1||!result.receipt.events.some(e=>e.type==='turn.start'&&e.actorId===next.id&&e.data.round===nextRound))fail('invalid next initiative');
   // The replayed turn resolver ran the existing ordered lifecycle,
   // including any Dying initiative shift and skipped recipient slots.
   // Consume only its freshly computed clock, never the saved receipt.
   const rows=changes[0].data.regenerationClock;
   if(!Array.isArray(rows)||rows.length!==clock.recipientTurnIndices.size)fail('invalid replayed regeneration clock');
   const indices=new Map<string,number>();
   for(const row of rows as unknown as {actorId:string;turn:number}[]){
    const before=clock.recipientTurnIndices.get(row.actorId);
    if(before===undefined||indices.has(row.actorId)||!Number.isSafeInteger(row.turn)||row.turn<before||row.turn>before+1)fail('invalid replayed recipient clock');
    indices.set(row.actorId,row.turn);
   }
   clock={...clock,recipientTurnIndices:indices};
   owner=next.id;round=nextRound;
  }
 }
 if(owner!==savedOwnerId||round!==savedRound||!same(current.state,saved.state))fail('committed state differs from replay');
 const committed=states(current.state);
 let pending:ReadonlyMap<string,RegenerationActorState>|undefined;
 if(saved.pending){
  const result=replayAction(current,saved.pending.request,replayBinding(saved.pending.request,geometryFor(),groundFor()),saved.pending.random.draws,saved.pending.decisions);
  if(result.status!=='pending'||!result.snapshot.pending)fail('pending action did not replay to a window');
  // The recorded draw stream and cursor must match. A generator's future
  // source checkpoint is validated by the outer checkpoint codec; replay
  // with a tape alone cannot independently authenticate that future seed.
  const {random:actualRandom,...actual}=result.snapshot.pending;
  const {random:savedRandom,...wanted}=saved.pending;
  if(!same(actual,wanted)||actualRandom.cursor!==savedRandom.cursor||!same(actualRandom.draws,savedRandom.draws))
   fail('pending working state or continuation differs from replay');
  current=result.snapshot;
  pending=states(actual.workingState);
 }
 if(current.revision!==saved.revision)fail('unrecorded snapshot revision');
 const result:RegenerationCheckpointAuthority={...clock,committed,...(pending?{pending}:{})};
 const issue=regenerationCheckpointIssue(saved.state,encounterId,result);
 if(issue)fail(issue);
 if(saved.pending){const issue=regenerationCheckpointIssue(saved.pending.workingState,encounterId,result,true);if(issue)fail(issue);}
 return result;
}
