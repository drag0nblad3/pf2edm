import {spendCheckMisfortune} from './rules/combat/attackMisfortune';
import {updateCombatantsWithEnemyIntel} from './rules/combat/enemyDeduction';
import {exposedWeakness} from './rules/spellcasting/spellWeakness';
import {applyCombatConditionGrants} from './rules/integration/combatConditionGrants';
import {combatActionRestrictions} from './rules/integration/combatConditionProjection';
import {canConcentrateWhileRaging} from './playerBarbarianRules';
import {planReinforcement,createReinforcement} from './rules/integration/linkedCombatants';
import type {Combatant,CombatEncounterData,CombatObjective,DegreeOfSuccess,GridTile,SkillKey} from '../types/pf2e';
import {creatureDistanceFt,getEffectiveSkill} from './combatEngine';
import {evaluateDegreeOfSuccess} from './pf2eRules';

/** Encounter secondary objectives, shared by the battle board and the
 * campaign simulator so both apply the same gates, check and reward. */
export const objectiveRequiredSuccesses=(obj:CombatObjective)=>obj.requiredSuccesses??(obj.kind==='morale_surrender'?1:obj.kind==='survive_rounds'?3:obj.kind==='sustain_rounds'?1:2);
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
 if(obj.targetEnemyId&&!combatants.some(c=>c.sourceEnemyId===obj.targetEnemyId&&!c.defeated))return 'Nothing left to study';
 if(obj.oncePerRoundGroup&&actor.objectiveRounds?.[obj.oncePerRoundGroup]===round)return 'Already attempted this round';
 if(obj.maxRound&&round>obj.maxRound)return 'Expired';
 if(actor.actionsRemaining<(obj.actions??1))return 'Not enough actions';
 if(!objectiveInRange(obj,actor))return 'Out of range';
 if(obj.traits?.length&&(!canConcentrateWhileRaging(actor,obj.traits,'objective')||combatActionRestrictions(actor,{id:'objective',traits:obj.traits}).length))return 'Cannot take this action now';
 if(obj.kind==='morale_surrender'&&enemyHpPercent(combatants)>(obj.unlockWhenEnemyHpPctBelow??55))return 'Enemies not yet broken';
}
export interface ObjectiveAttempt {skill:SkillKey;total:number;dc:number;degree:DegreeOfSuccess;gain:number;progress:number;required:number;complete:boolean}
/** The listed skill with the best odds for this hero against its own DC. */
export function objectiveCheck(obj:CombatObjective,actor:Combatant):{skill:SkillKey;modifier:number;dc:number}{
 const skills=obj.skills?.length?obj.skills:(['thievery'] as const);
 return skills.map(skill=>({skill,modifier:getEffectiveSkill(actor,skill),dc:obj.skillDcs?.[skill]??obj.dc??18})).reduce((a,b)=>b.modifier-b.dc>a.modifier-a.dc?b:a);
}
/** The hero uses their best listed skill; a critical success counts twice. An
 * objective to sustain keeps the last round someone succeeded in as its progress. */
export function rollObjective(obj:CombatObjective,actor:Combatant,progress:number,natural:number,round=0):ObjectiveAttempt{
 const {skill,modifier,dc}=objectiveCheck(obj,actor),total=natural+modifier,degree=evaluateDegreeOfSuccess(natural,total,dc);
 if(obj.kind==='sustain_rounds'){
  const held=degree==='success'||degree==='criticalSuccess';
  return {skill,total,dc,degree,gain:held?1:0,progress:held?round:progress,required:1,complete:false};
 }
 const gain=degree==='criticalSuccess'?2:degree==='success'?1:0,required=objectiveRequiredSuccesses(obj),next=progress+gain;
 return {skill,total,dc,degree,gain,progress:next,required,complete:gain>0&&next>=required};
}
/** Pay the action cost, tell the party what a success learned and, on completion,
 * apply the authored tactical reward. */
export function applyObjectiveAttempt(combatants:readonly Combatant[],obj:CombatObjective,actorId:string,complete:boolean,round=0,gain=0):Combatant[]{
 const group=obj.oncePerRoundGroup,studied=gain>0&&obj.targetEnemyId?combatants.find(c=>c.sourceEnemyId===obj.targetEnemyId):undefined;
 const state=studied?updateCombatantsWithEnemyIntel([...combatants],studied.id,intel=>({...intel,noWeaknessesKnown:!studied.weaknesses?.length,
  knownWeaknesses:(studied.weaknesses??[]).map(w=>({type:w.type,value:w.value,exact:true}))})):combatants;
 return state.map(c=>{
  let u=c.id===actorId?{...spendCheckMisfortune(c),actionsRemaining:Math.max(0,c.actionsRemaining-(obj.actions??1)),...(group?{objectiveRounds:{...c.objectiveRounds,[group]:round}}:{})}:c;
  if(complete)u=applyObjectiveReward(u,obj);
  return u;
 });
}
/** As a round ends, each objective nobody sustained during it calls its next
 * reinforcement, who enters at the end of the initiative order. */
export function settleSustainedObjectives(combatants:readonly Combatant[],encounter:CombatEncounterData,round:number,progress:Readonly<Record<string,number>>,tiles:Map<string,GridTile>):{state:Combatant[];lapsed:{objective:CombatObjective;arrival?:Combatant}[]}{
 let state=[...combatants];const lapsed:{objective:CombatObjective;arrival?:Combatant}[]=[];
 if(!state.some(c=>c.side==='enemy'&&!c.defeated))return {state,lapsed};
 for(const objective of encounter.objectives??[]){
  if(objective.kind!=='sustain_rounds'||progress[objective.id]===round)continue;
  const link=planReinforcement(state,encounter,objective,round,tiles);
  if(link)state=createReinforcement(state,link,encounter,tiles);
  lapsed.push({objective,...(link?{arrival:state[state.length-1]}:{})});
 }
 return {state,lapsed};
}
export function applyObjectiveReward(c:Combatant,obj:CombatObjective):Combatant{
 if(c.defeated)return c;
 if(obj.tacticalReward==='expose_spell_weakness'&&c.sourceEnemyId===obj.targetEnemyId){
  const exposed=exposedWeakness(c,obj.id);
  return exposed&&!c.conditions.some(k=>k.sourceId===obj.id)?{...c,conditions:[...c.conditions,exposed]}:c;
 }
 if(obj.tacticalReward==='strip_enemy_resistance'&&c.side==='enemy')return {...c,resistances:[]};
 if(obj.tacticalReward==='enemies_frightened_1'&&c.side==='enemy')return applyCombatConditionGrants(c,[{name:'Frightened',value:1}]);
 if(obj.tacticalReward==='pc_blessed'&&c.side==='pc')return applyCombatConditionGrants(c,[{name:'Blessed'}]);
 if(obj.tacticalReward==='enemy_boss_off_guard'&&c.side==='enemy')return applyCombatConditionGrants(c,[{name:'Off-Guard',durationRounds:2}]);
 return c;
}
