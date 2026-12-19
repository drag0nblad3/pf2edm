import type {Combatant,GridTile} from '../../../types/pf2e';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {weaponReady} from '../../playerRules';
import {getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';

/** Blade Brake (Player Core fighter 2, reaction, manipulate). Trigger: you
 * would be moved by a forced movement effect. Requirements: wielding a melee
 * weapon and within reach of a hard surface (standing on solid ground). Moved
 * 20 feet or more becomes 5 feet; anything less becomes no movement.
 * Offered only where the caller owns a reaction window (the player decides);
 * settleRadialForcedMovement applies it when the caller passes bladeBrake.
 * Not offered when the manipulate action would provoke a Reactive Strike. */
export const BLADE_BRAKE='reaction:blade-brake';
export const BLADE_BRAKE_SOURCE='feats:7BuL6JqHAqRQ0dQJ';
const action={id:'reaction:blade-brake',traits:['fighter','manipulate']};
export function bladeBrakeEligible(state:readonly Combatant[],origin:Combatant,target:Combatant,tiles:Map<string,GridTile>):boolean{
 if(target.side!=='pc'||origin.side===target.side||target.defeated||target.currentHp<=0||!ownsLowLevelSource(target,BLADE_BRAKE_SOURCE,2,'Class')||!combatReactionEligible(target,action))return false;
 if(!target.weapons.some(w=>!w.isRanged&&weaponReady(target,w)))return false;
 const ground=getTileElevationFt(target.x,target.y,tiles);
 if(Math.abs((target.zFt??0)-ground)>0.001||occupiedSquareKeys(target).some(k=>tiles.get(k)?.terrain==='water'))return false;
 return !reactiveStrikeCandidates(target,target,state,'manipulate',()=>true).length;
}
/** The braked distance, and the state with the reaction spent. */
export function applyBladeBrake(state:readonly Combatant[],targetId:string,feet:number):{state:Combatant[];feet:number}{
 return {state:state.map(c=>c.id===targetId?spendCombatReaction(c,action):c),feet:feet>=20?5:0};
}
