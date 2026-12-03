import type { Combatant, DamagePacket } from '../../../types/pf2e';
import type { EventResolution, Json, RandomSource, ReactionChoice, ReactionDecision, RuleEvent, StateChange } from '../core/contracts';
import type { EffectHandler, EffectInvocation } from '../core/effectRegistry';
import { applyChanges } from '../core/transactions';
import { createReactionDriver } from '../resolution/reactions.mjs';
import { matchReactionTrigger } from '../resolution/reactionTriggers.mjs';
import { getEffectiveAC, getTargetVisibilityState, hasCondition, isShieldBroken, cannotAct } from '../../combatEngine';
import { canOfferReaction } from '../../playerRules';
import { resolveShieldBlock } from '../resolution/damage';
import { reduceDamagePackets } from '../../damagePackets';
import { STRIKE,strikeSource,strikePilotIssues,strikeEvent,resolvePilotStrike,finishStrikeDamage,applyStrikeChange,type DeferredStrikeDamage,type StrikeGeometry } from './atomicStrike';

const NIMBLE='reaction:nimble-dodge', BLOCK='reaction:shield-block';
type Saved={kind:'strike-defense-v1';occurrenceId:string;phase:'targeting'|'damage';reaction:Json;damage?:DeferredStrikeDamage};
const wire=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
export function createStrikeWindowHandler(geometry:StrikeGeometry):EffectHandler<Combatant[]>{
 const candidate=(state:readonly Combatant[],event:RuleEvent):ReactionChoice[]=>{
  const t=state.find(c=>c.id===event.targetIds[0]),a=state.find(c=>c.id===event.actorId);
  if(!geometry.defensiveWindows||!t||!a||t.side!=='pc'||!canOfferReaction(t)||cannotAct(t))return [];
  let actionId:string|undefined;
  if(event.type==='check.before'&&t.hasNimbleDodge){
   const visible=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,geometry.lightSources,geometry.darknessZones).state!=='hidden';
   const m=matchReactionTrigger('nimble-dodge',event,t.id,{targetId:t.id,checkKind:'attack',targetedByAttack:true,canSeeAttacker:visible,encumbered:hasCondition(t,'Encumbered'),checkId:event.id});
   if(m.eligible&&getEffectiveAC(t,a,[...state],geometry.tileMap).circumstanceBonus<2)actionId=NIMBLE;
  }
  if(event.type==='damage.before'&&t.hasShieldBlock&&t.shield&&t.shieldHeld!==false){
   const m=matchReactionTrigger('shield-block',event,t.id,{targetId:t.id,damageFromAttack:true,shieldRaised:hasCondition(t,'Shield Raised'),shieldUsable:!isShieldBroken(t.shield),shieldId:t.id+':shield',damageId:event.id,damageComponents:event.data.packets});
   if(m.eligible)actionId=BLOCK;
  }
  return actionId?[{id:JSON.stringify([event.id,t.id,actionId]),eventId:event.id,reactorId:t.id,actionId}]:[];
 };
 const mutate=(state:Readonly<Combatant[]>,change:StateChange):Combatant[]=>{
  if(change.type!=='strike.shield-block')return applyStrikeChange(state,change);
  const t=state.find(c=>c.id===change.entityId);
  if(!t?.shield||!canOfferReaction(t)||t.shieldHeld===false||!hasCondition(t,'Shield Raised')||isShieldBroken(t.shield))throw Error('Shield Block unavailable');
  const hp=Number(change.data.hp);
  if(!Number.isSafeInteger(hp)||hp<0||hp>t.shield.currentHp)throw Error('Invalid shield damage');
  return state.map(c=>c.id===t.id?{...c,reactionAvailable:false,shield:{...t.shield!,currentHp:hp}}:c);
 };
 const driver=createReactionDriver({
  candidates:(state:Combatant[],_action:unknown,event:RuleEvent)=>candidate(state,event),
  beginReaction:(state:Combatant[],_action:unknown,choice:ReactionChoice,event:RuleEvent)=>{
   if(!candidate(state,event).some(c=>c.id===choice.id))throw Error('Defensive reaction no longer eligible');
   const t=state.find(c=>c.id===choice.reactorId)!;
   if(choice.actionId===NIMBLE)return {status:'finished' as const,changes:[{id:choice.id,type:'strike.reaction',entityId:t.id,source:strikeSource,data:{nimbleDodge:true}}]};
   const packets=event.data.packets as unknown as DamagePacket[];
   if(packets.length!==1||!['bludgeoning','piercing','slashing'].includes(packets[0].type))throw Error('Complex Shield Block');
   const shield=t.shield!;
   const block=resolveShieldBlock({blockableDamage:packets[0].amount,hardness:shield.hardness,shield:{hp:shield.currentHp,brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)}});
   return {status:'finished' as const,changes:[{id:choice.id,type:'strike.shield-block',entityId:t.id,source:strikeSource,data:{hp:block.shieldHP,prevented:block.prevented,shieldDamage:block.shieldDamage}}]};
  },
  resumeReaction:()=>{throw Error('Nested defensive reaction unsupported');},
  mutate,
 });
 const finish=(state:Readonly<Combatant[]>,invocation:EffectInvocation,random:RandomSource,damage:DeferredStrikeDamage,r:EventResolution):EventResolution=>{
  if(r.status==='pending')return {...r,continuation:wire({kind:'strike-defense-v1',occurrenceId:invocation.occurrenceId,phase:'damage',reaction:r.continuation,damage})};
  const work=applyChanges([...state],r.changes,mutate,new Set<string>());
  const block=r.changes.find(c=>c.type==='strike.shield-block');
  const packets=block?reduceDamagePackets(damage.packets,Number(block.data.prevented),true):damage.packets;
  const result=finishStrikeDamage(work,invocation.action.context.instance!,{...damage,packets},geometry,random);
  return {status:'continue',changes:[...r.changes,...result.changes],events:[...r.events,...result.events],trace:[...r.trace,...result.trace]};
 };
 const attack=(state:Readonly<Combatant[]>,invocation:EffectInvocation,random:RandomSource,r:EventResolution,targeted?:RuleEvent):EventResolution=>{
  if(r.status==='pending')return {...r,events:[...(targeted?[targeted]:[]),...r.events??[]],continuation:wire({kind:'strike-defense-v1',occurrenceId:invocation.occurrenceId,phase:'targeting',reaction:r.continuation})};
  const {context}=invocation.action,instance=context.instance!;
  const work=applyChanges([...state],r.changes,mutate,new Set<string>());
  const dodge=r.changes.some(c=>c.type==='strike.reaction'&&c.data.nimbleDodge===true);
  const result=resolvePilotStrike(work,instance,context.targetIds[0],String(context.facts['strike.weaponId']),geometry,random,{extraCircumstanceAC:dodge?2:0,deferDamage:true});
  // The targeting event has already opened the before-check window. Keep the
  // actual numerical check facts in check.after rather than duplicating it.
  const events=[...(targeted?[targeted]:[]),...r.events,...result.events.filter(e=>e.type!=='check.before')];
  const changes=[...r.changes,...result.changes],trace=[...r.trace,...result.trace];
  if(!result.deferred)return {status:'continue',changes,events,trace};
  const trigger=result.events.find(e=>e.type==='damage.before')!;
  const window=driver.open(result.state,invocation.action,trigger,random).resolution as EventResolution;
  const final=finish(result.state,invocation,random,result.deferred,window);
  return {...final,changes:[...changes,...final.changes??[]],events:[...events,...final.events??[]],trace:[...trace,...final.trace??[]]};
 };
 return {type:'strike.resolve',
  validate(state,invocation){
   const a=invocation.action.context,w=a.facts['strike.weaponId'];
   const issues=typeof w!=='string'||a.targetIds.length!==1?['Missing weapon or target']:strikePilotIssues(state,a.actorId,a.targetIds[0],w,geometry,'ordinary',1);
   return issues.map(message=>({code:'unsupported-strike',ruleId:STRIKE,message,source:strikeSource}));
  },
  begin(state,invocation,random){
   const a=invocation.action.context,instance=a.instance!;
   const targeted=strikeEvent(instance,'check.before',a.targetIds[0],{kind:'attack',weaponId:a.facts['strike.weaponId']});
   return attack(state,invocation,random,driver.open([...state],invocation.action,targeted,random).resolution as EventResolution,targeted);
  },
  resume(state,invocation,continuation,decision:ReactionDecision,random){
   const saved=continuation as unknown as Saved;
   if(saved?.kind!=='strike-defense-v1'||saved.occurrenceId!==invocation.occurrenceId)throw Error('Invalid Strike continuation');
   const result=driver.resume([...state],invocation.action,saved.reaction,decision,random).resolution as EventResolution;
   if(saved.phase==='targeting')return attack(state,invocation,random,result);
   if(saved.phase==='damage'&&saved.damage)return finish(state,invocation,random,saved.damage,result);
   throw Error('Invalid Strike phase');
  },
 };
}
