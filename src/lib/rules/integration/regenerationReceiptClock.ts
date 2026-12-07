import type {Combatant} from '../../../types/pf2e';
import type {RuleSnapshot} from '../core/transactions';
import type {RegenerationDamageAuthority} from './combatDamage';
import type {RegenerationGrant} from './regeneration';
import {validateRegenerationSuppressions} from './regeneration';
import {END_TURN} from './nativeTurnBoundary';

/** Bounded clock projection from independently established initial initiative
 * and replay-verified native receipts. Saved regeneration state is NEVER used
 * to construct its own clock. This is not a checkpoint authenticator: callers
 * still need independent action replay and suppression reconstruction.
 * Legacy mutations, initiative shifts, roster changes and terminal boundaries
 * require a complete general lifecycle journal before production admission. */
export function projectRegenerationReceiptClock(
 encounterId:string,initialPrimaryIds:readonly string[],grants:readonly RegenerationGrant[],
 snapshot:RuleSnapshot<Combatant[]>,currentOwnerId:string,currentRound:number
):RegenerationDamageAuthority{
 const fail=(why:string):never=>{throw Error('Regeneration clock: '+why);};
 if(!encounterId||!initialPrimaryIds.length||initialPrimaryIds.some(id=>!id)||new Set(initialPrimaryIds).size!==initialPrimaryIds.length)
  fail('invalid initial initiative');
 validateRegenerationSuppressions(grants,[]);
 const roster=snapshot.state.filter(a=>!a.masterCombatantId).map(a=>a.id);
 if(JSON.stringify(roster)!==JSON.stringify(initialPrimaryIds))fail('primary roster/order changed');
 const indices=new Map<string,number>();
 for(const grant of grants){
  if(!initialPrimaryIds.includes(grant.recipientId))fail('unknown recipient');
  indices.set(grant.recipientId,grant.recipientId===initialPrimaryIds[0]?1:0);
 }
 let owner=initialPrimaryIds[0],round=1,revision=0;
 const receiptIds=new Set<string>();
 const projected=()=>[...indices.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([actorId,turn])=>({actorId,turn}));
 for(const receipt of snapshot.receipts){
  const decisions=receipt.decisions??[];
  if(receiptIds.has(receipt.request.id)||receipt.revision!==revision+1+decisions.length)
   fail('unrecorded or repeated mutation');
  receiptIds.add(receipt.request.id);revision=receipt.revision;
  // Dying can move initiative in the existing combat transition. A fixed
  // roster projection must not guess the historical initiative order.
  if(receipt.events.some(e=>e.type==='creature.dying'))fail('initiative-changing event requires journal');
  const boundaries=receipt.changes.filter(c=>c.type==='lifecycle.turn-boundary');
  const ends=receipt.events.filter(e=>e.type==='turn.end'&&e.data.round!==undefined);
  const starts=receipt.events.filter(e=>e.type==='turn.start');
  if(receipt.request.actionId!==END_TURN){
   if(boundaries.length||ends.length||starts.length)fail('unowned turn boundary');
   continue;
  }
  if(receipt.status!=='completed'||receipt.request.actorId!==owner||boundaries.length!==1||
    ends.length!==1||ends[0].actorId!==owner||ends[0].data.round!==round||starts.length!==1)
   fail('missing or inconsistent turn boundary');
  const change=boundaries[0],start=starts[0],next=start.actorId;
  if(change.entityId!==owner||change.id!==receipt.request.id+':boundary'||change.source.id!==END_TURN)
   fail('foreign turn boundary');
  const from=initialPrimaryIds.indexOf(owner),to=initialPrimaryIds.indexOf(next);
  if(to<0)fail('unknown next owner');
  const steps=(to-from+initialPrimaryIds.length)%initialPrimaryIds.length||initialPrimaryIds.length;
  for(let step=1;step<=steps;step++){
   const id=initialPrimaryIds[(from+step)%initialPrimaryIds.length],index=indices.get(id);
   if(index!==undefined){if(!Number.isSafeInteger(index+1))fail('clock overflow');indices.set(id,index+1);}
  }
  if(from+steps>=initialPrimaryIds.length)round++;
  if(change.data.nextRound!==round||start.data.round!==round||
    JSON.stringify(change.data.regenerationClock)!==JSON.stringify(projected()))
   fail('turn clock receipt differs from derived clock');
  owner=next;
 }
 // A pending reaction is still pre-action; committed clocks do not advance.
 const pendingRevision=snapshot.pending?1+snapshot.pending.decisions.length:0;
 if(snapshot.revision!==revision+pendingRevision)fail('unrecorded snapshot revision');
 if(owner!==currentOwnerId||round!==currentRound)fail('current initiative differs from history');
 return {encounterId,grants,recipientTurnIndices:indices};
}
