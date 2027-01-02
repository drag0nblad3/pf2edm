import {PUT_OFF_CHOICE} from '../combat/suppressedEffects';
import {INEVITABLE_RETURN,deathPlacementOwners,settleDeathPlacement,type DeathPlacementGeometry} from './ownedDeathReaction';
import type {Combatant,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest,ReactionChoice,ReactionDecision,RuleEvent,Json,RandomSource,ResolutionOutput,EventResolution} from '../core/contracts';
import {AMPED_GUIDANCE} from './ampedGuidance';
import type {DieRoller} from '../resolution/checks';
import {lifelinkOwner,payLifelink,damageReactionCandidate} from './damageReactionEligibility';
import {RESILIENT_CHASSIS,UNEXPECTED_SHIFT,applyUnexpectedShiftPayment,resilientChassisEligible,payResilientChassis,unexpectedShiftEligible,unexpectedShiftPayment} from './ancestryDamageReactions';
import {anyDamageReactions,applyPublishedReaction,publishedReactionChanges} from './publishedReactions';
import {phaseFamiliarReactionChange,applyPhaseFamiliarReactionChange} from './witchHexEffects';
import {applySacrificePayment,sacrificeOffers,sacrificePayment,sacrificeFrom,type DamageSacrifice} from './protectorsSacrifice';
import {REACTION_SPELL_WINDOW,offerReactionSpells,type ReactionSpellOffer} from './reactionSpells';
import type {ReactionResistance} from './combatDamageInput';
import {consumeMagicShieldBlock} from './magicShieldBlock';
import {reduceDamagePackets} from '../../damagePackets';
import {survivalActionId,survivalChoices,type Lethality} from '../effects/survivalReaction';
import {RAPID_RESPONSE_WINDOW,reducedAllyToZero,rapidResponsePlans,rapidResponseActionId,rapidResponseSquare,applyRapidResponse} from './rapidResponse';

export type DamageDecision=Pick<ReactionDecision,'windowId'|'choiceId'>;
export class NativeDamageWindow {
 constructor(readonly event:RuleEvent,readonly choice:ReactionChoice,readonly alternatives:readonly ReactionChoice[]=[]){}
 get choices(){return [this.choice,...this.alternatives];}
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
/** Spells cast in answer while one set of decisions plays out, for the phase that plays it to report. */
const casts=new WeakMap<readonly DamageDecision[],Map<string,RuleEvent>>();
const noteCast=(decisions:readonly DamageDecision[],event:RuleEvent)=>{casts.set(decisions,(casts.get(decisions)??new Map()).set(event.id,event));};
/** The root transaction owns all payment, damage and reaction effects.
 * A private draft is replayed with the recorded RNG prefix and decisions.
 * The event is scoped to one actual damage packet batch, not an action name. */
/** prefix names this owner's windows; it defaults to the transaction id. A fanned-out
 * effect occurrence passes its own occurrence id so sibling recipients never collide. */
export function createDamageWindows(request:ActionRequest,decisions:readonly DamageDecision[],offset=0,nowSeconds?:number,prefix=request.id){
 let index=0;
 const rerolled=new Set<string>();
 const receipts=new Map<string,{offset:number;decisions:readonly DamageDecision[]}>();
 /** A save choice and a later damage reaction share one ordered cursor.
  * The caller supplies the actual resolved check, never a UI-provided total.
  * Only the owning check adapter may authorize fortune eligibility. */
 function offerMany(kind:'save'|'damage',reactorId:string,actionIds:readonly string[],targetId:string,type:RuleEvent['type'],data:RuleEvent['data']){
  const windowId=prefix+':'+kind+'-window:'+(offset+index);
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
  /** An ordinary mandatory target decision uses the same deterministic replay
   * transport, but is labeled and never spends a reaction. */
  chooseDamageRecipient(actor:Combatant,targets:readonly Combatant[],label:string):string|undefined{
   if(!targets.length)return;
   if(targets.length===1)return targets[0].id;
   if(actor.side!=='pc')return [...targets].sort((a,b)=>Number(a.side===actor.side)-Number(b.side===actor.side)||a.currentHp-b.currentHp||a.id.localeCompare(b.id))[0].id;
   const windowId=prefix+':damage-window:'+(offset+index),event:RuleEvent={id:windowId,transactionId:request.id,actorId:actor.id,actionId:request.actionId,targetIds:targets.map(t=>t.id),type:'action.choice',data:{window:'end-turn-damage',label}};
   const choices:ReactionChoice[]=targets.map(t=>({id:JSON.stringify([windowId,t.id]),eventId:windowId,reactorId:actor.id,actionId:'choice:damage-recipient',decisionLabel:label+' — '+t.name,decisionTargetId:t.id}));
   const decision=decisions[index++];if(!decision)throw new NativeDamageWindow(event,choices[0],choices.slice(1));
   const chosen=choices.find(c=>c.id===decision.choiceId);if(decision.windowId!==windowId||!chosen)throw Error('Damage recipient choice changed');
   return chosen.decisionTargetId;
  },
  chooseSaveBeforeRoll(target:Combatant,actionIds:readonly string[],/** An ally who helps with it. */reactor:Combatant=target){
   if(!actionIds.length||reactor.side!=='pc'||reactor.defeated)return null;
   if(actionIds.some(a=>!a.startsWith('reaction:')))throw Error('Invalid pre-save reaction alternatives');
   return offerMany('save',reactor.id,actionIds,target.id,'check.before',{window:'ancestry-save',kind:'save'});
  },
  chooseSaveFortuneBeforeRoll(target:Combatant,actionId:string){
   if(target.side!=='pc'||target.defeated||actionId!=='fortune:bit-of-luck')return false;
   return offer('save',target.id,actionId,target.id,'check.before',{window:'ancestry-save',kind:'save'});
  },
  chooseSaveAfterRoll:postCheck,
  /** Independent optional free action after the final save result. */
  chooseSaveFreeAction(target:Combatant,check:{natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess},actionId:string){
   if(target.side!=='pc'||target.defeated)return false;
   return offer('save',target.id,actionId,target.id,'check.after',{window:'save-free-action',kind:'save',natural:check.natural,total:check.rollTotal,dc:check.dc,degree:check.degree});
  },
  /** A reaction, the target's or an ally's, that rerolls or lifts this save. Each creature takes one per transaction. */
  chooseSaveReroll(reactor:Combatant,target:Combatant,check:{natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess},actionId:string){
   if(rerolled.has(reactor.id)||reactor.side!=='pc'||reactor.defeated||!actionId.startsWith('fortune:save-reroll:')&&!actionId.startsWith('reaction:save-answer:')&&actionId!==AMPED_GUIDANCE&&actionId!==PUT_OFF_CHOICE)return false;
   const taken=offer('save',reactor.id,actionId,target.id,'check.after',{window:'hero',kind:'save',natural:check.natural,total:check.rollTotal,dc:check.dc,degree:check.degree});
   if(taken)rerolled.add(reactor.id);
   return taken;
  },
  chooseSaveHeroPoint(target:Combatant,check:{natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess},fortuneAvailable:boolean){
   if(!fortuneAvailable||target.side!=='pc'||target.defeated||!Number.isSafeInteger(target.heroPoints)||target.heroPoints<1)return false;
   return postCheck(target,check,['fortune:hero-point'])==='fortune:hero-point';
  },
  protect(state:readonly Combatant[],targetId:string,magical:boolean,packets:DamagePacket[],label:string,roll:DieRoller,mitigatedAmount?:number,lethality?:Lethality,spells?:ReactionSpellOffer):{reactionResistances?:readonly ReactionResistance[];state:Combatant[];packets:DamagePacket[];lifelinkOwnerId?:string;phaseFamiliarResistance?:number;magicShieldHardness?:number;orcFerocity?:true|string;sacrifice?:DamageSacrifice}{
   let amount=mitigatedAmount??packets.reduce((n,p)=>n+p.amount,0);
   if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid damage response amount');
   let working=[...state],phaseFamiliarResistance:number|undefined,magicShieldHardness:number|undefined;
   let resisted:{reactionResistances?:readonly ReactionResistance[]}={};
   if(spells){
    const cast=offerReactionSpells(working,targetId,spells,(reactorId,actionIds,left)=>{
     const eventId=prefix+':damage-window:'+(offset+index),actionId=offerMany('damage',reactorId,actionIds,targetId,'damage.before',{window:REACTION_SPELL_WINDOW,amount:left,label});
     return actionId?{actionId,eventId}:undefined;
    },roll,(casterId,eventId,{source,resists,value,success,natural,to})=>noteCast(decisions,{id:eventId+':cast',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[targetId],type:'check.after',
     data:{kind:REACTION_SPELL_WINDOW,casterId,sourceId:source.id,name:source.name,resists,value,success,natural,...(to?{toX:to.x,toY:to.y}:{})}}));
    working=cast.state;
    if(cast.given.length)resisted={reactionResistances:cast.given};
    if(mitigatedAmount!==undefined)amount=cast.amount;
   }
   state=working;
   const target=working.find(c=>c.id===targetId);
   if(mitigatedAmount!==undefined&&target&&resilientChassisEligible(target,amount)&&offer('damage',target.id,RESILIENT_CHASSIS,targetId,'damage.before',{window:'resilient-chassis',amount,label}))working=working.map(c=>c.id===targetId?payResilientChassis(c,amount):c);
   const candidate=damageReactionCandidate(working,targetId,magical,amount);
   const owner=mitigatedAmount===undefined?undefined:lifelinkOwner(state,targetId,amount);
   if(owner){
    const phase=candidate?.kind==='phase-familiar'&&candidate.reactorId===owner.id;
    const selected=offerMany('damage',owner.id,phase?['reaction:lifelink','reaction:phase-familiar']:['reaction:lifelink'],targetId,'damage.before',{window:'lifelink',amount,label});
    if(selected==='reaction:lifelink')return {state:payLifelink(state,targetId,amount,owner.id),packets,lifelinkOwnerId:owner.id,...resisted};
    if(!selected)return {state:working,packets,...resisted};
    const change=phaseFamiliarReactionChange(working,targetId,owner.id,roll(20),prefix+':damage-window:'+(offset+index-1)+':protect');
    working=applyPhaseFamiliarReactionChange(working,change);
    phaseFamiliarResistance=Number(change.data.resistance);
   }else if(candidate){
    const windowId=prefix+':damage-window:'+(offset+index);
    const answers=candidate.kind==='magic-shield-block'?candidate.blocks.map(b=>b.actionId):['reaction:'+candidate.kind];
    const answer=offerMany('damage',candidate.reactorId,answers,targetId,'damage.before',{window:candidate.kind,amount,label});
    if(answer){
     if(candidate.kind==='phase-familiar'){
      const change=phaseFamiliarReactionChange(working,targetId,candidate.reactorId,roll(20),windowId+':protect');
      working=applyPhaseFamiliarReactionChange(working,change);
      phaseFamiliarResistance=Number(change.data.resistance);
     }else{
      const hardness=candidate.blocks.find(b=>b.actionId===answer)!.hardness,paid=consumeMagicShieldBlock(working,targetId,hardness,nowSeconds);
      if(!paid)throw Error('Magic Shield reaction no longer available');
      working=paid;
      // Opt-in owners settle Hardness after IWR; unmigrated callers retain
      // their existing packet reduction until their settlement is migrated.
      if(mitigatedAmount!==undefined)magicShieldHardness=hardness;
      else packets=reduceDamagePackets(packets,hardness,false);
     }
    }
   }
   const shifter=working.find(c=>c.id===targetId);
   if(phaseFamiliarResistance===undefined&&shifter&&unexpectedShiftEligible(shifter,amount)){
    const windowId=prefix+':damage-window:'+(offset+index);
    if(offer('damage',targetId,UNEXPECTED_SHIFT,targetId,'damage.before',{window:'unexpected-shift',amount,label})){
     const change=unexpectedShiftPayment(windowId+':shift',shifter,windowId,amount,roll(20),request.actorId);
     working=applyUnexpectedShiftPayment(working,change);
     if(Number(change.data.resistance)>0)phaseFamiliarResistance=Number(change.data.resistance);
    }
   }
   const answering=working.find(c=>c.id===targetId),clock={encounterId:'',round:0,...(nowSeconds===undefined?{}:{nowSeconds})},dealer=working.find(c=>c.id===request.actorId);
   if(phaseFamiliarResistance===undefined&&answering&&dealer&&amount>0)for(const actionId of anyDamageReactions(answering,dealer,packets,clock)){
    const windowId=prefix+':damage-window:'+(offset+index);
    if(!offer('damage',targetId,actionId,targetId,'damage.before',{window:'published-reaction',amount,label}))continue;
    const [change]=publishedReactionChanges(windowId+':answer',answering,actionId,windowId,dealer,undefined,clock,undefined,{packets,turnOwnerId:request.actorId});
    working=applyPublishedReaction(working,change);
    if(Number(change.data.value)>0)phaseFamiliarResistance=Number(change.data.value);
    break;
   }
   // Survival reactions (Orc Ferocity, Ferocity Mimicry) and survival talismans: offered after any declined protection, on the actual post-IWR amount (as in Strikes).
   // Only owners that pass lethality also apply the accepted reaction to the damage.
   const after=working.find(c=>c.id===targetId);
   // After a magical Shield Block only what still gets through counts.
   let left=Math.max(0,amount-(magicShieldHardness??phaseFamiliarResistance??0)),sacrifice:DamageSacrifice|undefined;
   // Protector's Sacrifice: another creature takes part of what is left on itself.
   if(lethality&&mitigatedAmount!==undefined)for(const {casterId,actionId} of sacrificeOffers(working,targetId,left,lethality)){
    if(!offer('damage',casterId,actionId,targetId,'damage.before',{window:'protectors-sacrifice',amount:left,label}))continue;
    const eventId=prefix+':damage-window:'+(offset+index-1),choice={id:JSON.stringify([eventId,casterId,actionId]),eventId,reactorId:casterId,actionId};
    const paid=sacrificePayment(working,choice,{id:eventId,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[targetId],type:'damage.before',data:{window:'protectors-sacrifice',amount:left,critical:lethality.critical===true,nonlethal:lethality.nonlethal===true,death:lethality.death===true}},()=>roll(20));
    working=applySacrificePayment(working,paid);
    sacrifice=sacrificeFrom(paid);left-=sacrifice?.amount??0;
    break;
   }
   const survival=lethality&&!lethality.death&&mitigatedAmount!==undefined&&phaseFamiliarResistance===undefined&&after?survivalChoices(after,left,lethality.critical===true,lethality.nonlethal===true):[];
   if(survival.length){
    const chosen=offerMany('damage',after!.id,survival.map(survivalActionId),targetId,'damage.before',{window:'ferocity',amount:left,critical:lethality!.critical===true,nonlethal:lethality!.nonlethal===true,label});
    if(chosen)return {...resisted,state:working,packets,phaseFamiliarResistance,magicShieldHardness,...(sacrifice?{sacrifice}:{}),orcFerocity:survival.find(c=>survivalActionId(c)===chosen)!};
   }
   return {...resisted,state:working,packets,phaseFamiliarResistance,magicShieldHardness,...(sacrifice?{sacrifice}:{})};
  },
  /** One optional third-party reaction on the same ordered decision tape
   * (e.g. Emotional Push after a failed save). True when accepted. */
  offerReaction(reactorId:string,actionId:string,targetId:string,type:RuleEvent['type'],data:RuleEvent['data']){
   if(!actionId.startsWith('reaction:'))throw Error('Invalid third-party reaction');
   return offer('damage',reactorId,actionId,targetId,type,data);
  },
  /** Post-mitigation death uses this same ordered decision tape, including
   * multiple eligible reactors. A declined offer consumes no reaction. */
  afterDeath(before:readonly Combatant[],after:Combatant[],targetId:string,g:DeathPlacementGeometry){
   for(const owner of after){
    const eventId=prefix+':damage-window:'+(offset+index);
    if(!deathPlacementOwners(before,after,targetId,eventId,g).includes(owner.id))continue;
    if(offer('damage',owner.id,INEVITABLE_RETURN,targetId,'creature.defeated',{window:'death-placement',death:true}))
     return settleDeathPlacement(before,after,owner.id,targetId,eventId,g);
   }
   // Rapid Response: an ally of a creature reduced to 0 HP Strides toward it.
   if(reducedAllyToZero(before.find(c=>c.id===targetId),after.find(c=>c.id===targetId)))for(const owner of after){
    const squares=rapidResponsePlans(after,owner.id,targetId,g);
    if(!squares.length)continue;
    const chosen=offerMany('damage',owner.id,squares.map(rapidResponseActionId),targetId,'creature.defeated',{window:RAPID_RESPONSE_WINDOW});
    const square=chosen?rapidResponseSquare(chosen):undefined;
    if(square)return applyRapidResponse(after,owner.id,targetId,g,square);
   }
   return after;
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
  casts.delete(decisions);
  const played=run({next:()=>{const v=tape.length<prefix.length?prefix[tape.length]:random.next();if(!Number.isFinite(v)||v<0||v>=1)throw Error('Invalid damage dice tape');tape.push(v);return v;}},decisions),result={...played,events:[...casts.get(decisions)?.values()??[],...played.events]};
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
 const windows=history?.events.filter(e=>((e.type==='damage.before'||e.type==='action.choice'&&e.data.window==='end-turn-damage'||e.type==='creature.defeated'&&(e.data.window==='death-placement'&&e.data.death===true||e.data.window==='rapid-response')||e.type==='check.degree'&&e.data.window==='emotional-push'||e.type==='movement.leave'&&e.data.window==='blade-brake')&&e.id.startsWith(decision.transactionId+':damage-window:'))||(((e.type==='check.after'&&(e.data.window==='hero'||e.data.window==='save-free-action'))||(e.type==='check.before'&&e.data.window==='ancestry-save'))&&e.data.kind==='save'&&e.id.startsWith(decision.transactionId+':save-window:')))??[];
 if(windows.length!==saved.decisions.length+1||windows.at(-1)?.id!==decision.windowId||saved.decisions.some((d,i)=>d.windowId!==windows[i].id))throw Error('Damage window history mismatch');
 return damagePhase(kind,random,run,saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}],attachTape);
}

export function damageWindowsForReceipt(request:ActionRequest,data:Readonly<Record<string,Json>>,nowSeconds?:number){
 if(data.damageDecisions===undefined)return;
 if(typeof data.damageOffset!=='number'||!Number.isSafeInteger(data.damageOffset)||data.damageOffset<0||!Array.isArray(data.damageDecisions))throw Error('Invalid damage window receipt');
 return createDamageWindows(request,data.damageDecisions as unknown as readonly DamageDecision[],data.damageOffset,nowSeconds);
}

/** Shared receipt mutation for a selected Hero Point fortune result. */
export function paySaveHeroPoint(state:readonly Combatant[],targetId:string,spent:boolean):readonly Combatant[]{
 if(!spent)return state;
 const target=state.find(a=>a.id===targetId);
 if(!target||target.side!=='pc'||target.defeated||!Number.isSafeInteger(target.heroPoints)||target.heroPoints<1)throw Error('Hero Point no longer available');
 return state.map(a=>a.id===targetId?{...a,heroPoints:a.heroPoints-1}:a);
}
