import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {heldTrainedMeleeWeapon} from './weaponStrikeProgram';
import type {StrikeGeometry} from './atomicStrike';
import {getCritSpecDescription} from '../../pf2eCompendium';
import {SHOCK_ARCS} from './propertyRuneRiders';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {creatureDistanceFt,withinCreatureReach,isNear} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {getEffectiveAC} from '../combat/armorClass';
import {applyCombatDamage} from './combatDamage';
import {applyIncapacitation,dieRollerFromRandom} from '../resolution/checks';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {mayTouchForced,settleForcedTerrainContacts} from './forcedTerrainContacts';
import {checkedDie,type DieRoller} from '../resolution/checks';
import type {Json} from '../core/contracts';

/**
 * Choice-dependent critical specialization effects (Player Core):
 * - club: knocked away up to 10 feet, the attacker chooses the distance;
 * - shield: knocked back 5 feet; polearm: moved 5 feet in a direction the
 *   attacker chooses. These are forced movement through the shared radial owner.
 * - axe: one creature adjacent to the target and within reach whose AC is
 *   lower than the attack roll takes damage equal to the weapon damage dice
 *   rolled (striking dice included), not doubled, with no other bonuses.
 * The weapon's runes add two more: a merciful weapon does its own effect or the
 * specialization, and a shock weapon arcs to up to two creatures.
 * A player is asked for each one that applies. Choices may also be declared with
 * the Strike; absent choices take the defaults (the specialization, full club
 * distance, directly away, the hostile creature with the lowest AC, the nearest
 * enemies).
 */
export interface CriticalSpecializationChoice {readonly pushFt?:number;readonly direction?:readonly [number,number];readonly splashTargetId?:string;
 readonly effect?:'specialization'|'merciful';readonly arcTargetIds?:readonly string[];/** No further arc is wanted. */readonly arcsChosen?:true}
export interface CriticalFollowup {readonly weaponId:string;readonly push?:{readonly feet:number;readonly vector?:readonly [number,number]};readonly axe?:{readonly victimId:string;readonly amount:number;readonly attackTotal:number}}
export const CRITICAL_PUSH='strike.critical-push';
export const CRITICAL_AXE='strike.critical-axe';
const unit=(n:unknown)=>n===-1||n===0||n===1;
export function criticalChoice(v:unknown):CriticalSpecializationChoice|undefined{
 if(!isRecord(v)||Object.keys(v).some(k=>!['pushFt','direction','splashTargetId','effect','arcTargetIds','arcsChosen'].includes(k)))return;
 if(v.pushFt!==undefined&&![0,5,10].includes(v.pushFt as number))return;
 if(v.direction!==undefined&&(!Array.isArray(v.direction)||v.direction.length!==2||!v.direction.every(unit)||!v.direction[0]&&!v.direction[1]))return;
 if(v.splashTargetId!==undefined&&(typeof v.splashTargetId!=='string'||!v.splashTargetId))return;
 if(v.effect!==undefined&&v.effect!=='specialization'&&v.effect!=='merciful'||v.arcsChosen!==undefined&&v.arcsChosen!==true)return;
 const arcs=v.arcTargetIds;
 if(arcs!==undefined&&(!Array.isArray(arcs)||arcs.length>SHOCK_ARCS||new Set(arcs).size!==arcs.length||!arcs.every(id=>typeof id==='string'&&id)))return;
 return {...(v.effect?{effect:v.effect as 'specialization'|'merciful'}:{}),...(arcs?{arcTargetIds:[...arcs as string[]]}:{}),...(v.arcsChosen?{arcsChosen:true as const}:{}),...(v.pushFt!==undefined?{pushFt:v.pushFt as number}:{}),...(v.direction?{direction:[v.direction[0],v.direction[1]] as const}:{}),...(v.splashTargetId?{splashTargetId:v.splashTargetId as string}:{})};
}
/** Creatures an axe critical can reach: adjacent to the target and within the attacker's reach. */
export function axeSplashCandidates(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack){
 return state.filter(c=>!c.defeated&&c.id!==a.id&&c.id!==t.id&&!c.mountedOnId&&(creatureDistanceFt(c,t)===5&&isNear(c,t,5))&&withinCreatureReach(a,c,meleeReachFt(a,w)));
}
function axeAC(state:readonly Combatant[],a:Combatant,v:Combatant,g:StrikeGeometry){
 return getEffectiveAC(v,a,[...state],g.tileMap,{ranged:false}).ac;
}
/** The same legal secondary targets feed ordinary Strikes and granted weapon damage. */
export function criticalAxeOptions(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack,attackTotal:number,g:StrikeGeometry){
 if(w.group!=='axe'||w.isRanged||!Number.isSafeInteger(attackTotal))return [];
 return axeSplashCandidates(state,a,t,w).filter(c=>axeAC(state,a,c,g)<attackTotal).map(c=>({key:c.id,label:'Secondary target: '+c.name,value:{splashTargetId:c.id},targetId:c.id}));
}
export function planCriticalFollowup(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack,attackTotal:number,diceRolled:number,choice:CriticalSpecializationChoice|undefined,g:StrikeGeometry):CriticalFollowup|undefined{
 const spec=getCritSpecDescription(w.group);
 if(spec.pushFt){
  const feet=w.group==='club'?choice?.pushFt??spec.pushFt:spec.pushFt;
  const vector=w.group==='polearm'?choice?.direction:undefined;
  return feet>0?{weaponId:w.id,push:{feet,...(vector?{vector}:{})}}:undefined;
 }
 if(!spec.splashToAdjacent||diceRolled<1||w.isRanged)return;
 const ids=new Set(criticalAxeOptions(state,a,t,w,attackTotal,g).map(c=>c.targetId));
 const candidates=state.filter(c=>ids.has(c.id));
 const chosen=choice?.splashTargetId!==undefined?candidates.find(c=>c.id===choice.splashTargetId):
  candidates.filter(c=>c.side!==a.side).sort((x,y)=>axeAC(state,a,x,g)-axeAC(state,a,y,g)||x.id.localeCompare(y.id))[0];
 return chosen?{weaponId:w.id,axe:{victimId:chosen.id,amount:diceRolled,attackTotal}}:undefined;
}
function attempt(state:readonly Combatant[],change:StateChange,targetId:string){
 const d=change.data,a=state.find(c=>c.id===d.actorId),w=a?.weapons.find(x=>x.id===d.weaponId);
 // A spell that deals a held weapon's damage as if it hit with a Strike (Hand of the
 // Apprentice) records no weapon attempt; its own spell transaction owns the roll.
 const spell=d.spellAttack===true&&change.source.kind==='spell'&&!!a&&!!heldTrainedMeleeWeapon(a,String(d.weaponId));
 if(!a||!w||typeof d.instanceId!=='string'||!spell&&!a.weaponAttemptsThisTurn?.some(h=>h.id===d.instanceId+':strike.attempt'&&h.weaponId===w.id&&h.targetId===targetId&&h.outcome==='criticalSuccess'))throw Error('Invalid critical specialization receipt');
 return {a,w};
}
/** Shared Strike-rider push (critical specialization, Brutish Shove, Aggressive
 * Block): radial forced movement plus temporary terrain contacts on the path. */
export function strikePush(state:readonly Combatant[],actorId:string,targetId:string,p:NonNullable<CriticalFollowup['push']>,g:StrikeGeometry,roll:DieRoller){
 return push(state,actorId,targetId,p,g,roll);
}
/** Roll a push and keep its terrain evidence for the receipt. */
export function rollStrikePush(state:readonly Combatant[],actorId:string,targetId:string,p:NonNullable<CriticalFollowup['push']>,g:StrikeGeometry,random:RandomSource){
 const dice:{sides:number;value:number}[]=[],roll=dieRollerFromRandom(random);
 const result=push(state,actorId,targetId,p,g,sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;});
 return {...result,...(result.hits.length?{terrain:json({path:result.path,dice,hits:result.hits})}:{})};
}
/** Replay a recorded push against its terrain evidence. */
export function replayStrikePush(state:readonly Combatant[],actorId:string,targetId:string,p:NonNullable<CriticalFollowup['push']>,g:StrikeGeometry,evidence:unknown){
 if(evidence!==undefined&&(!isRecord(evidence)||!Array.isArray(evidence.dice)))throw Error('Invalid push terrain evidence');
 const dice=isRecord(evidence)&&Array.isArray(evidence.dice)?evidence.dice:[];
 let index=0;
 const result=push(state,actorId,targetId,p,g,sides=>{
  const die=dice[index++];
  if(!isRecord(die)||die.sides!==sides||typeof die.value!=='number')throw Error('Invalid push terrain die');
  return checkedDie(()=>Number(die.value),sides);
 });
 if(index!==dice.length||(result.hits.length>0)!==(evidence!==undefined)||evidence!==undefined&&!equalJson(json({path:result.path,dice,hits:result.hits}),json(evidence)))throw Error('Push terrain receipt mismatch');
 return result;
}
function push(state:readonly Combatant[],actorId:string,targetId:string,p:NonNullable<CriticalFollowup['push']>,g:StrikeGeometry,roll:DieRoller){
 const result=settleRadialForcedMovement(state,actorId,targetId,{direction:'away',feet:p.feet},g.encounter,g.tileMap,{...(p.vector?{vector:p.vector}:{}),hazardsDisabled:false});
 const path=result.path??[];
 if(result.status!=='moved'||!mayTouchForced(state))return {...result,path,hits:[]};
 // The same forced-path contact owner used by native movement leaves.
 // It stops traversal when damage defeats the moved creature.
 const settled=settleForcedTerrainContacts(state,targetId,path,g,roll);
 return settled.hits.length?{...result,...settled}:{...result,path,hits:[]};
}
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid critical push evidence');return v;};
export function applyCriticalFollowupChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.type===CRITICAL_PUSH){
  const {a,w}=attempt(state,change,change.entityId),spec=getCritSpecDescription(w.group);
  const vector=Array.isArray(d.vector)?[Number(d.vector[0]),Number(d.vector[1])] as const:undefined;
  if(!spec.pushFt||typeof d.feet!=='number'||d.feet>spec.pushFt||vector&&w.group!=='polearm')throw Error('Invalid critical push receipt');
  const result=replayStrikePush(state,a.id,change.entityId,{feet:d.feet,...(vector?{vector}:{})},g,d.terrain);
  const t=result.state.find(c=>c.id===change.entityId);
  if(result.distanceFt!==d.distanceFt||t?.x!==d.x||t?.y!==d.y)throw Error('Critical push receipt mismatch');
  return result.state;
 }
 const {a,w}=attempt(state,change,String(d.primaryId)),victim=state.find(c=>c.id===change.entityId),primary=state.find(c=>c.id===d.primaryId);
 if(!getCritSpecDescription(w.group).splashToAdjacent||!victim||!primary||typeof d.amount!=='number'||typeof d.attackTotal!=='number'||!Array.isArray(d.recoveryDice)||
  !axeSplashCandidates(state,a,{...primary,defeated:false},w).some(c=>c.id===victim.id)||axeAC(state,a,victim,g)>=d.attackTotal)throw Error('Invalid axe critical receipt');
 const tape=[...d.recoveryDice as number[]];
 const result=axeDamage(state,a,w,victim,d.amount,g,sides=>{const n=tape.shift();if(!Number.isSafeInteger(n)||n!<1||n!>sides)throw Error('Invalid axe recovery die');return n!;});
 if(tape.length)throw Error('Unused axe recovery dice');
 return result.state;
}
/** Not a hit on that creature: no critical doubling, precision or hit riders; shared IWR and HP settlement apply. */
function axeDamage(state:readonly Combatant[],a:Combatant,w:WeaponAttack,victim:Combatant,amount:number,g:StrikeGeometry,roll:(sides:number)=>number){
 return applyCombatDamage([...state],{targetId:victim.id,rawDamage:amount,damageType:w.damageType,isCrit:false,extra:{aquaticResistance:submergedWaterFootprint(victim,g.tileMap),packets:[{amount,type:w.damageType}],attackerId:a.id,criticalAttack:false}},g.turnOwnerId,roll);
}
/** Settled after the primary damage, like other post-hit Strike riders. */
export function settleCriticalFollowup(state:readonly Combatant[],instance:ActionInstance,targetId:string,f:CriticalFollowup,g:StrikeGeometry,random:RandomSource,spell?:RuleSource){
 const a=state.find(c=>c.id===instance.actorId),w=a?.weapons.find(x=>x.id===f.weaponId),t=state.find(c=>c.id===targetId);
 const changes:StateChange[]=[],events:RuleEvent[]=[],source:RuleSource=spell??{id:'critical-specialization',kind:'basic',name:'Critical specialization'},marker:Record<string,true>=spell?{spellAttack:true}:{};
 const base={transactionId:instance.rootId,actorId:instance.actorId,actionId:'critical-specialization',instance};
 if(!a||!w)return {state:[...state],changes,events};
 if(f.push&&t&&!t.defeated){
  const dice:{sides:number;value:number}[]=[],roll=dieRollerFromRandom(random);
  const result=push(state,a.id,t.id,f.push,g,sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;});
  const moved=result.state.find(c=>c.id===t.id);
  if(result.status==='moved'&&moved){
   changes.push({id:instance.id+':critical-push',type:CRITICAL_PUSH,entityId:t.id,source,data:{...marker,actorId:a.id,instanceId:instance.id,weaponId:w.id,feet:f.push.feet,...(f.push.vector?{vector:[...f.push.vector]}:{}),distanceFt:result.distanceFt,x:moved.x,y:moved.y,...(result.hits.length?{terrain:json({path:result.path,dice,hits:result.hits})}:{})}});
   for(const [index,hit] of result.hits.entries()){
    if(hit.check)events.push({...base,id:instance.id+':critical-push:terrain-save:'+index,type:'check.degree',targetIds:[hit.recipientId??t.id],data:{...hit.check,grantId:hit.grantId}});
    events.push({...base,id:instance.id+':critical-push:terrain-damage:'+index,type:'damage.after',targetIds:[hit.recipientId??t.id],data:{amount:hit.amount,hpLost:hit.hpLost,damageType:hit.damageType,grantId:hit.grantId}});
   }
   return {state:result.state,changes,events};
  }
  return {state:[...state],changes,events};
 }
 const victim=f.axe&&state.find(c=>c.id===f.axe!.victimId);
 if(!f.axe||!victim||victim.defeated)return {state:[...state],changes,events};
 const recoveryDice:number[]=[],roll=dieRollerFromRandom(random);
 const result=axeDamage(state,a,w,victim,f.axe.amount,g,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
 changes.push({id:instance.id+':critical-axe',type:CRITICAL_AXE,entityId:victim.id,source,data:{...marker,actorId:a.id,instanceId:instance.id,weaponId:w.id,primaryId:targetId,amount:f.axe.amount,attackTotal:f.axe.attackTotal,recoveryDice}});
 events.push({...base,id:instance.id+':critical-axe:after',type:'damage.after',targetIds:[victim.id],data:{amount:result.damage,hpLost:result.hpDamage,damageType:w.damageType,group:w.group}});
 return {state:result.state,changes,events};
}


// A hit-save is a native degree-bearing Strike rider. The roll and terrain
// evidence are replayed against the acquired variant and its actual hit.
import {strikeVariant} from './strikeVariants';
import {resolveRolledEffectSave} from '../combat/statistics';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {saveResponsePossible} from './nativeSaveResponses';
export const HIT_SAVE_RIDER='strike.hit-save-rider';
function hitSaveContext(state:readonly Combatant[],actorId:string,targetId:string,actionId:string,instanceId:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),v=strikeVariant(actionId);
 const profile=a&&t&&v?.hitSave?.(a,t);
 if(!a||!t||t.defeated||!profile||!Number.isSafeInteger(a.classDC)||a.classDC!<=0||
  !a.weaponAttemptsThisTurn?.some(h=>h.id===instanceId+':strike.attempt'&&h.targetId===t.id&&['success','criticalSuccess'].includes(h.outcome))||
  explicitEffectTraitImmunities(t,profile.traits,'limited').length||saveResponsePossible(t,{save:profile.save,traits:profile.traits,magical:false}))return;
 return {a,t,profile};
}
function hitSaveOutcome(ctx:NonNullable<ReturnType<typeof hitSaveContext>>,natural:number,g:StrikeGeometry){
 const {a,t,profile}=ctx;
 const check=resolveRolledEffectSave(t,profile.save,natural,a.classDC!,profile.traits,ancestryRecallSaveModifiers(t,a),a.traits,{magical:false,effectClock:{nowSeconds:g.nowSeconds}});
 return profile.traits.includes('incapacitation')?{...check,degree:applyIncapacitation({source:{kind:'non-spell',generatingLevel:a.level},targetLevel:t.level,checkRole:'target-resisting',traits:['incapacitation']},check.degree).degree}:check;
}
export function applyHitSaveRider(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 const d=change.data,ctx=hitSaveContext(state,String(d.actorId),change.entityId,String(d.actionId),String(d.instanceId),g);
 if(!ctx||change.id!==String(d.instanceId)+':hit-save-rider'||!equalJson(json(ctx.profile.source),json(change.source))||!Number.isSafeInteger(d.natural)||Number(d.natural)<1||Number(d.natural)>20)throw Error('Invalid hit-save rider');
 const check=hitSaveOutcome(ctx,Number(d.natural),g);
 if(check.degree!==d.degree)throw Error('Hit-save degree mismatch');
 const conditions=(ctx.profile.conditions?.(check.degree)??[]).filter(c=>!explicitConditionImmunity(ctx.t,c));
 const moved=ctx.profile.pushFt?.[check.degree];
 const settled=moved?replayStrikePush(state,ctx.a.id,ctx.t.id,{feet:moved},g,d.terrain).state:[...state];
 return conditions.length?settleCombatConditionGrants(settled,ctx.t.id,conditions,undefined,false,g.nowSeconds):settled;
}
export function settleHitSaveRider(state:readonly Combatant[],instance:ActionInstance,targetId:string,g:StrikeGeometry,random:RandomSource,hurt:boolean){
 const ctx=hitSaveContext(state,instance.actorId,targetId,instance.actionId,instance.id,g);
 if(!ctx||ctx.profile.needsDamage&&!hurt)return;
 const natural=dieRollerFromRandom(random)(20),check=hitSaveOutcome(ctx,natural,g),feet=ctx.profile.pushFt?.[check.degree];
 const push=feet?rollStrikePush(state,ctx.a.id,ctx.t.id,{feet},g,random):undefined;
 const change:StateChange={id:instance.id+':hit-save-rider',type:HIT_SAVE_RIDER,entityId:targetId,source:ctx.profile.source,data:{actorId:instance.actorId,actionId:instance.actionId,instanceId:instance.id,natural,degree:check.degree,...(push?.terrain?{terrain:push.terrain}:{})}};
 const event:RuleEvent={id:change.id+':check',type:'check.degree',transactionId:instance.rootId,actorId:targetId,actionId:instance.actionId,targetIds:[targetId],instance,data:{natural,dc:ctx.a.classDC!,total:check.rollTotal,degree:check.degree,saveType:ctx.profile.save,label:ctx.profile.source.name}};
 return {state:applyHitSaveRider(state,change,g),change,event};
}
