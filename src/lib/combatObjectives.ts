import {applyCombatConditionGrants} from './rules/integration/combatConditionGrants';
import type {Combatant,CombatObjective,DegreeOfSuccess,SkillKey} from '../types/pf2e';
import {creatureDistanceFt,getEffectiveSkill} from './combatEngine';
import {evaluateDegreeOfSuccess} from './pf2eRules';

/** Encounter secondary objectives, shared by the battle board and the
 * campaign simulator so both apply the same gates, check and reward. */
export const objectiveRequiredSuccesses=(obj:CombatObjective)=>obj.requiredSuccesses??(obj.kind==='morale_surrender'?1:obj.kind==='survive_rounds'?3:2);
export function enemyHpPercent(combatants:readonly Combatant[]){
 const max=combatants.filter(c=>c.side==='enemy').reduce((s,e)=>s+e.maxHp,0);
 const cur=combatants.filter(c=>c.side==='enemy'&&!c.defeated).reduce((s,e)=>s+Math.max(0,e.currentHp),0);
 return max>0?Math.round(cur/max*100):100;
}
export function objectiveInRange(obj:CombatObjective,actor:Combatant|undefined){
 return typeof obj.x!=='number'||typeof obj.y!=='number'||!!actor&&creatureDistanceFt(actor,{x:obj.x,y:obj.y,zFt:0})<=(obj.rangeFt??10);
}
/** Why the active hero cannot attempt this objective now, if anything. */
export function objectiveAttemptIssue(obj:CombatObjective,actor:Combatant|undefined,combatants:readonly Combatant[],round:number,completed:readonly string[]):string|undefined{
 if(!actor||actor.side!=='pc'||actor.defeated)return 'Not a hero\'s turn';
 if(completed.includes(obj.id))return 'Already complete';
 if(obj.kind==='survive_rounds')return 'Completes by surviving';
 if(obj.maxRound&&round>obj.maxRound)return 'Expired';
 if(actor.actionsRemaining<(obj.actions??1))return 'Not enough actions';
 if(!objectiveInRange(obj,actor))return 'Out of range';
 if(obj.kind==='morale_surrender'&&enemyHpPercent(combatants)>(obj.unlockWhenEnemyHpPctBelow??55))return 'Enemies not yet broken';
}
export interface ObjectiveAttempt {skill:SkillKey;total:number;dc:number;degree:DegreeOfSuccess;gain:number;progress:number;required:number;complete:boolean}
/** The hero uses their best listed skill; a critical success counts twice. */
export function rollObjective(obj:CombatObjective,actor:Combatant,progress:number,natural:number):ObjectiveAttempt{
 const skills=obj.skills?.length?obj.skills:(['thievery'] as const);
 let skill=skills[0],best=-99;
 for(const sk of skills){const m=getEffectiveSkill(actor,sk);if(m>best){best=m;skill=sk;}}
 const dc=obj.dc??18,total=natural+best,degree=evaluateDegreeOfSuccess(natural,total,dc);
 const gain=degree==='criticalSuccess'?2:degree==='success'?1:0,required=objectiveRequiredSuccesses(obj),next=progress+gain;
 return {skill,total,dc,degree,gain,progress:next,required,complete:gain>0&&next>=required};
}
/** Pay the action cost and, on completion, apply the authored tactical reward. */
export function applyObjectiveAttempt(combatants:readonly Combatant[],obj:CombatObjective,actorId:string,complete:boolean):Combatant[]{
 return combatants.map(c=>{
  let u=c.id===actorId?{...c,actionsRemaining:Math.max(0,c.actionsRemaining-(obj.actions??1))}:c;
  if(complete)u=applyObjectiveReward(u,obj);
  return u;
 });
}
export function applyObjectiveReward(c:Combatant,obj:CombatObjective):Combatant{
 if(c.defeated)return c;
 if(obj.tacticalReward==='strip_enemy_resistance'&&c.side==='enemy')return {...c,resistances:[]};
 if(obj.tacticalReward==='enemies_frightened_1'&&c.side==='enemy')return applyCombatConditionGrants(c,[{name:'Frightened',value:1}]);
 if(obj.tacticalReward==='pc_blessed'&&c.side==='pc')return applyCombatConditionGrants(c,[{name:'Blessed'}]);
 if(obj.tacticalReward==='enemy_boss_off_guard'&&c.side==='enemy')return applyCombatConditionGrants(c,[{name:'Off-Guard',durationRounds:2}]);
 return c;
}
