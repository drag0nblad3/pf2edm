import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {heldTrainedMeleeWeapon} from './weaponStrikeProgram';
import type {StrikeGeometry} from './atomicStrike';
import {getCritSpecDescription} from '../../pf2eCompendium';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {getEffectiveAC} from '../combat/armorClass';
import {applyCombatDamage} from './combatDamage';
import {dieRollerFromRandom} from '../resolution/checks';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {isRecord} from '../core/predicates';

/**
 * Choice-dependent critical specialization effects (Player Core):
 * - club: knocked away up to 10 feet, the attacker chooses the distance;
 * - shield: knocked back 5 feet; polearm: moved 5 feet in a direction the
 *   attacker chooses. These are forced movement through the shared radial owner.
 * - axe: one creature adjacent to the target and within reach whose AC is
 *   lower than the attack roll takes damage equal to the weapon damage dice
 *   rolled (striking dice included), not doubled, with no other bonuses.
 * Choices are declared with the Strike; absent choices take the defaults
 * (full club distance, directly away, the hostile creature with the lowest AC).
 */
export interface CriticalSpecializationChoice {readonly pushFt?:number;readonly direction?:readonly [number,number];readonly splashTargetId?:string}
export interface CriticalFollowup {readonly weaponId:string;readonly push?:{readonly feet:number;readonly vector?:readonly [number,number]};readonly axe?:{readonly victimId:string;readonly amount:number;readonly attackTotal:number}}
export const CRITICAL_PUSH='strike.critical-push';
export const CRITICAL_AXE='strike.critical-axe';
const unit=(n:unknown)=>n===-1||n===0||n===1;
export function criticalChoice(v:unknown):CriticalSpecializationChoice|undefined{
 if(!isRecord(v)||Object.keys(v).some(k=>!['pushFt','direction','splashTargetId'].includes(k)))return;
 if(v.pushFt!==undefined&&![0,5,10].includes(v.pushFt as number))return;
 if(v.direction!==undefined&&(!Array.isArray(v.direction)||v.direction.length!==2||!v.direction.every(unit)||!v.direction[0]&&!v.direction[1]))return;
 if(v.splashTargetId!==undefined&&(typeof v.splashTargetId!=='string'||!v.splashTargetId))return;
 return {...(v.pushFt!==undefined?{pushFt:v.pushFt as number}:{}),...(v.direction?{direction:[v.direction[0],v.direction[1]] as const}:{}),...(v.splashTargetId?{splashTargetId:v.splashTargetId as string}:{})};
}
/** Source-independent finite displacement choices shared by ordinary Strikes
 * and compiled weapon-damage effects. Geometry still owns legal settlement. */
export function criticalDisplacementOptions(group:WeaponAttack['group']){
 if(group==='club')return [0,5,10].map(feet=>({key:String(feet),label:feet===0?'Do not push':'Push '+feet+' feet',value:{pushFt:feet}}));
 if(group==='polearm')return [[0,-1,'North'],[1,-1,'Northeast'],[1,0,'East'],[1,1,'Southeast'],[0,1,'South'],[-1,1,'Southwest'],[-1,0,'West'],[-1,-1,'Northwest']].map(([x,y,label])=>({key:String(x)+','+String(y),label:'Move 5 feet '+label,value:{direction:[Number(x),Number(y)]}}));
 return [];
}
/** Creatures an axe critical can reach: adjacent to the target and within the attacker's reach. */
export function axeSplashCandidates(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack){
 return state.filter(c=>!c.defeated&&c.id!==a.id&&c.id!==t.id&&!c.mountedOnId&&creatureDistanceFt(c,t)===5&&withinCreatureReach(a,c,meleeReachFt(a,w)));
}
function axeAC(state:readonly Combatant[],a:Combatant,v:Combatant,g:StrikeGeometry){
 return getEffectiveAC(v,a,[...state],g.tileMap,{ranged:false}).ac;
}
export function planCriticalFollowup(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack,attackTotal:number,diceRolled:number,choice:CriticalSpecializationChoice|undefined,g:StrikeGeometry):CriticalFollowup|undefined{
 const spec=getCritSpecDescription(w.group);
 if(spec.pushFt){
  const feet=w.group==='club'?choice?.pushFt??spec.pushFt:spec.pushFt;
  const vector=w.group==='polearm'?choice?.direction:undefined;
  return feet>0?{weaponId:w.id,push:{feet,...(vector?{vector}:{})}}:undefined;
 }
 if(!spec.splashToAdjacent||diceRolled<1||w.isRanged)return;
 const candidates=axeSplashCandidates(state,a,t,w).filter(c=>axeAC(state,a,c,g)<attackTotal);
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
function push(state:readonly Combatant[],actorId:string,targetId:string,p:NonNullable<CriticalFollowup['push']>,g:StrikeGeometry){
 return settleRadialForcedMovement(state,actorId,targetId,{direction:'away',feet:p.feet},g.encounter,g.tileMap,{...(p.vector?{vector:p.vector}:{}),hazardsDisabled:false});
}
export function applyCriticalFollowupChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.type===CRITICAL_PUSH){
  const {a,w}=attempt(state,change,change.entityId),spec=getCritSpecDescription(w.group);
  const vector=Array.isArray(d.vector)?[Number(d.vector[0]),Number(d.vector[1])] as const:undefined;
  if(!spec.pushFt||typeof d.feet!=='number'||d.feet>spec.pushFt||vector&&w.group!=='polearm')throw Error('Invalid critical push receipt');
  const result=push(state,a.id,change.entityId,{feet:d.feet,...(vector?{vector}:{})},g);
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
  const result=push(state,a.id,t.id,f.push,g);
  const moved=result.state.find(c=>c.id===t.id);
  if(result.status==='moved'&&moved){
   changes.push({id:instance.id+':critical-push',type:CRITICAL_PUSH,entityId:t.id,source,data:{...marker,actorId:a.id,instanceId:instance.id,weaponId:w.id,feet:f.push.feet,...(f.push.vector?{vector:[...f.push.vector]}:{}),distanceFt:result.distanceFt,x:moved.x,y:moved.y}});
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
/** Forced movement through damaging temporary terrain needs the shared terrain-contact receipts; fail closed. */
export function criticalFollowupIssue(state:readonly Combatant[],w:WeaponAttack):string|undefined{
 return getCritSpecDescription(w.group).pushFt&&state.some(c=>c.temporaryTerrain?.some(z=>z.damage))?'Critical push through damaging terrain not migrated':undefined;
}
