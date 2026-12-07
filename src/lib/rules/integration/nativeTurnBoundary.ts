import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,RuleEvent,StateChange,Json,ReactionDecision,ReactionChoice,EventResolution} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import {dieRollerFromRandom,checkedDie,type DieRoller} from '../resolution/checks';
import {planPersistentDamageBatch} from './persistentDamage';
import {applyCombatDamage,type CombatDamageInput} from './combatDamage';
import {oracleCurseFireDamage} from '../../oracleClass';
import {damageReactionCandidate} from './damageReactionEligibility';
import {phaseFamiliarReactionChange,applyPhaseFamiliarReactionChange} from './witchHexEffects';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {planBoneArmor} from './ruggedTravel';
import {settleTurnBoundary,type TurnBoundaryGeometry} from './turnBoundary';
import {reconcileCombatMutation} from './basicCombatState';
import {settleDyingRecovery,settleHeroicRecovery} from './dyingState';
import {hasCondition,getConditionValue} from '../combat/conditionState';
import {heritageRecoveryCheckDC} from '../../ancestryHeritageRules';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';

export const END_TURN='basic:end-turn';
const source={id:END_TURN,kind:'basic',name:'End Turn'} as const;
const definition:ActionDefinition={id:END_TURN,source,automation:'automated',traits:{},costs:[],target:{min:0,max:0,kind:'self'},effects:[{id:END_TURN+':boundary',type:'lifecycle.turn-boundary',data:{}}]};
export type NativeTurnGeometry=TurnBoundaryGeometry&{turnOwnerId:string;round:number};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
function endingUnits(state:readonly Combatant[],id:string){
 return state.filter(c=>c.id===id||c.masterCombatantId===id&&!c.defeated).sort((a,b)=>Number(b.id===id)-Number(a.id===id));
}
function capabilityIssue(state:readonly Combatant[],r:ActionRequest,g:NativeTurnGeometry){
 const actor=state.find(c=>c.id===g.turnOwnerId);
 if(r.actionId!==END_TURN||r.actorId!==g.turnOwnerId||r.targetIds.length||Object.keys(r.choices??{}).some(k=>k!=='recovery')||
    !actor||actor.masterCombatantId||!Number.isSafeInteger(g.round)||g.round<1||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid turn boundary';
 const recovery=r.choices?.recovery;
 if(recovery!==undefined&&(!['check','heroic'].includes(String(recovery))||actor.defeated||!hasCondition(actor,'Dying')))return 'Invalid dying recovery choice';
 // Native regeneration turn starts require a separate authoritative grant census.
 if(state.some(c=>c.regenerationState))return 'Regeneration lifecycle authority not available';
}
export function endTurnRequest(id:string,actorId:string,recovery?:'check'|'heroic'):ActionRequest{return {id,actorId,actionId:END_TURN,targetIds:[],...(recovery?{choices:{recovery}}:{})};}
type DamageDecision=Pick<ReactionDecision,'windowId'|'choiceId'>;
type Die={sides:number;value:number};
class TurnDamageWindow {
 constructor(readonly event:RuleEvent,readonly choice:ReactionChoice){}
}
function settle(state:readonly Combatant[],r:ActionRequest,g:NativeTurnGeometry,roll:DieRoller,decisions:readonly DamageDecision[]=[]){
 let decisionIndex=0;
 const why=capabilityIssue(state,r,g);if(why)throw Error(why);
 let working=[...state];
 const units=endingUnits(state,r.actorId),ids=new Set(units.map(c=>c.id));
 const events:RuleEvent[]=[];
 const event=(type:RuleEvent['type'],actorId:string,data:RuleEvent['data'],targetId=actorId,actionId=END_TURN)=>{
  events.push({id:r.id+':turn:'+events.length,transactionId:r.id,actionId,actorId,targetIds:[targetId],type,data});
 };
 const recovery=r.choices?.recovery;
 if(recovery){
   const owner=working.find(c=>c.id===r.actorId)!;
   const heroic=recovery==='heroic'?settleHeroicRecovery(owner):null;
   if(heroic){
     working=working.map(c=>c.id===owner.id?heroic:c);
     event('turn.recover',owner.id,{label:'Heroic Recovery',detail:'Spent remaining Hero Points to stabilize without increasing Wounded.'});
   }else{
     const dc=heritageRecoveryCheckDC(owner,getConditionValue(owner,'Dying'),owner.feats?.some(f=>f.name.toLowerCase()==='toughness')??false);
     const natural=roll(20),degree=evaluateDegreeOfSuccess(natural,natural,dc),result=settleDyingRecovery(owner,degree);
     working=working.map(c=>c.id===owner.id?result.actor:c);
     event('turn.recover',owner.id,{label:'Recovery Check',natural,dc,degree,dying:result.value,detail:'Flat check '+natural+' vs DC '+dc+'; '+degree+' (Dying '+result.value+').' });
   }
 }
 const damage=(targetId:string,input:CombatDamageInput,label:string)=>{
  const target=working.find(c=>c.id===targetId);
  if(!target||target.defeated)return;
  let protection:number|undefined;
  const candidate=damageReactionCandidate(working,targetId,false,input.rawDamage);
  if(candidate?.kind==='phase-familiar'){
    const windowId=r.id+':damage-window:'+decisionIndex;
    const trigger:RuleEvent={id:windowId,transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:[targetId],type:'damage.before',data:{window:'phase-familiar',amount:input.rawDamage,label}};
    const choice:ReactionChoice={id:JSON.stringify([windowId,candidate.reactorId,'phase-familiar']),eventId:windowId,reactorId:candidate.reactorId,actionId:'reaction:phase-familiar'};
    const decision=decisions[decisionIndex++];
    if(!decision)throw new TurnDamageWindow(trigger,choice);
    if(decision.windowId!==windowId||decision.choiceId!==null&&decision.choiceId!==choice.id)throw Error('Turn damage response changed');
    if(decision.choiceId===choice.id){
      const response=phaseFamiliarReactionChange(working,targetId,candidate.reactorId,roll(20),windowId+':protect');
      working=applyPhaseFamiliarReactionChange(working,response);
      protection=Number(response.data.resistance);
    }
  }
  const boneArmor=g.sizeGeometry&&(input.extra?.packets??[{type:input.damageType,amount:input.rawDamage}]).some(p=>p.type==='bludgeoning'&&p.amount>0)?planBoneArmor(target,working,g.sizeGeometry.tileMap):undefined;
  const result=applyCombatDamage(working,{...input,extra:{...input.extra,boneArmor,phaseFamiliarResistance:protection}},r.actorId,roll);
  working=result.state;
  event('damage.after',targetId,{label,amount:result.damage,hpLost:result.hpDamage,damageType:input.damageType,packets:json(input.extra?.packets??[{type:input.damageType,amount:input.rawDamage}])});
  for(const check of result.persistentRecovery??[])event('check.after',targetId,{label:'Persistent '+check.type+' recovery',natural:check.recovery.natural,dc:check.recovery.dc,success:check.recovery.success});
  if(result.initiativeShift)event('creature.dying',result.initiativeShift.actorId,{label:'Initiative Shift (Dying)',detail:result.initiativeShift.detail});
  for(const hit of result.boneArmor?.hits??[]){
   event('check.degree',targetId,{degree:hit.degree,saveType:'reflex'},hit.targetId,'creature:bone-armor');
   event('damage.after',targetId,{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'},hit.targetId,'creature:bone-armor');
  }
 };
 for(const unit of units){
   const current=working.find(c=>c.id===unit.id);
   if(!current||current.defeated)continue;
   const ticks=planPersistentDamageBatch(current.conditions,roll);
   if(ticks.length)damage(current.id,{targetId:current.id,rawDamage:ticks.reduce((sum,t)=>sum+t.rawDamage,0),damageType:ticks[0].type,extra:{packets:ticks.map(t=>({type:t.type,amount:t.rawDamage})),persistentRecovery:ticks.map(t=>t.condition)}},'Persistent Damage');
 }
 const owner=working.find(c=>c.id===r.actorId)!;
 const curse=oracleCurseFireDamage(owner);
 if(curse>0&&!owner.defeated)damage(owner.id,{targetId:owner.id,rawDamage:curse,damageType:'fire'},'Curse of Engulfing Flames');
 if(decisionIndex!==decisions.length)throw Error('Unused turn damage responses');
 event('turn.end',r.actorId,{round:g.round});
 const boundary=settleTurnBoundary(working,r.actorId,g.round,ids,g);
 // Preserve the exact same hold, temporary HP and reach reconciliation as ordinary combat mutations.
 const final=reconcileCombatMutation(state,boundary.state);
 for(const log of boundary.logs)event('turn.end',r.actorId,{log:json(log)});
 const next=final[boundary.nextIdx];
 if(next&&!next.defeated)event('turn.start',next.id,{round:boundary.nextRound});
 return {state:final,events,nextIndex:boundary.nextIdx,nextRound:boundary.nextRound};
}
/** The boundary is one atomic change. While suspended, keep its original
 * state and replay the already rolled prefix on a private draft. No actor
 * resource, damage or recovery is published until the final response. */
function boundaryPhase(state:readonly Combatant[],r:ActionRequest,g:NativeTurnGeometry,random:RandomSource,prefix:readonly Die[]=[],decisions:readonly DamageDecision[]=[]):EventResolution{
 const dice:Die[]=[],roll=dieRollerFromRandom(random);
 try{
  const result=settle(state,r,g,sides=>{
   const prior=prefix[dice.length];
   if(prior&&prior.sides!==sides)throw Error('Turn boundary dice mismatch');
   const value=checkedDie(prior?()=>prior.value:roll,sides);dice.push({sides,value});return value;
  },decisions);
  if(dice.length<prefix.length)throw Error('Unused turn boundary dice');
  const change:StateChange={id:r.id+':boundary',entityId:r.actorId,type:'lifecycle.turn-boundary',source,data:{dice:json(dice),decisions:json(decisions),nextIndex:result.nextIndex,nextRound:result.nextRound}};
  return {status:'continue',changes:[change],events:result.events,trace:[]};
 }catch(e){
  if(!(e instanceof TurnDamageWindow))throw e;
  if(dice.length<prefix.length||decisions.length!==Number(e.event.id.split(':').at(-1)))throw Error('Turn boundary continuation mismatch');
  return {status:'pending',windowId:e.event.id,choices:[e.choice],continuation:json({kind:'turn-damage-v1',dice,decisions}),events:[e.event]};
 }
}
function resolver(r:ActionRequest,g:NativeTurnGeometry){
 const registry=new RuleRegistry();registry.registerAction(definition);
 const issues=(state:readonly Combatant[])=>{const message=capabilityIssue(state,r,g);return message?[{code:'turn-boundary-unavailable',ruleId:END_TURN,message}]:[];};
 const ports:ResolverPorts<Combatant[]>={
  context:(_s,d,q)=>({actorId:q.actorId,targetIds:q.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),pay:()=>[],
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve(){throw Error('Turn boundary requires phased resolution');},
  resolvePhased:(state,_action,random)=>boundaryPhase(state,r,g,random),
  resumeResolution(state,_action,value,decision,random,history){
   const saved=value as unknown as {kind:string;dice:Die[];decisions:DamageDecision[]};
   if(saved?.kind!=='turn-damage-v1'||!Array.isArray(saved.dice)||!Array.isArray(saved.decisions))throw Error('Invalid turn damage continuation');
   const windows=history?.events.filter(e=>e.type==='damage.before'&&e.data.window==='phase-familiar')??[];
   if(windows.length!==saved.decisions.length+1||windows.at(-1)?.id!==decision.windowId||saved.decisions.some((d,i)=>d.windowId!==windows[i].id))throw Error('Turn damage history mismatch');
   return boundaryPhase(state,r,g,random,saved.dice,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}]);
  },
  mutate(state,change){
   if(change.type!=='lifecycle.turn-boundary'||change.entityId!==r.actorId||change.id!==r.id+':boundary')throw Error('Invalid turn boundary change');
   const tape=[...(change.data.dice as readonly Die[])];
   const result=settle(state,r,g,sides=>{
    const die=tape.shift();if(!die||die.sides!==sides)throw Error('Turn boundary dice mismatch');return checkedDie(()=>die.value,sides);
   },change.data.decisions as unknown as readonly DamageDecision[]);
   if(tape.length||result.nextIndex!==change.data.nextIndex||result.nextRound!==change.data.nextRound)throw Error('Turn boundary replay mismatch');
   return result.state;
  }
 };
 return new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
}
export function previewEndTurn(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:NativeTurnGeometry){return resolver(r,g).availability(snapshot,r);}
export function executeEndTurn(snapshot:RuleSnapshot<Combatant[]>,r:ActionRequest,g:NativeTurnGeometry,revision:number,random:RandomSource){return resolver(r,g).execute(snapshot,r,revision,random);}

export function resumeEndTurn(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,g:NativeTurnGeometry,revision:number,random:RandomSource){
 const request=snapshot.pending?.request??snapshot.receipts.find(x=>x.request.id===decision.transactionId)?.request;
 if(!request||request.actionId!==END_TURN)throw Error('No native turn boundary to resume');
 return resolver(request,g).resume(snapshot,decision,revision,random);
}
