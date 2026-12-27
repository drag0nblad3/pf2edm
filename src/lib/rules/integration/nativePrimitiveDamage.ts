import {traitDamageSource} from '../imports/monsterDamageDefenses';
import {dealtDamageThisTurn} from '../combat/dealtDamage';
import {shatterMirrors} from './vesselDefenses';
import type {AutomaticShieldGeometry} from './automaticShieldBlock';
import type {ContainmentGeometry} from './internalContainment';
import {grantDamageHealingMark,type DamageHealingMarkReview} from './damageTriggeredHealing';
import {oathOfTheSlayerSpellDamage} from '../combat/championOaths';
import {avoidsSaveDamage} from '../resolution/damage';
import {withPrimitiveDeathResponse} from './primitiveDeathResponse';
import type {DeathPlacementGeometry} from './ownedDeathReaction';
import {sereneSpellDamageFormula,sereneSharedSpellDamage} from './sereneMutagenRules';
import {independentConstructDamageRecipient} from './constructCompanion';
import type {Combatant,DegreeOfSuccess,PersistentDamageComponent,ConditionName} from '../../../types/pf2e';
import type {ActionDefinition,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {effectOccurrenceKey,type EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {applyTargetScopedDamageModifiers} from './combatConditionModifiers';
import {burnItSpellBonus,addSpellStatusDamage,scaleSpellDamagePackets,scaleBasicPackets,canReceiveVitalDamage,ofKind} from '../../spellEffects';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {scaleDamageRoll} from '../resolution/damage';
import {SHARED_AMOUNTS} from './nativePrimitiveSharedRoll';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {ordinarySpellMaterial} from './primitiveSpellProfile';
import {actionEffectTargeting,explicitEffectTraitImmunities} from './creatureImmunity';

const type='primitive.native-damage',PHASE='primitive-damage-v1';
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const damageTypes=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid damage evidence');return v;};
// The existing reviewed additive grammar rejects silent dice clamping.
const literal=isReviewedAmountFormula;
export interface NativeDamageReview {
 /** Independently reviewed immediate damage; grouped packets and persistent
  * riders settle atomically. Cross-recipient shared rolls remain separate. */
 readonly ordinaryDamage:true;
 readonly rollPolicy:'individual';
 readonly magical:boolean;
 readonly allocatedDamage?:true;
 readonly sharedDamage?:true;
 readonly environmentalDamage?:true;
}
export interface NativeDamageAuthority {
 readonly saveType?:import('../../../types/pf2e').SaveKey;
 /** Native action provider has checked targeting, immunity, all before-damage
  * reaction windows, shared pools and event observers. */
 readonly ordinarySettlementAuthorized:true;
 /** Independently reviewed hit-branch grant supplied by the spell owner. */
 readonly damageHealingMark?:DamageHealingMarkReview;
 readonly turnOwnerId:string;
 readonly nowSeconds?:number;
 /** The spell fills an area. */
 readonly area?:boolean;
 /** Source-bound independent weak/elite adjustment, once per recipient roll. */
 readonly templateDamageAdjustment?:number;
 /** `type` is the caster's choice when one roll deals several types. */
 readonly spellDamageBonus?:{amount:number;rank:number;type?:string};
 /** Original cast statistic captured by the authoritative spell owner. */
 readonly persistentSource?:import('../effects/counteract').CounteractTarget;
 /** A paid, already-rolled simultaneous area action finishes even if its origin is defeated by its own effect. */
 readonly finishSharedArea?:true;
 /** Explicitly reviewed independent construct/owner vitality settlement. */
 readonly independentConstructLinks?:true;
 /** The origin's own choice of damage type (Variable Core). */
 readonly damageType?:string;
 readonly allocatedCount?:number;
 readonly formulaOverride?:{from:string;to:string};
 /** Exact source formula of the shared roll, before damage-only modifiers. */
 readonly sharedFormula?:readonly string[];
 /** The action owner offers before-damage reaction windows (Magic Shield, Lifelink, Phase Familiar...). */
 readonly responseWindows?:boolean;
 /** Exact single-target hit program admitted by the native spell owner. */
 readonly automaticShieldAttack?:AutomaticShieldGeometry;
 /** Encounter regeneration grants; spell damage deactivates and blocks death like any other damage. */
 readonly regeneration?:import('./combatDamage').RegenerationDamageAuthority;
}
type Authorize=(state:readonly Combatant[],origin:Combatant,recipient:Combatant,source:RuleSource)=>NativeDamageAuthority|undefined;
type AuthorizeEnvironment=(state:readonly Combatant[],originId:string,recipient:Combatant,source:RuleSource)=>NativeDamageAuthority|undefined;
const validPacket=(v:unknown):v is {formula:string;type:string}=>exact(v,['formula','type'])&&literal(v.formula)&&damageTypes.includes(String(v.type));
const recipientKinds=['holy','unholy','plant','wood','undead','living'];
type ImmediatePacket={formula:string;type:string;recipientTrait?:string};
const validImmediate=(v:unknown):v is ImmediatePacket=>validPacket(v)||exact(v,['formula','type','recipientTrait'])&&literal(v.formula)&&damageTypes.includes(String(v.type))&&recipientKinds.includes(String(v.recipientTrait));
/** Several types and a bonus that none of them has been chosen for. */
const unplacedBonus=(packets:readonly {type:string}[],bonus:NativeDamageAuthority['spellDamageBonus'])=>new Set(packets.map(p=>p.type)).size>1&&(bonus?.amount??0)>0&&!packets.some(p=>p.type===bonus!.type);
function activePackets(packets:readonly ImmediatePacket[],recipient:Combatant){
 if(packets.some(p=>p.recipientTrait!==undefined)&&(!Array.isArray(recipient.traits)||!recipient.traits.every(t=>typeof t==='string')))throw Error('Missing authoritative recipient traits for conditional damage');
 return packets.filter(p=>ofKind(recipient,p.recipientTrait));
}
// Bleed exists only as persistent damage, never as an immediate packet.
const persistentTypes=[...damageTypes,'bleed'];
const persistentPacket=(v:unknown):v is {formula:string;type:string}=>exact(v,['formula','type'])&&literal(v.formula)&&persistentTypes.includes(String(v.type));
const persistentSpeed=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v<0&&v>=-30&&v%5===0;
// A source-reviewed Speed penalty lasts exactly as long as this persistent damage (Acid Grip).
/** "If you already dealt damage to the creature earlier this turn, it also takes": read when the damage lands. */
const earnedPersistent=(v:unknown):v is EarnedPersistent=>exact(v,['formula','type','when'])&&literal(v.formula)&&persistentTypes.includes(String(v.type))&&v.when==='already-dealt-damage';
type EarnedPersistent=PersistentDamageComponent&{when?:'already-dealt-damage'};
const validPersistent=(v:unknown):v is EarnedPersistent=>earnedPersistent(v)||persistentPacket(v)||exact(v,['formula','type','persistentMultiplier'])&&literal(v.formula)&&persistentTypes.includes(String(v.type))&&(v.persistentMultiplier===.5||v.persistentMultiplier===2)||exact(v,['formula','type','speedPenaltyFt'])&&literal(v.formula)&&persistentTypes.includes(String(v.type))&&persistentSpeed(v.speedPenaltyFt);
const conditionLifetime=(v:unknown):v is {effectId:string;name:ConditionName}=>exact(v,['effectId','name'])&&isNonemptyString(v.effectId)&&isNonemptyString(v.name)&&v.name!=='Persistent Damage';
/** Splash of the same hit: added after a critical hit doubles the rest. */
const undoubled=(v:unknown):v is {amount:number;type:string}[]=>Array.isArray(v)&&v.length===1&&exact(v[0],['amount','type'])&&Number.isSafeInteger(v[0].amount)&&Number(v[0].amount)>0&&damageTypes.includes(String(v[0].type));
/** Resistance (or Hardness) to a type that the damage ignores up to a value. */
const bypassed=(v:unknown):v is {type:string;value:number}=>exact(v,['type','value'])&&damageTypes.includes(String(v.type))&&Number.isSafeInteger(v.value)&&Number(v.value)>0;
function groupedPolicy(v:unknown){
 if(!exact(v,['recipient','packets','persistent','multiplier','rounding','magical',...(isRecord(v)&&Object.hasOwn(v,'repeat')?['repeat']:[]),...(isRecord(v)&&Object.hasOwn(v,'lifetime')?['lifetime']:[]),...(isRecord(v)&&Object.hasOwn(v,'materials')?['materials']:[]),...(isRecord(v)&&Object.hasOwn(v,'unscaled')?['unscaled']:[]),...(isRecord(v)&&Object.hasOwn(v,'bypass')?['bypass']:[])])||v.unscaled!==undefined&&!undoubled(v.unscaled)||v.bypass!==undefined&&!bypassed(v.bypass)||v.recipient!=='recipient'||!Array.isArray(v.packets)||(!v.packets.length&&(!Array.isArray(v.persistent)||!v.persistent.length||v.multiplier!==1))||v.packets.length>8||!v.packets.every(validImmediate)||v.packets.some(p=>p.recipientTrait!==undefined)&&(!v.packets.some(validPacket)||v.repeat!==undefined)||!Array.isArray(v.persistent)||v.persistent.length>8||!v.persistent.every(validPersistent)||
  v.materials!==undefined&&(!Array.isArray(v.materials)||v.materials.length!==1||v.materials[0]!=='silver'||v.packets.length!==1||!validPacket(v.packets[0])||v.persistent.length||v.repeat!==undefined)||new Set(v.persistent.map(p=>p.type)).size!==v.persistent.length||v.lifetime!==undefined&&(!conditionLifetime(v.lifetime)||!v.persistent.length||v.repeat!==undefined)||!([.5,1,2] as unknown[]).includes(v.multiplier)||!['whole-roll','per-type'].includes(String(v.rounding))||typeof v.magical!=='boolean'||v.repeat!==undefined&&(v.repeat!=='allocated-units'||v.packets.length!==1||v.multiplier!==1||v.persistent.length))return;
 return {packets:v.packets,persistent:v.persistent,damageType:(v.packets[0]??v.persistent[0]).type,magical:v.magical,degree:null,multiplier:v.multiplier as .5|1|2,rounding:v.rounding as 'whole-roll'|'per-type',allocated:v.repeat==='allocated-units',shared:false,materials:v.materials as readonly string[]|undefined,lifetime:conditionLifetime(v.lifetime)?v.lifetime:undefined,unscaled:undoubled(v.unscaled)?v.unscaled:undefined,bypass:bypassed(v.bypass)?v.bypass:undefined};
}
type SharedPersistentPacket=EarnedPersistent&{recipientAnyTraits?:string[]};
const traitSet=(v:unknown):v is string[]=>Array.isArray(v)&&v.length>=1&&v.length<=8&&v.every(t=>typeof t==='string'&&/^[a-z][a-z0-9-]*$/.test(t))&&new Set(v).size===v.length;
const sharedPersistentPacket=(v:unknown):v is SharedPersistentPacket=>persistentPacket(v)||exact(v,['formula','type','recipientAnyTraits'])&&literal(v.formula)&&persistentTypes.includes(String(v.type))&&traitSet(v.recipientAnyTraits);
const sharedPersistent=(v:unknown):v is SharedPersistentPacket[]=>Array.isArray(v)&&v.length>=1&&v.length<=8&&v.every(sharedPersistentPacket)&&new Set(v.map(p=>p.type)).size===v.length;
/** Match reviewed traits before settlement and strip predicate metadata. */
export function activePersistent(packets:readonly SharedPersistentPacket[],recipient:Combatant,origin?:Combatant):PersistentDamageComponent[]{
 if(packets.some(p=>p.recipientAnyTraits!==undefined)&&(!Array.isArray(recipient.traits)||!recipient.traits.every(t=>typeof t==='string')))throw Error('Missing authoritative recipient traits for persistent damage');
 const traits=new Set((recipient.traits??[]).map(t=>t.toLowerCase()));
 return packets.filter(p=>(!p.recipientAnyTraits||p.recipientAnyTraits.some(t=>traits.has(t)))&&(!p.when||!!origin&&dealtDamageThisTurn(origin,recipient.id))).map(({recipientAnyTraits,when,...packet})=>packet);
}
const sharedTypes=(v:unknown,kinds:unknown):v is string[]=>Array.isArray(v)&&v.length>1&&v.length<=SHARED_AMOUNTS.length&&v.every(t=>damageTypes.includes(String(t)))&&(kinds===undefined||Array.isArray(kinds)&&kinds.length===v.length&&kinds[0]===null&&kinds.every(k=>k===null||recipientKinds.includes(String(k))))&&new Set(v.map((t,i)=>t+':'+((kinds as unknown[]|undefined)?.[i]??''))).size===v.length;
function singlePolicy(v:unknown){
 if(exact(v,['recipient','damageType','magical','multiplier','shared',...(isRecord(v)&&Object.hasOwn(v,'persistent')?['persistent']:[])])&&v.recipient==='recipient'&&v.shared===true&&damageTypes.includes(String(v.damageType))&&typeof v.magical==='boolean'&&[.5,1,2].includes(Number(v.multiplier))&&typeof v.multiplier==='number'&&(v.persistent===undefined||sharedPersistent(v.persistent)))return {packets:[{formula:'0',type:v.damageType as string}],persistent:(v.persistent??[]) as SharedPersistentPacket[],damageType:v.damageType as string,magical:v.magical,degree:null,multiplier:v.multiplier as .5|1|2,rounding:undefined,allocated:false,shared:true,materials:undefined,lifetime:undefined,unscaled:undefined,bypass:undefined};
 if(isRecord(v)&&Object.hasOwn(v,'packets'))return groupedPolicy(v);
 if(!exact(v,['recipient','formula','damageType','magical','degree',...(isRecord(v)&&Object.hasOwn(v,'multiplier')?['multiplier']:[])])||v.recipient!=='recipient'||!literal(v.formula)||
  !damageTypes.includes(String(v.damageType))||typeof v.magical!=='boolean'||
  !(v.degree===null||degrees.includes(v.degree as DegreeOfSuccess))||v.multiplier!==undefined&&(v.multiplier!==2||v.degree!==null))return;
 return {packets:[{formula:v.formula,type:v.damageType as string}],persistent:[],damageType:v.damageType as string,magical:v.magical,degree:v.degree as DegreeOfSuccess|null,multiplier:v.multiplier===2?2 as const:1 as const,rounding:undefined,allocated:false,shared:false,materials:undefined,lifetime:undefined,unscaled:undefined,bypass:undefined};
}
function policy(v:unknown){
 if(!isRecord(v)||v.shared!==true||!Object.hasOwn(v,'damageTypes'))return singlePolicy(v);
 const {damageTypes:types,recipientTraits:kinds,materials,...rest}=v,one=sharedTypes(types,kinds)&&(materials===undefined||equalJson(materials as Json,['silver']))&&!Object.hasOwn(v,'damageType')?singlePolicy({...rest,damageType:types[0]}):undefined;
 // One roll of several types is halved as one number.
 return one&&{...one,packets:(types as string[]).map((type,i):ImmediatePacket=>({formula:'0',type,...((kinds as (string|null)[]|undefined)?.[i]?{recipientTrait:(kinds as string[])[i]}:{})})),rounding:'whole-roll' as const,...(materials?{materials:['silver']}:{})};
}
/** One native damage effect, using the existing roll, IWR, vitality and
 * mitigation settlement. The generic registry expands finite degree inputs
 * into the same outcome gates used by other effects. Independent recipients
 * each settle one packet through the native kernel; shared damage is a
 * separate reviewed batch policy and is not inferred here. */
export function nativePrimitiveDamage(lookup:(actionId:string)=>ActionDefinition|undefined,authorize:Authorize,authorizeEnvironment?:AuthorizeEnvironment,deathGeometry?:DeathPlacementGeometry,containmentGeometry:ContainmentGeometry|undefined=deathGeometry):{contract:PrimitiveNativeContract<Combatant[],NativeDamageReview>;mutate:MutationPort<Combatant[]>}{
 function target(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,shared=false){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  const environmental=source.kind==='hazard';
  if(new Set(state.map(a=>a.id)).size!==state.length||(environmental?!!origin||!authorizeEnvironment:!origin)||!recipient||recipient.defeated)
   throw Error('Unbound or unsupported native damage recipient');
  const a=environmental?authorizeEnvironment!(state,originId,recipient,source):authorize(state,origin!,recipient,source);
  const linked=recipient.masterCombatantId||recipient.companionKind||state.some(x=>x.masterCombatantId===recipientId);
  // Linked creatures take ordinary damage (shared Hit Points apply one effect once); a tucked-away familiar cannot be hit.
  if(linked&&recipient.mergedFamiliar)throw Error('Unbound or unsupported native damage recipient');
  if(!a||a.ordinarySettlementAuthorized!==true||origin?.defeated&&!(shared&&a.finishSharedArea===true)||!state.some(x=>x.id===a.turnOwnerId)||environmental&&(a.spellDamageBonus!==undefined||a.templateDamageAdjustment!==undefined||a.allocatedCount!==undefined||a.formulaOverride!==undefined||a.sharedFormula!==undefined))throw Error('Missing native damage authority');
  return a;
 }
 function repetition(data:NonNullable<ReturnType<typeof policy>>,authority:NativeDamageAuthority){
  if(!data.allocated){if(authority.allocatedCount!==undefined)throw Error('Unexpected allocated damage authority');return 1;}
  const n=authority.allocatedCount;
  if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>100)throw Error('Unbound allocated damage count');
  return n;
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data),context=v.action.context,instance=context.instance,registered=lookup(v.action.definition.id);
  if(!data||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   data.shared!==!!v.effect.read||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))
   throw Error('Invalid native damage invocation');
  const authority=target(state,context.actorId,v.targetId,context.source,data.shared);
  repetition(data,authority);
  const recipient=state.find(a=>a.id===v.targetId)!;
  const packets=activePackets(data.packets,recipient);
  activePersistent(data.persistent,recipient);
  if(unplacedBonus(packets,authority.spellDamageBonus))throw Error('Mixed damage requires a selected status bonus type');
  return {data,recipientId:v.targetId,instance};
 }
 function settle(state:readonly Combatant[],action:ActionDefinition,originId:string,recipientId:string,data:NonNullable<ReturnType<typeof policy>>,roll:DieRoller,applicationId:string,transactionId:string,sharedAmounts?:readonly number[],windows?:ReturnType<typeof createDamageWindows>){
  const authority=target(state,originId,recipientId,action.source,data.shared);
  const traits=[...(action.traits.action??[]),...(action.traits.spell??[]),...(action.traits.effect??[])].map(t=>t.id);
  const recipient=state.find(a=>a.id===recipientId)!,area=authority.area===true||action.target.kind==='area';
  if(authority.damageType!==undefined&&!damageTypes.includes(authority.damageType))throw Error('Invalid chosen damage type');
  const chosen=<P extends {type:string}>(p:P):P=>authority.damageType?{...p,type:authority.damageType}:p;
  const everySelected=activePackets(data.packets,recipient).map(chosen),selectedPersistent=activePersistent(data.persistent,recipient,state.find(a=>a.id===originId));
  // Beside damage of another type, void and vitality leave a creature they cannot harm alone.
  const harms=(type:string)=>type!=='vitality'&&type!=='void'||canReceiveVitalDamage(type,recipient),spares=(type:string)=>!harms(type)&&everySelected.some(p=>harms(p.type));
  const selected=everySelected.filter(p=>!spares(p.type));
  const dealtTypes=[...new Set(selected.map(p=>p.type))];
  if([...selected,...selectedPersistent].some(p=>p.type==='vitality')&&!canReceiveVitalDamage('vitality',recipient))throw Error('Native vitality damage requires an undead or void-healing recipient');
  if([...selected,...selectedPersistent].some(p=>p.type==='void')&&!canReceiveVitalDamage('void',recipient))throw Error('Native void damage requires a living recipient');
  const dice:{sides:number;value:number}[]=[];
  const recorded:DieRoller=sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;};
  if(data.degree==='criticalSuccess'||(data.degree!==null&&avoidsSaveDamage(recipient,authority.saveType,data.degree))||explicitEffectTraitImmunities(recipient,traits,actionEffectTargeting(action),state.find(a=>a.id===originId)).length)return {state:area?shatterMirrors([...state],recipientId):[...state],raw:0,scaled:0,damage:0,hpDamage:0,hpLost:0,cappedDamage:0,byType:{} as Record<string,number>,dice,damageTypes:dealtTypes};
  const count=repetition(data,authority);
  if(data.shared&&(sharedAmounts===undefined||sharedAmounts.length!==data.packets.length||!sharedAmounts.every(n=>Number.isSafeInteger(n)&&n>=0)))throw Error('Missing shared damage roll');
  const origin=state.find(a=>a.id===originId)!;
  const spellConditions=action.source.kind==='spell'?origin.conditions:[];
  const formula=(f:string)=>sereneSpellDamageFormula(spellConditions,authority.formulaOverride?.from===f?authority.formulaOverride.to:f);
  const rolled:{type:string;amount:number;tags?:readonly string[]}[]=data.shared?(data.packets as readonly ImmediatePacket[]).map(chosen).flatMap((p,i)=>ofKind(recipient,p.recipientTrait)&&!spares(p.type)?[{type:p.type,amount:sereneSharedSpellDamage(spellConditions,sharedAmounts![i],authority.sharedFormula?.[i]),
    // Of a shared roll of several types, the first is the one of that material.
    ...(!i&&data.materials?{tags:data.materials.map(m=>'material:'+m)}:{})}]:[]):selected.map(p=>({type:p.type,amount:Array.from({length:count},()=>rollReviewedFormula(formula(p.formula),recorded)).reduce((sum,n)=>sum+n,0)}));
  if(authority.templateDamageAdjustment!==undefined){
   const delta=authority.templateDamageAdjustment;
   if(![-4,-2,0,2,4].includes(delta)||origin.side!=='enemy'||action.source.kind!=='spell')throw Error('Invalid creature spell template adjustment');
   if(rolled.length&&delta)rolled[0].amount=Math.max(1,rolled[0].amount+delta);
  }
  const raw=rolled.reduce((sum,p)=>sum+p.amount,0);
  if(!Number.isSafeInteger(raw)||rolled.some(p=>!Number.isSafeInteger(p.amount)||p.amount<0))throw Error('Invalid rolled damage');
  const bonus=authority.spellDamageBonus;
  if(unplacedBonus(rolled,bonus))throw Error('Mixed damage requires a selected status bonus type');
  const previous=bonus?addSpellStatusDamage(rolled,bonus.amount,origin,bonus.rank,bonus.type):rolled;
  const includedStatus=bonus?Math.max(bonus.amount,burnItSpellBonus(origin,bonus.rank,rolled)):0;
  const oath=action.source.kind==='spell'&&rolled.length?oathOfTheSlayerSpellDamage(origin,recipient,action.source.id):0;
  const base=[...(action.source.kind==='hazard'?previous:applyTargetScopedDamageModifiers(previous,origin,recipientId,includedStatus)),...(oath?[{type:'spirit',amount:oath}]:[])];
  const packets=data.rounding?scaleDamageRoll(base.map((p,i)=>({...p,source:String(i)})),data.multiplier,data.rounding).components.map(({type,amount,tags})=>({type,amount,...(tags?.length?{tags}:{})})).filter(p=>p.amount>0):data.degree===null?scaleSpellDamagePackets(base,data.multiplier):scaleBasicPackets(base,data.degree);
  for(const extra of data.unscaled??[]){const same=packets.find(p=>p.type===extra.type&&!p.tags?.length);if(same)same.amount+=extra.amount;else packets.push({...extra});}
  const scaled=packets.reduce((sum,p)=>sum+p.amount,0);
  const lifetime=data.lifetime;
  const parentId=lifetime?JSON.stringify([transactionId,lifetime.effectId,recipientId]):undefined;
  const persistentBase=lifetime?recipient.conditions.some(c=>c.name===lifetime.name&&c.sourceId===originId&&c.applicationId===parentId)?selectedPersistent.map(p=>({...p,expiresWithCondition:{name:lifetime.name,sourceId:originId,applicationId:parentId!}})):[]:selectedPersistent;
  const persistent=persistentBase.map(p=>({...p,formula:formula(p.formula),...(p.type==='bleed'&&authority.persistentSource?{counteractTarget:structuredClone(authority.persistentSource)}:{})}));
  const result=settleSaveOutcome(state,{packets,conditions:[],persistent},{
   originId,originKind:action.source.kind==='hazard'?'environment':'actor',applicationId,sharedPoolEffect:JSON.stringify((JSON.parse(applicationId) as unknown[]).filter((_part,i)=>i===0||i===1||i===3)),targetId:recipientId,area,dealsDamage:true,turnOwnerId:authority.turnOwnerId,nowSeconds:authority.nowSeconds,auraTileMap:deathGeometry?.tileMap,containmentGeometry,...(data.degree===null&&!data.shared&&traits.includes('attack')&&action.source.kind==='spell'?{automaticShieldAttack:authority.automaticShieldAttack}:{}),fallbackDamageType:data.damageType,
   ...(authority.regeneration?{regeneration:authority.regeneration}:{}),
   ...(windows?{protectDamage:(s:readonly Combatant[],p:import('../../../types/pf2e').DamagePacket[],d:DieRoller,mitigated?:number,lethality?:import('../effects/survivalReaction').Lethality,spells?:import('./reactionSpells').ReactionSpellOffer)=>windows.protect(s,recipientId,data.magical,p,action.source.name,d,mitigated,lethality,spells&&{...spells,...(action.source.kind==='spell'?{spell:true}:{}),ground:{...spells.ground,...(deathGeometry?{grid:deathGeometry.encounter}:{})}})}:{}),
   criticalDamage:data.degree==='criticalFailure'||data.multiplier===2,nonlethal:traits.includes('nonlethal'),magical:data.magical,spell:action.source.kind==='spell',...(action.source.kind==='spell'?{spellSourceId:action.source.id}:{}),
   damageSource:{magical:data.magical,ghostTouch:false,...traitDamageSource(traits),...(data.materials?data.shared?{}:{materials:data.materials,explicitMaterialDamage:true as const}:action.source.kind==='spell'&&ordinarySpellMaterial(action.source.id)?{materials:[]}:{}),...(data.bypass?{resistanceBypass:data.bypass}:{})}},recorded);
  const after=result.state.find(a=>a.id===recipientId);
  if(!after)throw Error('Missing native damage recipient after settlement');
  const hpLost=Math.max(0,recipient.currentHp-after.currentHp);
  const cappedDamage=Math.min(result.damage,recipient.currentHp);
  // What each type of a mixed hit came to once resistances and the like were applied.
  const byType:Record<string,number>={};
  if(new Set(data.packets.map(p=>p.type)).size>1)for(const p of result.mitigation?.mitigatedPackets??[])byType[p.type]=Math.min(result.damage,(byType[p.type]??0)+p.amount);
  const marked=authority.damageHealingMark?grantDamageHealingMark(result.state,originId,recipientId,authority.damageHealingMark,authority.turnOwnerId):result.state;
  return {...result,state:marked,raw,scaled,hpLost,cappedDamage,byType,dice,damageTypes:dealtTypes,...(sharedAmounts&&sharedAmounts.length>1?{amounts:[...sharedAmounts]}:{})};
 }
 function run(state:readonly Combatant[],v:EffectInvocation,random:RandomSource,decisions?:readonly DamageDecision[]):{status:'continue';trace:[];events:RuleEvent[];changes:StateChange[]}{
    const {data,recipientId,instance}=invoke(state,v);
    const windows=decisions?createDamageWindows({id:instance.rootId,actorId:v.action.context.actorId,actionId:instance.actionId,targetIds:[recipientId]},decisions,0,undefined,v.occurrenceId):undefined;
    const r=settle(state,v.action.definition,v.action.context.actorId,recipientId,data,dieRollerFromRandom(random),v.occurrenceId,instance.rootId,data.shared?data.packets.map((_,i)=>v.inputValues![SHARED_AMOUNTS[i]]):undefined,windows);
    windows?.finish();
    const id=v.occurrenceId+':damage';
    const reactionEvents:RuleEvent[]=[];
    if('boneArmor' in r&&r.boneArmor)for(const hit of r.boneArmor.hits){
     const reaction=(type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:id+':bone-armor:'+type+':'+hit.targetId,type,transactionId:instance.rootId,actorId:r.boneArmor!.actorId,actionId:'creature:bone-armor',instance,targetIds:[hit.targetId],data});
     reactionEvents.push(reaction('check.degree',{degree:hit.degree,saveType:'reflex'}),reaction('damage.after',{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'}));
    }
    return {status:'continue',trace:[],events:[...(r.scaled?[{id:id+':event',type:'damage.after' as const,transactionId:instance.rootId,actorId:v.action.context.actorId,actionId:instance.actionId,instance,targetIds:[recipientId],data:{amount:r.damage,hpLost:r.hpLost,damageType:data.damageType,...(activePackets(data.packets,state.find(a=>a.id===recipientId)!).length>1?{damageTypes:r.damageTypes}:{})}}]:[]),...reactionEvents],
     changes:[{id,type,entityId:recipientId,source:v.action.definition.source,data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,...(v.targetOccurrence===undefined?{}:{targetOccurrence:v.targetOccurrence}),originId:v.action.context.actorId,raw:r.raw,scaled:r.scaled,damage:r.damage,hpDamage:r.hpDamage,hpLost:r.hpLost,cappedDamage:r.cappedDamage,...(Object.keys(r.byType).length?{byType:r.byType}:{}),...('amounts' in r&&r.amounts?{amounts:r.amounts}:{}),dice:json(r.dice),...(decisions?{decisions:json(decisions)}:{})}}]};
 }
 const binding:{contract:PrimitiveNativeContract<Combatant[],NativeDamageReview>;mutate:MutationPort<Combatant[]>}={contract:{
  maxPlanOccurrences:1,fanout:'independent',lifetimeInput:{producerType:'condition.apply'},degreeInput:{producerType:'check.save',outcomes:degrees},
  handler:{type,targetScoped:true,repeatedTargetScoped:true,numericInput:true,
   numericOutputs:['damage','hp-lost','capped-damage',...damageTypes.map(t=>'damage-'+t)],
   readNumericOutputs(v,changes){
    const matches=changes.filter(c=>c.id===v.occurrenceId+':damage'&&c.type===type&&c.entityId===v.targetId&&c.source.id===v.action.definition.source.id);
    const d=matches[0]?.data;
    if(matches.length!==1||!d||d.effectId!==v.effect.id||typeof d.damage!=='number'||typeof d.hpLost!=='number'||typeof d.cappedDamage!=='number')throw Error('Missing exact native damage settlement');
    const each=isRecord(d.byType)?d.byType:{},damage=d.damage,only=isRecord(d.byType)?undefined:policy(v.effect.data)?.damageType;
    return {damage,'hp-lost':d.hpLost,'capped-damage':d.cappedDamage,...Object.fromEntries(damageTypes.map(t=>['damage-'+t,t===only?damage:Number(each[t]??0)]))};
   },
   validate(state,v){try{const {data}=invoke(state,v);if(v.targetOccurrence!==undefined&&(data.shared||data.lifetime||data.persistent.length||data.allocated))throw Error('Repeated recipient requires ordinary immediate damage');return [];}catch(e){return [{code:'primitive-damage-preflight',ruleId:v.effect.id,message:String(e)}];}},
   begin(state,v,random){
    const {data,recipientId,instance}=invoke(state,v);
    const authority=target(state,v.action.context.actorId,recipientId,v.action.definition.source,data.shared);
    if(authority.responseWindows===true)return damagePhase(PHASE,random,(rng,decisions)=>run(state,v,rng,decisions),[],[],false);
    return run(state,v,random);
   },
   resume(state,v,value,decision,random){
    const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
    if(saved?.kind!==PHASE||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions))throw Error('Invalid damage response continuation');
    return damagePhase(PHASE,random,(rng,decisions)=>run(state,v,rng,decisions),saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}],false);
   }},
  bind(op,review,authority,prior,lifetimeProducer){
   const d=op.data;
   if(!authority||authority.ordinaryDamage!==true||authority.rollPolicy!=='individual'||typeof authority.magical!=='boolean'||
    (review.action.target.min!==1||review.action.target.max!==1)&&review.targetFanout!=='independent'||op.scope!=='target'||d.recipient!=='recipient')return {ok:false,reason:'Only independently reviewed individual ordinary damage packets supported'};
   if(review.action.source.kind==='hazard'&&(!authorizeEnvironment||authority.environmentalDamage!==true||Object.hasOwn(d,'repeat')||Object.hasOwn(d,'lifetimeBinding')||Array.isArray(d.persistent)&&d.persistent.length))return {ok:false,reason:'Reviewed immediate environmental damage authority required'};
   if(Object.hasOwn(d,'valueOutput')){
    if(prior||authority.sharedDamage!==true||!exact(d,['recipient',Object.hasOwn(d,'types')?'types':'type','multiplier','valueOutput','producerId',...['persistent','recipientTraits','materials'].filter(k=>Object.hasOwn(d,k))])||d.valueOutput!=='rolled-amount'||!isNonemptyString(d.producerId))return {ok:false,reason:'Shared damage requires exact native roll authority'};
    const data={recipient:'recipient',...(Object.hasOwn(d,'types')?{damageTypes:d.types,...(d.recipientTraits?{recipientTraits:d.recipientTraits}:{}),...(d.materials?{materials:d.materials}:{})}:{damageType:d.type}),magical:authority.magical,multiplier:d.multiplier,shared:true,...(Object.hasOwn(d,'persistent')?{persistent:d.persistent}:{})};
    return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid shared damage policy'};
   }
   if(Object.hasOwn(d,'packets')){
    if(prior||!exact(d,['recipient','packets','persistent','multiplier','rounding',...(Object.hasOwn(d,'repeat')?['repeat']:[]),...(Object.hasOwn(d,'materials')?['materials']:[]),...(Object.hasOwn(d,'unscaled')?['unscaled']:[]),...(Object.hasOwn(d,'bypass')?['bypass']:[]),...(Object.hasOwn(d,'lifetimeBinding')?['lifetimeBinding','producerId']:[])])||Object.hasOwn(d,'repeat')&&authority.allocatedDamage!==true)return {ok:false,reason:'Grouped damage requires explicit scaling'};
    const {lifetimeBinding:link,producerId,...packets}=d;
    let lifetime:{effectId:string;name:Json}|undefined;
    if(link!==undefined){
     if(!exact(link,['kind','conditionId','name'])||link.kind!=='prior-condition'||!lifetimeProducer||lifetimeProducer.id!==producerId||lifetimeProducer.type!=='condition.apply'||lifetimeProducer.scope!=='target'||lifetimeProducer.data.conditionId!==link.conditionId||lifetimeProducer.data.name!==link.name||!isNonemptyString(link.name))return {ok:false,reason:'Missing exact prior condition grant'};
     lifetime={effectId:lifetimeProducer.id,name:link.name};
    }else if(lifetimeProducer)return {ok:false,reason:'Unexpected damage lifetime dependency'};
    const data={...packets,magical:authority.magical,...(lifetime?{lifetime}:{})};
    return groupedPolicy(data)?{ok:true,data}:{ok:false,reason:'Invalid grouped damage policy'};
   }
   if(!literal(d.formula)||!damageTypes.includes(String(d.type)))return {ok:false,reason:'Invalid ordinary damage packet'};
   if(prior?(!exact(d,['recipient','formula','type','scale','producerId'])||d.scale!=='basic-save-degree'||d.producerId!==prior.producer.id||prior.producer.data.basic!==true||!degrees.includes(prior.outcome as DegreeOfSuccess)):
    !exact(d,['recipient','formula','type',...(Object.hasOwn(d,'multiplier')?['multiplier']:[])])||d.multiplier!==undefined&&d.multiplier!==2)return {ok:false,reason:'Unsupported damage scale or packet binding'};
   const data={recipient:'recipient',formula:d.formula,damageType:d.type,magical:authority.magical,degree:prior?prior.outcome:null,...(d.multiplier===2?{multiplier:2}:{})};
   if(!policy(data))return {ok:false,reason:'Invalid native damage policy'};
   return {ok:true,data};
  }
 },mutate(state,change:StateChange){
  const d=change.data;
  const replayed=isRecord(d)&&Object.hasOwn(d,'decisions');
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','raw','scaled','damage','hpDamage','hpLost','cappedDamage',...(Object.hasOwn(d,'byType')?['byType']:[]),...(Object.hasOwn(d,'amounts')?['amounts']:[]),'dice',...(replayed?['decisions']:[]),...(Object.hasOwn(d,'targetOccurrence')?['targetOccurrence']:[])])||replayed&&!Array.isArray(d.decisions)||
   ![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||!Array.isArray(d.dice))throw Error('Invalid native damage change');
  const action=lookup(d.actionId as string),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=policy(effect?.data);
  const repeated=action?.target.groups?.find(g=>g.key===effect?.recipientGroup&&g.repeat===true);
  const ordinal=d.targetOccurrence;
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||
   (repeated?typeof ordinal!=='number'||!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>=repeated.max||data.shared||data.lifetime||data.persistent.length||data.allocated:ordinal!==undefined)||
   change.id!==effectOccurrenceKey(String(d.transactionId),String(d.effectId),change.entityId,typeof ordinal==='number'?ordinal:undefined)+':damage')throw Error('Unbound damage change identity');
  const dice=d.dice;let index=0;
  const r=settle(state,action,d.originId as string,change.entityId,data,sides=>{
   const die=dice[index++];if(!exact(die,['sides','value'])||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid damage replay die');return die.value;
  },effectOccurrenceKey(String(d.transactionId),String(d.effectId),change.entityId,typeof ordinal==='number'?ordinal:undefined),d.transactionId as string,data.shared?Array.isArray(d.amounts)?d.amounts as number[]:[Number(d.raw)]:undefined,
   replayed?createDamageWindows({id:d.transactionId as string,actorId:d.originId as string,actionId:d.actionId as string,targetIds:[change.entityId]},d.decisions as unknown as DamageDecision[],0,undefined,effectOccurrenceKey(String(d.transactionId),String(d.effectId),change.entityId,typeof ordinal==='number'?ordinal:undefined)):undefined);
  if(index!==dice.length||r.raw!==d.raw||r.scaled!==d.scaled||r.damage!==d.damage||r.hpDamage!==d.hpDamage||r.hpLost!==d.hpLost||r.cappedDamage!==d.cappedDamage||!equalJson(json(r.byType),(d.byType??{}) as Json))throw Error('Damage settlement evidence mismatch');
  return r.state;
 }};
 return deathGeometry?withPrimitiveDeathResponse(binding,deathGeometry):binding;
}
