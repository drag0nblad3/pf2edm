import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {cannotAct,computeReachableCells,resolveCombatSkillCheck,creatureDistanceFt} from '../../combatEngine';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {escapeChoices,escapeRolledStatistic,settleEscapeState,settleEscapeRollRewards} from './conditionRecoveryActions';
import {heldStatisticCandidates} from './monsterGrab';
import {combatActionRestrictions} from './combatConditionProjection';
import {planGroundMovement,projectGroundMove} from './groundMovement';

/** The accepting ally gets one free Escape and an optional safe Step.
 * Ordinary skill recovery and movement remain the existing rule owners. */
export function settleLiberatingFollowup(state:Combatant[],allyId:string,foeId:string,turnOwnerId:string|undefined,natural:number,
 encounter:CombatEncounterData,tileMap:Map<string,GridTile>,step=true,unimpeded=false):Combatant[]{
 const ally=state.find(c=>c.id===allyId),foe=state.find(c=>c.id===foeId);
 if(!ally||!foe||ally.side==='enemy'||foe.side!=='enemy'||cannotAct(ally)||ally.defeated||
   ally.conditions.some(c=>['Confused','Controlled','Fleeing'].includes(c.name)))return state;
 let working=state;
 if(!ally.escapeLockedThisTurn&&!ally.finisherUsed&&!combatActionRestrictions(ally,{id:'escape',traits:['attack']}).length&&Number.isInteger(natural)&&natural>=1&&natural<=20){
  const options=escapeChoices(ally,state,source=>10+resolveCombatSkillCheck(source,'athletics',heldStatisticCandidates(source,ally,'escape-dc')).total);
  const choice=options.find(o=>o.condition.sourceId===foeId)??options[0];
  if(choice){
   // A free Escape is still an ordinary rolled Escape. The shared reader
   // owns task/target modifiers and MAP; off-turn attacks do not inherit MAP.
   const onTurn=ally.id===turnOwnerId||ally.masterCombatantId===turnOwnerId&&turnOwnerId!==undefined;
   const rollActor=onTurn?ally:{...ally,attacksThisTurn:0};
   const athletics=escapeRolledStatistic(rollActor,choice.condition,state,'athletics');
   const acrobatics=escapeRolledStatistic(rollActor,choice.condition,state,'acrobatics');
   const check=athletics.total>=acrobatics.total?athletics:acrobatics;
   const degree=evaluateDegreeOfSuccess(natural,natural+check.total,choice.dc);
   const released=settleEscapeState(state,ally.id,choice.condition,degree,{encounter,tileMap},{skill:check.skill,creatureId:state.find(c=>c.id===choice.condition.sourceId&&!c.defeated)?.id});
   const recovered=released.find(c=>c.id===ally.id)!;
   const settled=settleEscapeRollRewards(recovered,choice.condition,state,check.skill,false);
   working=released.map(c=>c.id===ally.id?{...settled,attacksThisTurn:ally.attacksThisTurn+(onTurn?1:0)}:c);
  }
 }
 if(!step)return working;
 // Unimpeded Step: the Step is unaffected by difficult terrain. The marker
 // exists only while this Step is planned and settled.
 const marker=unimpeded&&!working.find(c=>c.id===allyId)!.conditions.some(c=>c.name==='Unimpeded');
 if(marker)working=working.map(c=>c.id===allyId?{...c,conditions:[...c.conditions,{name:'Unimpeded' as const}]}:c);
 const moved=liberatingStepMove(working,allyId,foe,encounter,tileMap);
 return marker?moved.map(c=>c.id===allyId?{...c,conditions:c.conditions.filter(k=>k.name!=='Unimpeded')}:c):moved;
}
function liberatingStepMove(working:Combatant[],allyId:string,foe:Combatant,encounter:CombatEncounterData,tileMap:Map<string,GridTile>):Combatant[]{
 const actor=working.find(c=>c.id===allyId)!;
 if(cannotAct(actor)||actor.defeated||actor.mountedOnId||actor.mountedRiderId||actor.conditions.some(c=>['Grabbed','Restrained','Immobilized','Paralyzed','Prone','Flying'].includes(c.name)))return working;
 const geometry={encounter,tileMap};
 const foes=working.filter(c=>c.side==='enemy'&&!c.defeated);
 const before=creatureDistanceFt(actor,foe);
 const steps=[...computeReachableCells(actor,encounter,tileMap,working,'step')].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);
  const plan=planGroundMovement(working,actor.id,'step',x,y,geometry,cell.path);
  if(plan.route!=='resolver'||!plan.suppressReactions||plan.path.length<2)return [];
  const point={...actor,x,y,zFt:plan.zFt};
  // A deterministic safe retreat is the explicit opt-in policy. Do not
  // move closer to another living enemy or enter a consequential path.
  return creatureDistanceFt(point,foe)>before&&foes.every(enemy=>creatureDistanceFt(point,enemy)>=creatureDistanceFt(actor,enemy))?[plan]:[];
 }).sort((a,b)=>creatureDistanceFt({...actor,x:b.x,y:b.y,zFt:b.zFt},foe)-creatureDistanceFt({...actor,x:a.x,y:a.y,zFt:a.zFt},foe)||a.y-b.y||a.x-b.x);
 return steps[0]?projectGroundMove(working,actor.id,steps[0],geometry):working;
}
