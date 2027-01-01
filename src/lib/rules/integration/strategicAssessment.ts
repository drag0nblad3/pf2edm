import type {Combatant,EnemyKnowledge,SaveKey} from '../../../types/pf2e';
import type {StateChange,RuleSource} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {getEnemyKnowledge,updateCombatantsWithEnemyIntel} from '../combat/enemyDeduction';

/** Strategic Assessment (PC2 investigator L4, feats:IvgLDtXmZwzbVJj1): the
 * first time a Strike using the Devise a Stratagem roll hits a creature, you
 * learn one applicable fact: its highest weakness, highest resistance, lowest
 * save, or one immunity. The GM may choose at random; here one die picks the
 * fact among the applicable ones, so the result replays from the receipt. */
export const STRATEGIC_ASSESSMENT='feats:IvgLDtXmZwzbVJj1';
export const STRATEGIC_ASSESSMENT_CHANGE='strike.strategic-assessment';
const source:RuleSource={id:STRATEGIC_ASSESSMENT,kind:'feat',name:'Strategic Assessment'};
export type AssessmentFact={kind:'weakness'|'resistance';type:string;value:number}|{kind:'lowest-save';save:SaveKey}|{kind:'immunity';type:string};
export const ownsStrategicAssessment=(a:Combatant)=>acquiredClassFeat(a,'investigator','strategic assessment',4);
const highest=(rows:readonly {type:string;value:number}[]|undefined)=>[...rows??[]].sort((a,b)=>b.value-a.value||a.type.localeCompare(b.type))[0];
/** Applicable facts in a fixed order (weakness, resistance, lowest save, then each immunity). */
export function assessmentFacts(target:Combatant):AssessmentFact[]{
 const facts:AssessmentFact[]=[];
 const w=highest(target.weaknesses),r=highest(target.resistances);
 if(w)facts.push({kind:'weakness',type:w.type,value:w.value});
 if(r)facts.push({kind:'resistance',type:r.type,value:r.value});
 const saves=(['fortitude','reflex','will'] as const).filter(s=>Number.isSafeInteger(target.saves?.[s]));
 if(saves.length===3)facts.push({kind:'lowest-save',save:[...saves].sort((a,b)=>target.saves![a]-target.saves![b])[0]});
 for(const type of [...new Set(target.immunities??[])].sort())facts.push({kind:'immunity',type});
 return facts;
}
/** Record exact facts a character has learned about a creature. */
export function applyAssessmentFacts(intel:EnemyKnowledge,facts:readonly AssessmentFact[]):EnemyKnowledge{
 return facts.reduce<EnemyKnowledge>((next,fact)=>{
  if(fact.kind==='weakness')return {...next,knownWeaknesses:[...next.knownWeaknesses.filter(k=>k.type!==fact.type),{type:fact.type,value:fact.value,exact:true}]};
  if(fact.kind==='resistance')return {...next,knownResistances:[...next.knownResistances.filter(k=>k.type!==fact.type),{type:fact.type,value:fact.value,exact:true}]};
  if(fact.kind==='lowest-save')return {...next,knownLowestSave:fact.save};
  return {...next,knownImmunities:[...new Set([...next.knownImmunities,fact.type])]};
 },intel);
}
/** A random index, with no die rolled when there is nothing to choose between. */
export const anyOf=(count:number,roll:(sides:number)=>number)=>count>1?roll(count)-1:0;
const assessed=(target:Combatant,investigatorId:string)=>!!getEnemyKnowledge(target).strategicAssessmentByIds?.includes(investigatorId);
/** The change for this hit, or none (not owned, already assessed, nothing applicable). */
export function planStrategicAssessment(id:string,attacker:Combatant,target:Combatant,roll:(sides:number)=>number):StateChange|undefined{
 if(attacker.side!=='pc'||target.side!=='enemy'||!ownsStrategicAssessment(attacker)||assessed(target,attacker.id))return;
 const facts=assessmentFacts(target);
 if(!facts.length)return;
 const fact=facts[anyOf(facts.length,roll)];
 return {id,type:STRATEGIC_ASSESSMENT_CHANGE,entityId:attacker.id,source,data:{targetId:target.id,fact:fact as unknown as StateChange['data'][string]}};
}
export function applyStrategicAssessment(state:Combatant[],change:StateChange):Combatant[]{
 const attacker=state.find(c=>c.id===change.entityId),targetId=change.data.targetId,target=state.find(c=>c.id===targetId);
 const fact=change.data.fact as unknown as AssessmentFact;
 if(!attacker||!target||change.source.id!==STRATEGIC_ASSESSMENT||!ownsStrategicAssessment(attacker)||assessed(target,attacker.id)||
  !assessmentFacts(target).some(f=>JSON.stringify(f)===JSON.stringify(fact)))throw Error('Invalid Strategic Assessment receipt');
 return updateCombatantsWithEnemyIntel(state,target.id,intel=>applyAssessmentFacts(intel,[fact]),
  intel=>({...intel,strategicAssessmentByIds:[...intel.strategicAssessmentByIds??[],attacker.id]}));
}
