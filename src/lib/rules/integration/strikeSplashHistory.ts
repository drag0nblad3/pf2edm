import type {StrikePhaseKind} from './strikeWindows';
import type {Combatant,CombatEncounterData,DegreeOfSuccess} from '../../../types/pf2e';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';
import {hasStrikeSplash,ownedStrikeSplash,strikeSplashAdmissionIssue} from './strikeSplashSource';
import {splashRecipients} from '../combat/splashTargets';
import {groupDamage} from '../../damagePackets';
import {projectBattlefieldTiles} from './battlefieldObjects';

type Tx=TransactionReceipt|PendingTransaction<Combatant[]>;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const hit=(d:unknown)=>d==='success'||d==='criticalSuccess';
const degrees=['success','criticalSuccess','failure','criticalFailure'];
type RecordValue=Record<string,unknown>;
function record(v:unknown):RecordValue|undefined{
 return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as RecordValue:undefined;
}
/** Every window that suspends the primary hit with its damage still unsettled, and those that follow it. */
const beforeDamage=new Set<string>(['damage','phase-familiar','cringe','protectors-sacrifice','intercept','redirect','champion','reaction-spell'] satisfies StrikePhaseKind[]);
const afterDamage=new Set<string>(['dutiful-retaliation','death-placement','youre-next','rapid-response','clever-gambit','exploit-blunder','misfire','wounded-rage'] satisfies StrikePhaseKind[]);
/** A suspended ordinary Strike has one registered-effect continuation.
 * Bind the unresolved recipient suffix to the frozen manifest, including
 * the primary's still-pending damage window. Never traverse arbitrary
 * nested JSON looking for a plausible queue. */
function pendingSplashIssue(tx:PendingTransaction<Combatant[]>,instance:string,actorId:string,primaryId:string,weaponId:string,remaining:readonly unknown[],settled:number):string|undefined{
 const outer=record(tx.continuation),inner=record(outer?.inner),phase=record(inner?.phase),input=record(phase?.input),owner=record(input?.instance),event=record(inner?.event),data=record(event?.data);
 if(outer?.kind!=='registered-effects-v1'||inner?.kind!=='strike-window-v1'||!phase||!input||!owner||!event||
  owner.id!==instance||owner.rootId!==tx.request.id||owner.actorId!==actorId||owner.mode!=='ordinary'||owner.actionId!=='basic:strike'||input.targetId!==primaryId||input.weaponId!==weaponId||
  event.transactionId!==tx.request.id||event.actorId!==actorId||event.actionId!=='basic:strike'||!same(event.instance,owner)||
  !tx.events.some(e=>e.id===event.id&&same(e,event)))return 'Invalid pending splash continuation owner';
 const secondary=phase.kind==='splash-familiar'||phase.kind==='splash-ferocity';
 // Windows after the last splash recipient hold no damage plan: nothing is left to settle.
 if(!remaining.length&&afterDamage.has(String(phase.kind)))return;
 if(!secondary&&!beforeDamage.has(String(phase.kind)))return 'Invalid pending splash damage phase';
 const plan=record(phase.plan),queue=record(secondary?phase.followup:plan?.splashFollowup);
 if(secondary){
  const first=remaining[0],ferocity=phase.kind==='splash-ferocity';
  if(!first||!same(event.targetIds,[first])||event.type!=='damage.before'||data?.splash!==true||
   data.window!==(ferocity?'ferocity':'phase-familiar')||event.id!==instance+(ferocity?':splash-ferocity:':':splash-window:')+first||
   phase.reactorId!==(ferocity?first:tx.workingState.find(c=>c.id===first)?.masterCombatantId))return 'Invalid pending splash recipient window';
 }else if(settled!==0||!same(event.targetIds,[primaryId])||plan?.targetId!==primaryId||plan.attackerId!==actorId){
  return 'Invalid pending primary splash damage window';
 }
 if(!remaining.length&&!secondary&&queue===undefined)return;
 if(!queue||queue.weaponId!==weaponId||queue.primaryId!==primaryId||!same(queue.recipientIds,remaining))return 'Pending splash recipient suffix differs from manifest';
}

/** History validates the action/attempt/recipient manifest, source packets,
 * damage events and paid response evidence. Historical locations are not
 * inferred from final positions. A pending action still has its pre-action
 * state, so its exact geometric projection is independently reproducible. */
export function strikeSplashHistoryIssue(snapshot:RuleSnapshot<Combatant[]>,enc:CombatEncounterData|undefined,round:number,pendingOnly=false):string|undefined{
 function validate(tx:Tx,pending:boolean):string|undefined{
  const r=tx.request,marks=tx.changes.filter(c=>c.type==='strike.splash'),checks=tx.changes.filter(c=>c.type==='strike.check'&&c.entityId===r.actorId);
  const manifests=checks.filter(c=>c.data.splashRecipients!==undefined);
  const actor=snapshot.state.find(c=>c.id===r.actorId),w=actor?.weapons.find(v=>v.id===r.choices?.weaponId);
  const owned=actor&&w&&enc&&hasStrikeSplash(w)?ownedStrikeSplash(actor,w,enc):undefined;
  const admitted=owned&&'packets' in owned&&w&&!strikeSplashAdmissionIssue(w,owned.packets);
  if(!marks.length&&!manifests.length&&!(admitted&&r.actionId==='basic:strike'&&checks.length))return;
  if(!enc||!actor||!w||!owned||!('packets' in owned)||!admitted||r.actionId!=='basic:strike'||r.targetIds.length!==1||checks.length!==1||manifests.length!==1)return 'Missing or foreign splash history authority';
  const check=manifests[0],d=check.data,ids=d.splashRecipients;
  const primaryId=r.targetIds[0],degree=d.degree;
  const events=tx.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.actorId===actor.id&&e.targetIds[0]===primaryId&&e.data.weaponId===w.id&&e.instance?.mode==='ordinary');
  if(events.length!==1||!events[0].instance||events[0].instance.rootId!==r.id||events[0].data.degree!==degree||!degrees.includes(String(degree))||d.targetId!==primaryId||d.weaponId!==w.id||d.hit!==hit(degree)||d.ordinary!==true||!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!snapshot.state.some(c=>c.id===id))||new Set(ids).size!==ids.length)return 'Malformed splash attack manifest';
  const instance=events[0].instance.id,attempts=tx.changes.filter(c=>c.type==='strike.attempt'&&c.entityId===actor.id);
  if(check.id!==instance+':strike.check'||attempts.length!==1)return 'Missing splash attack attempt';
  const attempt=attempts[0],ad=attempt.data;
  let clock:unknown;
  try{clock=JSON.parse(String(ad.turnId));}catch{return 'Malformed splash attempt clock';}
  if(!Array.isArray(clock)||clock.length!==2||clock[1]!==actor.id||!Number.isSafeInteger(clock[0])||clock[0]<1||clock[0]>round||attempt.id!==instance+':strike.attempt'||ad.weaponId!==w.id||ad.targetId!==primaryId||ad.outcome!==degree)return 'Splash attempt source or clock differs';
  if(degree==='criticalFailure'&&ids.length||hit(degree)&&ids.includes(primaryId)||degree==='failure'&&ids[0]!==primaryId)return 'Invalid splash degree recipients';
  const packets=groupDamage(owned.packets);
  if(new Set(marks.map(c=>c.entityId)).size!==marks.length||!same(marks.map(c=>c.entityId),ids.slice(0,marks.length))||!pending&&marks.length!==ids.length)return 'Missing, duplicate or reordered splash recipients';
  if(pending){
   const target=snapshot.state.find(c=>c.id===primaryId);
   if(!target)return 'Missing pending splash primary';
   const tiles=projectBattlefieldTiles(enc,snapshot.receipts,snapshot.state);
   const actual=splashRecipients(snapshot.state,target,degree as DegreeOfSuccess,false,tiles).map(v=>v.id).filter(id=>!hit(degree)||id!==primaryId);
   if(!same(actual,ids))return 'Pending splash recipient geometry differs';
   if(!('continuation' in tx))return 'Missing pending splash continuation';
   const issue=pendingSplashIssue(tx,instance,actor.id,primaryId,w.id,ids.slice(marks.length),marks.length);
   if(issue)return issue;
  }
  for(const m of marks){
   const md=m.data,victim=snapshot.state.find(c=>c.id===m.entityId)!;
   if(m.id!==instance+':strike.splash:'+victim.id||m.source.id!=='basic:strike'||md.actorId!==actor.id||md.primaryId!==primaryId||md.weaponId!==w.id||md.turnOwnerId!==actor.id||md.attemptId!==attempt.id||!same(md.packets,packets)||!Array.isArray(md.recoveryDice)||md.recoveryDice.some(n=>typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>20))return 'Invalid source-bound splash receipt';
   const after=tx.events.filter(e=>e.id===m.id+':after');
   if(after.length!==1||after[0].type!=='damage.after'||after[0].targetIds.length!==1||after[0].targetIds[0]!==victim.id||after[0].actorId!==actor.id||after[0].data.splash!==true||after[0].data.packets!==undefined&&!same(after[0].data.packets,packets))return 'Missing or foreign splash damage event';
   const window=instance+':splash-window:'+victim.id;
   const choice=JSON.stringify([window,victim.masterCombatantId,'phase-familiar']);
   const paid=tx.changes.filter(c=>c.type==='strike.phase-familiar'&&c.data.targetId===victim.id&&c.id===choice+':protect');
   const accepted=tx.decisions?.filter(v=>v.transactionId===r.id&&v.choiceId===choice)??[];
   if(md.phaseFamiliarResistance!==undefined){
    if(victim.companionKind!=='familiar'||paid.length!==1||accepted.length!==1||paid[0].entityId!==victim.masterCombatantId||paid[0].data.resistance!==md.phaseFamiliarResistance||tx.changes.indexOf(paid[0])>=tx.changes.indexOf(m)||!tx.events.some(e=>e.id===window&&e.data.splash===true&&e.targetIds[0]===victim.id))return 'Splash familiar protection lacks its paid response';
   }else if(paid.length||accepted.length)return 'Missing paid splash familiar protection';
   const ferocityWindow=instance+':splash-ferocity:'+victim.id,ferocityChoice=JSON.stringify([ferocityWindow,victim.id,typeof md.orcFerocity==='string'?md.orcFerocity:'orc-ferocity']);
   const ferocityPaid=tx.changes.filter(c=>c.type==='strike.ferocity-choice'&&(md.orcFerocity===undefined?c.entityId===victim.id&&c.id.startsWith(JSON.stringify([ferocityWindow]).slice(0,-1)):c.id===ferocityChoice+':choice'&&c.data.talisman===(md.orcFerocity===true?undefined:md.orcFerocity)));
   const ferocityAccepted=tx.decisions?.filter(v=>v.transactionId===r.id&&v.choiceId===ferocityChoice)??[];
   if(md.orcFerocity===true||typeof md.orcFerocity==='string'){
    if(ferocityPaid.length!==1||ferocityAccepted.length!==1||ferocityPaid[0].entityId!==victim.id||tx.changes.indexOf(ferocityPaid[0])>=tx.changes.indexOf(m)||!tx.events.some(e=>e.id===ferocityWindow&&e.data.window==='ferocity'&&e.data.splash===true&&e.targetIds[0]===victim.id))return 'Splash Ferocity lacks its accepted response';
   }else if(md.orcFerocity!==undefined||ferocityPaid.length||ferocityAccepted.length)return 'Invalid splash Ferocity receipt';
  }
 }
 if(!pendingOnly)for(const receipt of snapshot.receipts){const issue=validate(receipt,false);if(issue)return issue;}
 if(snapshot.pending)return validate(snapshot.pending,true);
}
