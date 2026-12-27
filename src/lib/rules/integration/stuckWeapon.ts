import type {Combatant,ConditionInstance,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,StateChange} from '../core/contracts';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {templateDC} from '../core/creatureTemplate';
import {compiledAdhesives} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {cannotAct} from '../combat/conditionState';
import {withinCreatureReach} from '../combat/gridGeometry';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {multipleAttackPenalty} from '../resolution/checks';
import {applyCombatActionDebit,planCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';

/** "A weapon that hits the living tar is stuck to the ooze. Removing it
 * requires a successful Athletics check to Break Open."
 *
 * Rulings: a weapon held in the hand, and no unarmed attack or shot, sticks.
 * It cannot be used until its wielder, in reach of the ooze, pulls it free for
 * one action with the attack trait. It stays stuck when the ooze falls. */
export const WEAPON_STUCK='creature.weapon-stuck',PULL_FREE='pull-weapon-free';
export const stuckWeapon=(a:Pick<Combatant,'conditions'>,weaponId?:string):ConditionInstance|undefined=>a.conditions.find(c=>c.name==='Stuck Weapon'&&(weaponId===undefined||c.stuckWeaponId===weaponId));
function adhesive(target:Combatant|undefined){
 const rule=target&&compiledAdhesives.get(publishedRoot(target)??'');
 return rule&&target!.abilities?.filter(a=>a.name===rule.name&&a.type==='passive').length===1?rule:undefined;
}
const held=(w:WeaponAttack|undefined)=>!!w&&!w.isRanged&&w.weaponCategory!=='unarmed'&&!w.traits.some(t=>t.trim().toLowerCase()==='unarmed');
export function planWeaponStuck(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string):StateChange|undefined{
 const wielder=state.find(c=>c.id===instance.actorId),rule=adhesive(state.find(c=>c.id===targetId));
 if(!rule||wielder?.side!=='pc'||wielder.companionKind||!held(wielder.weapons.find(w=>w.id===weaponId))||stuckWeapon(wielder,weaponId))return;
 return {id:instance.id+':stuck',type:WEAPON_STUCK,entityId:wielder.id,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{targetId,weaponId}};
}
export function applyWeaponStuck(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {targetId,weaponId}=change.data,ooze=state.find(c=>c.id===targetId),rule=adhesive(ooze),wielder=state.find(c=>c.id===change.entityId);
 if(!ooze||!rule||rule.sourceId!==change.source.id||typeof weaponId!=='string'||!wielder||!held(wielder.weapons.find(w=>w.id===weaponId))||stuckWeapon(wielder,weaponId))throw Error('Invalid stuck weapon');
 const grant:ConditionInstance={name:'Stuck Weapon',sourceId:ooze.id,applicationId:JSON.stringify([rule.sourceId,weaponId]),stuckWeaponId:weaponId,spellDC:templateDC(ooze.effectiveCreatureTemplate??'none',rule.dc)};
 return state.map(c=>c.id===wielder.id?{...c,conditions:[...c.conditions,grant]}:c);
}
/** One action, Athletics against the printed DC, with the multiple attack penalty and toward it. */
export function planPullFree(state:readonly Combatant[],actorId:string,turnOwnerId:string,natural:number):{state:Combatant[];degree:DegreeOfSuccess;dc:number;total:number;freed:boolean;weapon:string}|undefined{
 const actor=state.find(c=>c.id===actorId),grant=actor&&stuckWeapon(actor),ooze=grant&&state.find(c=>c.id===grant.sourceId),weapon=actor?.weapons.find(w=>w.id===grant?.stuckWeaponId);
 if(!actor||!grant?.spellDC||!ooze||!weapon||actorId!==turnOwnerId||cannotAct(actor)||combatActionRestrictions(actor,{id:PULL_FREE,traits:['attack']}).length||!withinCreatureReach(actor,ooze,Math.max(5,weapon.reachFt))||!Number.isInteger(natural)||natural<1||natural>20)return;
 const debit=planCombatActionDebit(state,actorId,1,1,'ordinary');
 if(!debit)return;
 const total=natural+resolveCombatSkillCheck(actor,'athletics',[]).total+multipleAttackPenalty({previousAttacks:actor.attacksThisTurn,onOwnTurn:true,agile:false}),degree=evaluateDegreeOfSuccess(natural,total,grant.spellDC),freed=degree==='success'||degree==='criticalSuccess';
 return {state:applyCombatActionDebit(state,debit).map(c=>c.id===actorId&&freed?{...c,conditions:c.conditions.filter(k=>k!==grant&&k.applicationId!==grant.applicationId)}:c),degree,dc:grant.spellDC,total,freed,weapon:weapon.name};
}
