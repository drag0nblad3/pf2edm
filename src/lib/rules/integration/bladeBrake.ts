import type {RandomSource,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {answerAtOnce} from './manipulateReactionDriver';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {weaponReady} from '../../playerRules';
import {getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';

/** Blade Brake (Player Core fighter 2, reaction, manipulate). Trigger: you
 * would be moved by a forced movement effect. Requirements: wielding a melee
 * weapon and within reach of a hard surface (standing on solid ground). Moved
 * 20 feet or more becomes 5 feet; anything less becomes no movement.
 * Offered only where the caller owns a reaction window (the player decides);
 * settleRadialForcedMovement applies it when the caller passes bladeBrake.
 * A foe who may answer the manipulate action does so before the push (`anchorAgainstPush`). */
export const BLADE_BRAKE='reaction:blade-brake';
export const BLADE_BRAKE_SOURCE='feats:7BuL6JqHAqRQ0dQJ';
const action={id:'reaction:blade-brake',traits:['fighter','manipulate']};
export function bladeBrakeEligible(_state:readonly Combatant[],origin:Combatant,target:Combatant,tiles:Map<string,GridTile>):boolean{
 if(target.side!=='pc'||origin.side===target.side||target.defeated||target.currentHp<=0||!ownsLowLevelSource(target,BLADE_BRAKE_SOURCE,2,'Class')||!combatReactionEligible(target,action))return false;
 if(!target.weapons.some(w=>!w.isRanged&&weaponReady(target,w)))return false;
 const ground=getTileElevationFt(target.x,target.y,tiles);
 if(Math.abs((target.zFt??0)-ground)>0.001||occupiedSquareKeys(target).some(k=>tiles.get(k)?.terrain==='water'))return false;
 return true;
}
/** The brake itself, ahead of the push: whoever can answer it does. `anchored` unless that stops it, and then the reaction is gone all the same. */
export function anchorAgainstPush(state:readonly Combatant[],targetId:string,parent:{id:string;rootId:string},g:StrikeGeometry,random:RandomSource){
 const met=answerAtOnce(state,targetId,'manipulate',{id:parent.id+':brake',rootId:parent.rootId},g,random);
 if(!met.stopped)return {...met,anchored:true,down:false,changes:met.changes};
 const spend:StateChange={id:parent.id+':brake:spend',type:'strike.reaction',entityId:targetId,source:{id:BLADE_BRAKE_SOURCE,kind:'feat',name:'Blade Brake'},data:{}};
 const after=met.state.find(c=>c.id===targetId);
 return {...met,anchored:false,down:!after||after.defeated||after.currentHp<=0,changes:[spend,...met.changes]};
}
/** The braked distance, and the state with the reaction spent. */
export function applyBladeBrake(state:readonly Combatant[],targetId:string,feet:number):{state:Combatant[];feet:number}{
 return {state:state.map(c=>c.id===targetId?spendCombatReaction(c,action):c),feet:feet>=20?5:0};
}
