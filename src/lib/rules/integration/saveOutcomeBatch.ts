import type {ActionRequest,StateChange} from '../core/contracts';
import {damageWindowsForReceipt} from './nativeDamageWindows';
import {applyNativeSaveResponses,type SaveResponseContext} from './nativeSaveResponses';
import type {Combatant,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import {checkedDie,type DieRoller} from '../resolution/checks';

export type SaveBatchRollPolicy='shared'|'per-recipient';
export interface SaveBatchRollReceipt {readonly recipientId:string;readonly dice:readonly {sides:number;value:number}[];readonly packets:readonly DamagePacket[]}

export interface SaveBatchRecipient { readonly id:string; readonly coverBonus:number }
export type SaveBatchCheck<C,S>={kind:'resolved';check:C}|{kind:'skipped';detail:S};
export type SaveBatchEntry<C,S,T>=
 | {kind:'skipped';recipient:SaveBatchRecipient;detail:S}
 | {kind:'resolved';recipient:SaveBatchRecipient;check:C;basePackets:DamagePacket[];recoveryDice:number[];settlement:T};
export interface SaveBatchPorts<C extends {degree:DegreeOfSuccess},S,T extends {state:Combatant[]}> {
 /** Check against the paid pre-effect snapshot, never previously settled targets.
  * Owning resolver supplies actual save DC, visibility, immunity and roll context. */
 check(snapshot:readonly Combatant[],origin:Combatant,target:Combatant,recipient:SaveBatchRecipient,roll:DieRoller,
  /** After the recipients settled before this one: who still has a reaction. */working:readonly Combatant[]):SaveBatchCheck<C,S>;
 /** Shared by default, or once per eligible recipient when explicitly reviewed.
  * Always lazy: skipped targets never consume damage dice. */
 rollDamage(roll:DieRoller,recipient:SaveBatchRecipient):DamagePacket[];
 readonly rollPolicy?:SaveBatchRollPolicy;
 /** Pure post-reaction transition of the transaction working state. Any hidden
  * intel, temporary immunity, and outcome-specific rules belong to this port. */
 settle(working:readonly Combatant[],recipient:SaveBatchRecipient,check:C,basePackets:DamagePacket[],roll:DieRoller):T;
}
const degrees=new Set(['criticalSuccess','success','failure','criticalFailure']);
const copyPackets=(packets:readonly DamagePacket[]):DamagePacket[]=>structuredClone([...packets]);
/** Composition inside native ActionResolver, not a new transaction or payment
 * owner. All target IDs and cover candidates are checked before any roll.
 * The plan must originate from native geometry and reviewed target eligibility.
 * Callbacks must be pure except for the injected random source; no live
 * publication or reaction continuation occurs here. */
export function composeSaveBatch<C extends {degree:DegreeOfSuccess},S,T extends {state:Combatant[]}>(snapshot:readonly Combatant[],originId:string,recipients:readonly SaveBatchRecipient[],ports:SaveBatchPorts<C,S,T>,roll:DieRoller){
 const actors=new Map(snapshot.map(a=>[a.id,a]));
 const origin=actors.get(originId);
 if(actors.size!==snapshot.length||!origin||origin.defeated)throw Error('Invalid save batch origin');
 if(new Set(recipients.map(r=>r.id)).size!==recipients.length||recipients.some(r=>!actors.has(r.id)||actors.get(r.id)!.defeated||![0,2,4].includes(r.coverBonus)))throw Error('Invalid save batch recipients');
 const policy=ports.rollPolicy??'shared';
 if(policy!=='shared'&&policy!=='per-recipient')throw Error('Invalid save batch roll policy');
 const entries:SaveBatchEntry<C,S,T>[]=[],damageRolls:SaveBatchRollReceipt[]=[];
 let working=[...snapshot],base:DamagePacket[]|undefined;
 for(const recipient of recipients){
   const target=actors.get(recipient.id)!;
   const result=ports.check(snapshot,origin,target,recipient,roll,working);
   if(result.kind==='skipped'){entries.push({kind:'skipped',recipient,detail:result.detail});continue;}
   if(!degrees.has(result.check.degree))throw Error('Invalid resolved save degree');
   if(base===undefined||policy==='per-recipient'){
     const dice:{sides:number;value:number}[]=[];
     base=copyPackets(ports.rollDamage(sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;},recipient));
     damageRolls.push({recipientId:recipient.id,dice,packets:copyPackets(base)});
   }
   const recoveryDice:number[]=[];
   const settlement=ports.settle(working,recipient,result.check,copyPackets(base),sides=>{
     const n=roll(sides);
     if(!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid settlement die');
     recoveryDice.push(n);return n;
   });
   if(settlement.state.length!==snapshot.length||new Set(settlement.state.map(a=>a.id)).size!==snapshot.length||settlement.state.some(a=>!actors.has(a.id)))throw Error('Invalid save batch settlement identities');
   working=settlement.state;
   entries.push({kind:'resolved',recipient,check:result.check,basePackets:copyPackets(base),recoveryDice,settlement});
 }
 return {state:working,entries,basePackets:policy==='shared'&&base!==undefined?copyPackets(base):undefined,damageRolls};
}

/** Replay the same recipient settlement under its recorded save responses,
 * recovery dice and damage decisions. No source-specific replay engine. */
export function replaySaveBatchRecipient<T>(state:readonly Combatant[],request:ActionRequest,change:StateChange,context:SaveResponseContext,enabled:boolean,nowSeconds:number|undefined,settle:(paid:readonly Combatant[],roll:DieRoller,windows:ReturnType<typeof damageWindowsForReceipt>)=>T):T{
 const tape=[...(change.data.recoveryDice as readonly number[])];
 const windows=damageWindowsForReceipt(request,change.data,nowSeconds);
 const paid=applyNativeSaveResponses(state,change.entityId,context,change.data,enabled);
 const result=settle(paid,sides=>checkedDie(()=>{const n=tape.shift();if(n===undefined)throw Error('Missing recovery die');return n;},sides),windows);
 windows?.finish();
 if(tape.length)throw Error('Unused recovery dice');
 return result;
}
