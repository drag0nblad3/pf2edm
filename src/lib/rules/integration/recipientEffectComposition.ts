import type {Combatant,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import type {DieRoller} from '../resolution/checks';
import {resolveExplicitSaveOutcome,validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {applyCombatHealing} from './combatHealing';
import {applyLiveCompiledEffect,liveCompiledEffectIssue,validateLiveCompiledEffects} from './liveCompiledEffects';
import {isJson} from '../core/predicates';

/** Trusted, post-check recipient operations. The owning native transaction
 * must bind source acquisition, targets, reaction windows and resources.
 * In particular a healing amount is already resolved and eligible for the
 * recipient; this helper never guesses vitality/void conversion. */
export type RecipientEffectStep=
 | {id:string;kind:'save-outcome';table:unknown;degree:DegreeOfSuccess;rank?:number;basePackets:DamagePacket[];fallbackDamageType:string;magical:boolean}
 | {id:string;kind:'heal';amount:number}
 | {id:string;kind:'compiled-effect';definition:CompiledEffectDefinition};
export interface RecipientEffectContext {
 transactionId:string;originId:string;targetId:string;encounterId:string;turnOwnerId:string;
}
export type RecipientEffectReceipt=
 | {id:string;kind:'save-outcome';damage:number;hpLost:number;conditions:string[];initiativeShift?:{ownerIndex:number;actorId:string;actorName:string;detail:string}}
 | {id:string;kind:'heal';restored:number;recoveredFromDying:boolean}
 | {id:string;kind:'compiled-effect';applicationId:string;sourceId:string};
const id=(x:unknown):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0;
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const record=(x:unknown):boolean=>!!x&&typeof x==='object'&&!Array.isArray(x);
const fields=(x:object,required:string[],optional:string[]=[])=>required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
const serializable=(x:unknown):boolean=>isJson(x);
// A runtime array check must not narrow a typed readonly array to any[].
const array=(x:unknown):boolean=>Array.isArray(x);
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','untyped']);
const degrees=new Set(['criticalSuccess','success','failure','criticalFailure']);
/** Validate the full sequence before the first die. No implicit ordering,
 * branch defaults, duplicated damage packets, or native effect replacement. */
export function recipientEffectCompositionIssue(state:readonly Combatant[],context:RecipientEffectContext,steps:readonly RecipientEffectStep[]):string|undefined{
 if(!context||![context.transactionId,context.originId,context.targetId,context.encounterId,context.turnOwnerId].every(id)||context.turnOwnerId!==context.originId)return 'Invalid or unsupported recipient context';
 const actorIds=new Set(state.map(a=>a.id));
 const origin=state.find(a=>a.id===context.originId),target=state.find(a=>a.id===context.targetId);
 if(actorIds.size!==state.length||!origin||origin.defeated||!target||target.defeated)return 'Invalid composition actor identity';
 // Shared HP belongs to the native damage/healing helpers, but applying
 // mixed operations across linked actors needs a reviewed deduplication rule.
 const linked=(a:Combatant)=>a.masterCombatantId||a.companionKind||a.mountedOnId||a.mountedRiderId||state.some(x=>x.masterCombatantId===a.id);
 if(linked(origin)||linked(target))return 'Linked recipient composition not migrated';
 if(!array(steps)||!steps.length||steps.length>8)return 'Invalid sequence size';
 const seen=new Set<string>(),sources=new Set<string>();
 let damage=false,heal=false;
 if(target.compiledEffects){
   const issue=validateLiveCompiledEffects(target.compiledEffects,target.id,actorIds);
   if(issue)return issue;
   for(const g of target.compiledEffects.groups)sources.add(g.sourceId);
 }
 for(const step of steps){
   if(!record(step)||!id(step.id)||seen.has(step.id)||!serializable(step))return 'Invalid or duplicate operation';
   seen.add(step.id);
   switch(step.kind){
    case 'save-outcome': {
     if(damage||!fields(step,['id','kind','table','degree','basePackets','fallbackDamageType','magical'],['rank'])||!degrees.has(step.degree)||!damageTypes.has(step.fallbackDamageType)||typeof step.magical!=='boolean'||!array(step.basePackets)||step.basePackets.length>8||step.basePackets.some(p=>!record(p)||!fields(p,['amount','type'],['precision'])||!count(p.amount)||!damageTypes.has(p.type)||p.precision!==undefined&&(!count(p.precision)||p.precision>p.amount))||new Set(step.basePackets.map(p=>p.type)).size!==step.basePackets.length||!Number.isSafeInteger(step.basePackets.reduce((sum,p)=>sum+p.amount,0)*2))return 'Invalid or overlapping damage operation';
     const issue=validateExplicitSaveOutcomes(step.table,step.rank);
     if(issue)return issue;
     damage=true;break;
    }
    case 'heal':
     if(heal||!fields(step,['id','kind','amount'])||!count(step.amount))return 'Invalid or duplicate healing operation';
     heal=true;break;
    case 'compiled-effect': {
     if(!fields(step,['id','kind','definition']))return 'Unknown compiled effect fields';
     const issue=liveCompiledEffectIssue(step.definition);
     if(issue)return issue;
     if(sources.has(step.definition.source.id))return 'Duplicate or overlapping compiled source';
     sources.add(step.definition.source.id);break;
    }
    default:return 'Unsupported operation';
   }
 }
}
function executeSequence(state:readonly Combatant[],context:RecipientEffectContext,steps:readonly RecipientEffectStep[],roll:DieRoller){
 const issue=recipientEffectCompositionIssue(state,context,steps);
 if(issue)throw Error(issue);
 let working=structuredClone([...state]);
 const receipts:RecipientEffectReceipt[]=[];
 for(const step of steps){
   const origin=working.find(a=>a.id===context.originId)!,target=working.find(a=>a.id===context.targetId)!;
   // Do not silently skip an operation if an earlier operation invalidated
   // its recipient. Complex conditional sequencing needs an explicit branch.
   if(origin.defeated||target.defeated)throw Error('Composition recipient no longer eligible');
   switch(step.kind){
    case 'save-outcome':{
     const outcome=resolveExplicitSaveOutcome(step.table,step.degree,step.basePackets,{originId:context.originId,targetId:context.targetId,rank:step.rank});
     const result=settleSaveOutcome(working,outcome,{originId:context.originId,targetId:context.targetId,turnOwnerId:context.turnOwnerId,fallbackDamageType:step.fallbackDamageType,criticalDamage:step.degree==='criticalFailure',magical:step.magical},roll);
     working=result.state;
     receipts.push({id:step.id,kind:step.kind,damage:result.damage,hpLost:result.hpDamage,conditions:outcome.conditions.map(c=>c.name),...('initiativeShift' in result&&result.initiativeShift?{initiativeShift:result.initiativeShift}:{})});break;
    }
    case 'heal':{
     const result=applyCombatHealing(working,context.targetId,step.amount,{magical:true});
     working=result.state;receipts.push({id:step.id,kind:step.kind,restored:result.restored,recoveredFromDying:result.recoveredFromDying});break;
    }
    case 'compiled-effect':{
     const applicationId=JSON.stringify([context.transactionId,context.targetId,step.id]);
     working=applyLiveCompiledEffect(working,step.definition,{id:applicationId,originId:context.originId,recipientId:context.targetId,encounterId:context.encounterId,turnOwnerId:context.turnOwnerId});
     receipts.push({id:step.id,kind:step.kind,applicationId,sourceId:step.definition.source.id});break;
    }
   }
 }
 return {state:working,receipts};
}
export interface RecipientEffectDie {sides:number;value:number}
/** Private settlement planning only. The returned tape belongs inside the
 * existing StateChange receipt; the caller must not publish this preview
 * separately. On failure ActionResolver rejects the whole transaction. */
export function planRecipientEffects(state:readonly Combatant[],context:RecipientEffectContext,steps:readonly RecipientEffectStep[],roll:DieRoller){
 const dice:RecipientEffectDie[]=[];
 const result=executeSequence(state,context,steps,sides=>{
   const value=roll(sides);
   if(!Number.isSafeInteger(sides)||sides<2||!Number.isSafeInteger(value)||value<1||value>sides)throw Error('Invalid composition die');
   dice.push({sides,value});return value;
 });
 return {...result,dice};
}
export function replayRecipientEffects(state:readonly Combatant[],context:RecipientEffectContext,steps:readonly RecipientEffectStep[],dice:readonly RecipientEffectDie[]){
 let index=0;
 const result=executeSequence(state,context,steps,sides=>{
   const die=dice[index++];
   if(!die||die.sides!==sides||!Number.isSafeInteger(die.value)||die.value<1||die.value>sides)throw Error('Invalid composition replay die');
   return die.value;
 });
 if(index!==dice.length)throw Error('Unused composition replay dice');
 return result;
}
