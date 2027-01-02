import type {AttributeKey,Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {dieRollerFromRandom} from '../resolution/checks';
import {groupDamage} from '../../damagePackets';
import {planStrikeDamage} from './strikeDamage';
import {planCriticalSpecialization} from './criticalSpecialization';
import {criticalAxeOptions,planCriticalFollowup,settleCriticalFollowup,type CriticalSpecializationChoice} from './criticalSpecializationFollowups';
import {openActionDecision,resolveActionDecision} from '../core/actionDecision';
import {finishStrikeDamage,type PendingStrikeDamage} from './strikeDamageCompletion';
import {strikeDamageSource} from './strikeDamageSource';
import {heldTrainedMeleeWeapon,weaponWithAttribute} from './weaponStrikeProgram';
import {strikeSource,type StrikeGeometry} from './atomicStrike';

const type='primitive.native-weapon-strike-damage';
const exact=(v:unknown,k:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid weapon damage evidence');return v;};
export interface NativeWeaponStrikeDamageReview {readonly ordinaryWeaponStrikeDamage:true}
type Eligible=(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource)=>boolean;
function input(d:unknown){
 const axe=isRecord(d)&&Object.hasOwn(d,'axe');
 if(!exact(d,['recipient','weaponId','critical',...(axe?['axe']:[])])||d.recipient!=='recipient'||!isNonemptyString(d.weaponId)||typeof d.critical!=='boolean'||axe&&(d.axe!==true||d.critical!==true))return;
 return {weaponId:d.weaponId,critical:d.critical,axe};
}
/** "Deal the weapon's damage as if you had hit with a melee Strike", using the
 * shared Strike damage planner and settlement: runes, deadly/fatal, property
 * packets, persistent riders and the weapon group's critical specialization
 * (granted by the source). It is not a Strike, so Strike-only precision such
 * as sneak attack is left out. Forced movement specializations stay separate
 * leaves in the program. Axe secondary-target selection uses the shared
 * critical specialization options and root decision window. */
export function nativePrimitiveWeaponStrikeDamage(lookup:(id:string)=>ActionDefinition|undefined,eligible:Eligible,g:StrikeGeometry,attribute:(caster:Combatant)=>AttributeKey|undefined):PrimitiveNativeContract<Combatant[],NativeWeaponStrikeDamageReview>{
 function scope(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,context=v.action.context,instance=context.instance,registered=lookup(action.id),i=input(v.effect.data);
  if(!i||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))throw Error('Unbound weapon damage invocation');
  const origin=state.find(a=>a.id===context.actorId),target=state.find(a=>a.id===v.targetId);
  const held=origin&&heldTrainedMeleeWeapon(origin,i.weaponId),attr=origin&&attribute(origin);
  const weapon:WeaponAttack|undefined=held&&attr?weaponWithAttribute(origin!,held,attr):undefined;
  if(!origin||!target||!weapon||origin.defeated||!eligible(state,origin.id,target.id,action.source))throw Error('Invalid weapon damage recipient');
  return {i,origin,target,weapon,instance};
 }
 function axeDecision(state:readonly Combatant[],v:EffectInvocation){
  const {i,origin,target,weapon,instance}=scope(state,v);
  if(!i.axe||target.defeated)return;
  if(typeof v.inputValue!=='number')throw Error('Missing attack total for axe critical specialization');
  const options=criticalAxeOptions(state,origin,target,weapon,v.inputValue,g);
  if(!options.length)return;
  const event:RuleEvent={id:v.occurrenceId+':secondary-choice',type:'action.choice',transactionId:instance.rootId,actorId:origin.id,actionId:instance.actionId,targetIds:[target.id],instance,data:{effectId:v.effect.id}};
  return {event,actorId:origin.id,purpose:'choice:critical-specialization',options};
 }
 function settle(state:readonly Combatant[],v:EffectInvocation,random:RandomSource,choice?:CriticalSpecializationChoice){
   const {i,origin,target,weapon,instance}=scope(state,v);
   // An earlier leaf of the same transaction may already have defeated the target.
   if(target.defeated)return {status:'continue' as const,changes:[],events:[],trace:[]};
   const roll=dieRollerFromRandom(random);
   const damage=planStrikeDamage(origin,target,weapon,state,g.round,i.critical,false,false,undefined,roll);
   if(damage.modifierIssues?.length||damage.supportConditionsToApply.length)throw Error('Weapon damage needs unsupported Strike context');
   const spec=i.critical?planCriticalSpecialization(origin,target,weapon,roll,false,true,g.tileMap):undefined;
   const primary=Math.max(1,damage.baseDmg-damage.precisionDmg+damage.runeBonus+(spec?.extraDamage??0));
   const packets=groupDamage([{amount:primary,type:weapon.damageType},...damage.extraPackets]);
   const plan:PendingStrikeDamage={targetId:target.id,damageType:weapon.damageType,packets,persistent:[...damage.persistentOnHit,...(spec?.persistent??[])],critical:i.critical,attackerId:origin.id,turnOwnerId:g.turnOwnerId,
    damageSource:strikeDamageSource(origin,weapon,{targetId:target.id,requireCompleteContext:true})};
   const finished=finishStrikeDamage(state,{...instance,id:v.occurrenceId},plan,random,g.regeneration,g);
   const changes:StateChange[]=[...finished.changes],events:RuleEvent[]=[...finished.events];
   if(spec?.save)events.push({id:v.occurrenceId+':crit-spec:save',type:'check.after',transactionId:instance.rootId,actorId:target.id,actionId:'critical-specialization',instance,targetIds:[origin.id],data:{kind:'save',saveType:spec.save.type,natural:spec.save.natural,total:spec.save.total,dc:spec.save.dc,degree:spec.save.degree}});
   let settled=finished.state;
   // Axe: the leaf reads the final attack total and settles the adjacent creature's damage.
   if(i.axe&&choice){
    if(typeof v.inputValue!=='number')throw Error('Missing attack total for axe critical specialization');
    const live=settled.find(c=>c.id===origin.id),primary=settled.find(c=>c.id===target.id);
    const follow=live&&primary?planCriticalFollowup(settled,live,{...primary,defeated:false},weapon,v.inputValue,damage.diceRolled,choice,g):undefined;
    if(follow?.axe){const r=settleCriticalFollowup(settled,{...instance,id:v.occurrenceId},target.id,follow,g,random,v.action.definition.source);changes.push(...r.changes);events.push(...r.events);settled=r.state;}
   }
   const after=settled.find(c=>c.id===target.id);
   if(after&&!after.defeated)for(const [n,condition] of (spec?.conditions??[]).entries()){
    changes.push({id:v.occurrenceId+':crit-spec:condition:'+n,type:'strike.condition',entityId:target.id,source:strikeSource,data:{condition:json(condition)}});
    events.push({id:v.occurrenceId+':crit-spec:condition:'+n,type:'condition.apply',transactionId:instance.rootId,actorId:origin.id,actionId:'critical-specialization',instance,targetIds:[target.id],data:{condition:condition.name}});
   }
   return {status:'continue' as const,changes,events,trace:[]};
 }
 return {maxPlanOccurrences:1,handler:{type,targetScoped:true,numericInput:true,
  validate(state,v){try{scope(state,v);return [];}catch(e){return [{code:'primitive-weapon-damage-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const decision=axeDecision(state,v);
   return decision?{...openActionDecision(decision),events:[decision.event]}:settle(state,v,random);
  },resume(state,v,continuation,response,random){
   const decision=axeDecision(state,v);
   if(!decision)throw Error('Secondary target decision no longer available');
   return settle(state,v,random,resolveActionDecision(decision,continuation,response));
  }
 },bind(op,_review,authority){
  const d=op.data;
  if(isRecord(d)&&Object.hasOwn(d,'valueBinding')){
   const {valueBinding,valueOutput,producerId,...rest}=d;
   if(valueBinding!=='prior-attack-total'||valueOutput!=='attack-total'||!isNonemptyString(producerId))return {ok:false,reason:'Invalid attack total binding'};
   const data={...rest,axe:true};
   return authority?.ordinaryWeaponStrikeDamage&&op.scope==='target'&&input(data)?{ok:true,data}:{ok:false,reason:'Weapon damage requires a held weapon choice'};
  }
  return authority?.ordinaryWeaponStrikeDamage&&op.scope==='target'&&input(d)?{ok:true,data:d}:{ok:false,reason:'Weapon damage requires a held weapon choice'};
 }};
}
