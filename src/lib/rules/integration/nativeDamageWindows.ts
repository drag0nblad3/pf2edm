import type {Combatant,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest,ReactionChoice,ReactionDecision,RuleEvent,Json,RandomSource,ResolutionOutput,EventResolution} from '../core/contracts';
import type {DieRoller} from '../resolution/checks';
import {damageReactionCandidate} from './damageReactionEligibility';
import {phaseFamiliarReactionChange,applyPhaseFamiliarReactionChange} from './witchHexEffects';
import {consumeMagicShieldBlock,magicShieldHardnessFor} from './magicShieldBlock';
import {reduceDamagePackets} from '../../damagePackets';

export type DamageDecision=Pick<ReactionDecision,'windowId'|'choiceId'>;
export class NativeDamageWindow {
 constructor(readonly event:RuleEvent,readonly choice:ReactionChoice,readonly alternatives:readonly ReactionChoice[]=[]){}
 get choices(){return [this.choice,...this.alternatives];}
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
/** The root transaction owns all payment, damage and reaction effects.
 * A private draft is replayed with the recorded RNG prefix and decisions.
 * The event is scoped to one actual damage packet batch, not an action name. */
export function createDamageWindows(request:ActionRequest,decisions:readonly DamageDecision[],offset=0){
 let index=0;
 const receipts=new Map<string,{offset:number;decisions:readonly DamageDecision[]}>();
 /** A save choice and a later damage reaction share one ordered cursor.
  * The caller supplies the actual resolved check, never a UI-provided total.
  * Only the owning check adapter may authorize fortune eligibility. */
 function offerMany(kind:'save'|'damage',reactorId:string,actionIds:readonly string[],targetId:string,type:RuleEvent['type'],data:RuleEvent['data']){
  const windowId=request.id+':'+kind+'-window:'+(offset+index);
  const event:RuleEvent={id:windowId,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[targetId],type,data};
  if(!actionIds.length||new Set(actionIds).size!==actionIds.length)throw Error('Invalid native response alternatives');
  const choices:ReactionChoice[]=actionIds.map(actionId=>({id:JSON.stringify([windowId,reactorId,actionId.startsWith('reaction:')?actionId.slice(9):actionId]),eventId:windowId,reactorId,actionId}));
  const decision=decisions[index++];
  if(!decision)throw new NativeDamageWindow(event,choices[0],choices.slice(1));
  const chosen=choices.find(c=>c.id===decision.choiceId);
  if(decision.windowId!==windowId||decision.choiceId!==null&&!chosen)throw Error('Native response changed');
  return chosen?.actionId??null;
 }
 const offer=(kind:'save'|'damage',reactorId:string,actionId:string,targetId:string,type:RuleEvent['type'],data:RuleEvent['data'])=>offerMany(kind,reactorId,[actionId],targetId,type,data)===actionId;
 const postCheck=(target:Combatant,check:{natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess},actionIds:readonly string[])=>{
   if(!actionIds.length||target.side!=='pc'||target.defeated)return null;
   if(actionIds.some(a=>!a.startsWith('fortune:'))||!Number.isSafeInteger(check.natural)||check.natural<1||check.natural>20||!Number.isSafeInteger(check.rollTotal)||!Number.isSafeInteger(check.dc)||!['criticalSuccess','success','failure','criticalFailure'].includes(check.degree))throw Error('Invalid save check for fortune');
   return offerMany('save',target.id,actionIds,target.id,'check.after',{window:'hero',kind:'save',natural:check.natural,total:check.rollTotal,dc:check.dc,degree:check.degree});
 };
 return {
  chooseSaveBeforeRoll(target:Combatant,actionIds:readonly string[]){
   if(!actionIds.length||target.side!=='pc'||target.defeated)return null;
   if(actionIds.some(a=>!a.startsWith('reaction:')))throw Error('Invalid pre-save reaction alternatives');
   return offerMany('save',target.id,actionIds,target.id,'check.before',{window:'ancestry-save',kind:'save'});
  },
  chooseSaveAfterRoll:postCheck,
  chooseSaveHeroPoint(target:Combatant,check:{natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess},fortuneAvailable:boolean){
   if(!fortuneAvailable||target.side!=='pc'||target.defeated||!Number.isSafeInteger(target.heroPoints)||target.heroPoints<1)return false;
   return postCheck(target,check,['fortune:hero-point'])==='fortune:hero-point';
  },
  protect(state:readonly Combatant[],targetId:string,magical:boolean,packets:DamagePacket[],label:string,roll:DieRoller){
   const amount=packets.reduce((n,p)=>n+p.amount,0);
   const candidate=damageReactionCandidate(state,targetId,magical,amount);
   let working=[...state],phaseFamiliarResistance:number|undefined;
   if(candidate){
    const windowId=request.id+':damage-window:'+(offset+index);
    if(offer('damage',candidate.reactorId,'reaction:'+candidate.kind,targetId,'damage.before',{window:candidate.kind,amount,label})){
     if(candidate.kind==='phase-familiar'){
      const change=phaseFamiliarReactionChange(working,targetId,candidate.reactorId,roll(20),windowId+':protect');
      working=applyPhaseFamiliarReactionChange(working,change);
      phaseFamiliarResistance=Number(change.data.resistance);
     }else{
      const reactor=working.find(c=>c.id===candidate.reactorId)!;
      const hardness=magicShieldHardnessFor(reactor),paid=consumeMagicShieldBlock(reactor);
      if(!paid||hardness===undefined)throw Error('Magic Shield reaction no longer available');
      working=working.map(c=>c.id===reactor.id?paid:c);
      // Preserve the current compatibility Shield spell's magical damage
      // packet reduction. Strike Shield Block retains its distinct IWR policy.
      packets=reduceDamagePackets(packets,hardness,false);
     }
    }
   }
   return {state:working,packets,phaseFamiliarResistance};
  },
  record<T>(targetId:string,run:()=>T):T{
   const first=index,result=run();
   if(receipts.has(targetId))throw Error('Repeated damage recipient receipt');
   receipts.set(targetId,{offset:offset+first,decisions:decisions.slice(first,index)});
   return result;
  },
  receipt(targetId:string):Record<string,Json>{
   const r=receipts.get(targetId);return r?{damageOffset:r.offset,damageDecisions:json(r.decisions)}:{};
  },
  finish(){if(index!==decisions.length)throw Error('Unused damage responses');}
 };
}
export function damagePhase(kind:string,random:RandomSource,run:(rng:RandomSource,decisions:readonly DamageDecision[])=>ResolutionOutput,prefix:readonly number[]=[],decisions:readonly DamageDecision[]=[],attachTape=true):EventResolution{
 const tape:number[]=[];
 try{
  const result=run({next:()=>{const v=tape.length<prefix.length?prefix[tape.length]:random.next();if(!Number.isFinite(v)||v<0||v>=1)throw Error('Invalid damage dice tape');tape.push(v);return v;}},decisions);
  if(tape.length<prefix.length)throw Error('Unused damage dice prefix');
  return {status:'continue',...result,changes:attachTape?result.changes.map(c=>({...c,data:{...c.data,tape,decisions:json(decisions)}})):result.changes};
 }catch(e){
  if(!(e instanceof NativeDamageWindow))throw e;
  if(tape.length<prefix.length||e.event.id.split(':').at(-1)!==String(decisions.length))throw Error('Damage continuation mismatch');
  return {status:'pending',windowId:e.event.id,choices:e.choices,continuation:json({kind,tape,decisions}),events:[e.event]};
 }
}
export function resumeDamagePhase(kind:string,random:RandomSource,value:Json,decision:ReactionDecision,history:Readonly<ResolutionOutput>|undefined,run:(rng:RandomSource,decisions:readonly DamageDecision[])=>ResolutionOutput,attachTape=true){
 const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
 if(saved?.kind!==kind||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions))throw Error('Invalid damage continuation');
 const windows=history?.events.filter(e=>(e.type==='damage.before'&&e.id.startsWith(decision.transactionId+':damage-window:'))||(((e.type==='check.after'&&e.data.window==='hero')||(e.type==='check.before'&&e.data.window==='ancestry-save'))&&e.data.kind==='save'&&e.id.startsWith(decision.transactionId+':save-window:')))??[];
 if(windows.length!==saved.decisions.length+1||windows.at(-1)?.id!==decision.windowId||saved.decisions.some((d,i)=>d.windowId!==windows[i].id))throw Error('Damage window history mismatch');
 return damagePhase(kind,random,run,saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}],attachTape);
}

export function damageWindowsForReceipt(request:ActionRequest,data:Readonly<Record<string,Json>>){
 if(data.damageDecisions===undefined)return;
 if(typeof data.damageOffset!=='number'||!Number.isSafeInteger(data.damageOffset)||data.damageOffset<0||!Array.isArray(data.damageDecisions))throw Error('Invalid damage window receipt');
 return createDamageWindows(request,data.damageDecisions as unknown as readonly DamageDecision[],data.damageOffset);
}

/** Shared receipt mutation for a selected Hero Point fortune result. */
export function paySaveHeroPoint(state:readonly Combatant[],targetId:string,spent:boolean):readonly Combatant[]{
 if(!spent)return state;
 const target=state.find(a=>a.id===targetId);
 if(!target||target.side!=='pc'||target.defeated||!Number.isSafeInteger(target.heroPoints)||target.heroPoints<1)throw Error('Hero Point no longer available');
 return state.map(a=>a.id===targetId?{...a,heroPoints:a.heroPoints-1}:a);
}

/** The authoritative check owner supplies its normal resolver; always use
 * the second d20 when fortune is accepted. The same modifiers and degree
 * transformations are applied to both checks. */
export function resolveSaveWithHeroPoint<C extends {natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess}>(
 target:Combatant,resolve:(natural:number)=>C,roll:DieRoller,windows:ReturnType<typeof createDamageWindows>|undefined,fortuneEnabled:boolean
):C&{heroPointSpent:boolean}{
 const first=resolve(roll(20));
 const heroPointSpent=windows?.chooseSaveHeroPoint(target,first,fortuneEnabled)??false;
 return {...(heroPointSpent?resolve(roll(20)):first),heroPointSpent};
}
