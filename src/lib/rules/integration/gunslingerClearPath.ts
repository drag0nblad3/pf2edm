import {markToppled} from './conditionResponses';
import type {Combatant} from '../../../types/pf2e';
import type {StateChange,RandomSource,RuleEvent} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {weaponHands,weaponReady} from '../../playerEquipmentRules';
import {combatActionRestrictions,tacticalSkillAction} from './combatConditionProjection';
import {athleticsTargetSizeAllowed} from '../combat/athleticsManeuvers';
import {meleeReachFt} from '../combat/sizeEffects';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {maneuverDefenseDC,resolveTargetedCombatSkillCheck} from '../combat/statistics';
import {computeMAP} from '../../pf2eRules';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';

export const CLEAR_PATH='actions:tw1KDRPdBAkg5DlS';
export const hasClearPath=(actor:Combatant)=>actor.side==='pc'&&!actor.masterCombatantId&&ownsClassChoice(actor,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:'class-features:vB0yVFxJVZwalt2g',action:{id:CLEAR_PATH,cost:1}});
export type PreviousAttackEvidence={actorId:string;strikes:readonly {weaponId:string;map:number}[]};
/** The actual last native activity supplies its last Strike with this weapon.
 * Use current MAP when the immediately preceding activity is known not to
 * have included it; do not guess from a legacy/incomplete action history. */
function read(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,g?:StrikeGeometry){
 const actor=state.find(a=>a.id===actorId),target=state.find(a=>a.id===targetId);
 const weapon=actor?.weapons.find(w=>w.id===weaponId);
 if(!actor||!target||!weapon||!g||g.turnOwnerId!==actor.id||!hasClearPath(actor)||actor.defeated||target.defeated||target.side!=='enemy'||actor.finisherUsed||
 !weapon.isRanged||!['firearm','crossbow'].includes(weapon.group)||weaponHands(weapon)!==2||actor.heldWeaponHands?.[weapon.id]!==2||!weaponReady(actor,weapon)||weapon.loaded!==false||weapon.reload!==1||
 !athleticsTargetSizeAllowed(actor,target)||!Number.isFinite(actor.skills?.athletics)||combatActionRestrictions(actor,tacticalSkillAction('shove')).length||
 actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||hasMovementTerrain(state)||g.regeneration?.grants.length)return;
 const reach=meleeReachFt(actor);
 if(!withinCreatureReach(actor,target,reach)||checkCreatureLine(actor,target,g.tileMap,reach,true).blocked||
 getTargetVisibilityState(actor,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state!=='observed')return;
 const prior=g.previousAttackEvidence;
 if(actor.attacksThisTurn>0&&(!prior||prior.actorId!==actor.id))return;
 const strike=prior?.strikes.filter(s=>s.weaponId===weapon.id).at(-1);
 const mapIndex=actor.attacksThisTurn>0&&strike?strike.map:actor.attacksThisTurn;
 if(!Number.isSafeInteger(mapIndex)||mapIndex<0||mapIndex>actor.attacksThisTurn)return;
 // Shove can legally fail or be blocked; uncertain hazard, drop or restraint
 // outcomes require the shared forced-movement consequence port first.
 if(settleRadialForcedMovement(state,actor.id,target.id,{direction:'away',feet:10},g.encounter,g.tileMap).status==='manual')return;
 const potency=typeof weapon.potency==='number'&&Number.isInteger(weapon.potency)&&weapon.potency>=1&&weapon.potency<=4?weapon.potency:0;
 const map=computeMAP(mapIndex,weapon.traits);
 const modifier=resolveTargetedCombatSkillCheck(actor,'athletics',target,'shove',[{source:'weapon:'+weapon.id+':potency',type:'item',value:potency},{source:'multiple-attack-penalty',type:'untyped',value:map}]).total;
 const dc=maneuverDefenseDC(target,'fortitude','shove');
 return Number.isFinite(modifier)&&Number.isFinite(dc)?{actor,target,weapon,mapIndex,modifier,dc}:undefined;
}
export const clearPathEligible=(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,g?:StrikeGeometry)=>!!read(state,actorId,targetId,weaponId,g);
export function clearPathChange(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,g:StrikeGeometry,id:string,random:RandomSource):StateChange{
 const plan=read(state,actorId,targetId,weaponId,g);if(!plan)throw Error('Clear a Path Shove unavailable');
 const natural=dieRollerFromRandom(random)(20),total=natural+plan.modifier,degree=evaluateCheckDegree(natural,total,plan.dc);
 return {id,type:'equipment.clear-path-shove',entityId:actorId,source:{id:CLEAR_PATH,kind:'class',name:'Clear a Path'},data:{targetId,weaponId,natural,total,dc:plan.dc,mapIndex:plan.mapIndex,degree}};
}
export function applyClearPathShove(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data;
 if(change.source.id!==CLEAR_PATH||change.type!=='equipment.clear-path-shove'||!g||typeof d.targetId!=='string'||typeof d.weaponId!=='string'||typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20)throw Error('Invalid Shove receipt');
 const plan=read(state,change.entityId,d.targetId,d.weaponId,g);
 if(!plan||plan.mapIndex!==d.mapIndex||plan.dc!==d.dc||d.total!==d.natural+plan.modifier||evaluateCheckDegree(d.natural,d.total as number,plan.dc)!==d.degree)throw Error('Shove check evidence changed');
 const debit=planCombatActionDebit(state,change.entityId,0,1,'shove');
 if(!debit)throw Error('Shove MAP unavailable');
 const next=applyCombatActionDebit(state,debit);
 if(d.degree==='criticalFailure')return markToppled(state,settleCombatConditionGrants(next,change.entityId,[{name:'Prone'}]),change.entityId,plan.dc);
 if(d.degree!=='success'&&d.degree!=='criticalSuccess')return next;
 return settleRadialForcedMovement(next,change.entityId,d.targetId,{direction:'away',feet:d.degree==='criticalSuccess'?10:5},g.encounter,g.tileMap).state;
}
