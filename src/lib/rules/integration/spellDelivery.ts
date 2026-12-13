import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {footprintsOverlap,footprintCells} from '../combat/gridGeometry';
import {combatActionRestrictions} from './combatConditionProjection';
import {planGroundMovement,projectGroundMove} from './groundMovement';
import {validateSpellPoint} from './spellTargeting';
import type {primitiveSpellRow} from './primitiveSpellProfile';

type Profile=ReturnType<typeof primitiveSpellRow>;
export function deliveryFamiliar(state:readonly Combatant[],caster:Combatant,profile:Profile){
 if(!profile||profile.maxTargets!==1||profile.area||profile.linkedRecipient||profile.secondaryRecipientId||
    profile.chosenWeaponId||profile.row.target==='self'||profile.row.traits.includes('attack')||
    !(profile.vitality?profile.cost===1:'rangeText' in profile.row&&profile.row.rangeText==='touch'))return;
 if(caster.masterCombatantId||caster.defeated||cannotAct(caster)||
    combatActionRestrictions(caster,{id:'basic:command-minion',traits:['concentrate']}).length)return;
 return state.find(f=>f.companionKind==='familiar'&&!f.mergedFamiliar&&f.spellDelivery&&f.masterCombatantId===caster.id&&
   f.side===caster.side&&!f.isSummoned&&!f.defeated&&f.currentHp>0&&!cannotAct(f)&&
   !f.commandedThisTurn&&!f.matureFreeActionUsed&&f.actionsRemaining===0&&!f.mountedOnId&&!f.mountedRiderId&&
   !hasCondition(f,'Confused')&&!hasCondition(f,'Fleeing')&&!hasCondition(f,'Controlled')&&
   f.zFt===caster.zFt&&footprintsOverlap(f,caster));
}

// One Stride and the touch. With no nested reaction or hazard authority the
// movement planner rejects paths that would require an interruptible child.
export function deliveryRoute(state:readonly Combatant[],caster:Combatant,fam:Combatant,target:Combatant,
 encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 if(target.id===caster.id||target.masterCombatantId||target.companionKind||target.defeated||
   !validateSpellPoint(caster,target,Number.MAX_SAFE_INTEGER,encounter,tileMap).ok)return;
 const geometry={encounter,tileMap};
 const moves=footprintCells(target).flatMap(({x,y})=>{
   const move=planGroundMovement(state,fam.id,'stride',x,y,geometry);
   return move.route==='resolver'&&move.zFt===target.zFt&&move.path.length>1?[move]:[];
 });
 return moves.sort((a,b)=>a.cost-b.cost)[0];
}

export function settleDelivery(state:readonly Combatant[],caster:Combatant,fam:Combatant,target:Combatant,
 encounter:CombatEncounterData,tileMap:Map<string,GridTile>,path:unknown){
 const move=deliveryRoute(state,caster,fam,target,encounter,tileMap);
 if(!move||JSON.stringify(path)!==JSON.stringify(move.path))throw Error('Spell Delivery route unavailable');
 const moved=projectGroundMove(state,fam.id,move,{encounter,tileMap});
 return moved.map(c=>c.id===fam.id?{...c,commandedThisTurn:true,actionsRemaining:0}:c);
}
