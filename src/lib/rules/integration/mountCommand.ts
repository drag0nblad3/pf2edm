import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {ridingFeat} from './mountedCombat';
import type {Combatant} from '../../../types/pf2e';
import {getEffectiveSave,getEffectiveSkill} from '../combat/statistics';
import {evaluateCheckDegree} from '../resolution/checks';
export const panicSource='mount:panic';
export function panic(c:Combatant):Combatant{
 return {...c,conditions:[...c.conditions.filter(k=>k.sourceId!==panicSource),
  {name:'Frightened',value:4,sourceId:panicSource},{name:'Fleeing',sourceId:panicSource}]};
}
export function trainedRider(owner:Combatant,mount:Combatant){
 return mount.mountedRiderId===owner.id&&owner.mountedOnId===mount.id&&ridingFeat(owner,'Ride');
}
export function commandAnimal(owner:Combatant,m:Combatant,die:unknown,gallop=false):Combatant{
 const ride=trainedRider(owner,m);
 if(typeof die!=='number'||!Number.isInteger(die)||(ride?die!==0:die<1||die>20))throw Error('Invalid animal command roll');
 const rolled=ride?'success':evaluateCheckDegree(die,die+getEffectiveSkill(owner,'nature'),10+getEffectiveSave(m,'will'));
 const result=!ride&&(effectiveCombatSkillRank(owner,'nature')??0)>=6&&ownedArchetypeGrant(owner,'insistentCommand')?ownedSkillDegree(owner,'nature','command-an-animal',rolled,rolled,m):rolled;
 const ok=result==='success'||result==='criticalSuccess';
 return {...m,chargeStrides:false,barrelsThroughIds:undefined,galloping:ok&&gallop,actionsRemaining:ok?(gallop?2:1):0,commandedThisTurn:ok,commandOutcome:result,
  conditions:ok?m.conditions.filter(k=>k.name!=='Fleeing'||k.sourceId!==panicSource):m.conditions};
}
