import type {Combatant} from '../../../types/pf2e';
import {counteract,validCounteractTarget,type CounteractTarget} from '../effects/counteract';
import {removeCompiledEffect} from '../effects/compiledEffects';
import {settleCombatConditionList} from './combatConditionGrants';
import {reconcileCompiledSustainTemporaryHp} from './compiledSustainTemporaryHp';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';

// Native primitive applications encode the root cast separately from the leaf.
function applicationRoot(id:string){try{const parsed=JSON.parse(id);if(Array.isArray(parsed)&&typeof parsed[0]==='string')return parsed[0];}catch{}return id;}
type Candidate={kind:'compiled'|'condition';id:string;ownerId:string;target:CounteractTarget};
/** Ordinary self-contained spell applications only. Never infer missing rank/DC
 * from source level or remove all effects of a particular spell name. */
export function spellCounteractCandidates(actor:Combatant):Candidate[]{
 const groups:Candidate[]=[];
 for(const g of actor.compiledEffects?.groups??[]){
  if(!g.auraParent&&g.sourceId.startsWith('spells:')&&validCounteractTarget(g.counteractTarget)&&g.counteractTarget.kind==='spell'&&g.members.every(m=>m.kind==='modifier'||m.kind==='damage-defense'))
   groups.push({kind:'compiled',id:g.id,ownerId:g.ownerId,target:g.counteractTarget});
 }
 for(const c of actor.conditions){
  if(!c.sourceId||!c.applicationId||!validCounteractTarget(c.counteractTarget)||c.counteractTarget.kind!=='spell'||!c.durationRounds||!c.expiresOnId||
   !['Quickened','Magic Shield','Slowed','Clumsy','Enfeebled','Sickened','Stupefied','Frightened','Immobilized','Escape-bound Speed Penalty','Dazzled','Blinded','Deafened','Off-Guard','Fatigued'].includes(c.name))continue;
  const root=applicationRoot(c.applicationId);
  const members=actor.conditions.filter(m=>m.sourceId===c.sourceId&&m.applicationId&&applicationRoot(m.applicationId)===root);
  if(actor.compiledEffects?.groups.some(g=>g.ownerId===c.sourceId&&applicationRoot(g.id)===root))continue;
  if(members.length!==1||c.sustainClock||c.conditionFloor||c.expiresWhileCondition||c.expiresWithCondition||c.sizeChange||c.affliction||c.afflictionGrant)continue;
  groups.push({kind:'condition',id:c.applicationId,ownerId:c.sourceId,target:c.counteractTarget});
 }
 return groups;
}
/** Select one actual effect, strongest rank first; stable order resolves ties.
 * AI and ordinary single-target casting use the same bounded selection. */
export function selectSpellCounteract(actor:Combatant){return spellCounteractCandidates(actor).sort((a,b)=>(b.target.kind==='spell'?b.target.rank:0)-(a.target.kind==='spell'?a.target.rank:0)||a.id.localeCompare(b.id))[0];}
export function settleSpellCounteract(actor:Combatant,candidate:Candidate,rank:number,modifier:number,natural:number):Combatant{
 if(!Number.isSafeInteger(natural)||natural<1||natural>20)throw Error('Invalid counteract die');
 if(!counteract(rank,candidate.target,evaluateDegreeOfSuccess(natural,natural+modifier,candidate.target.dc)).counteracted)return actor;
 if(candidate.kind==='compiled'&&actor.compiledEffects){
  const effects=removeCompiledEffect(actor.compiledEffects,candidate.id,candidate.ownerId).state;
  return reconcileCompiledSustainTemporaryHp({...actor,compiledEffects:effects.groups.length?effects:undefined});
 }
 const removedQuickened=actor.conditions.some(c=>c.applicationId===candidate.id&&c.sourceId===candidate.ownerId&&c.name==='Quickened');
 const next=settleCombatConditionList(actor,actor.conditions.filter(c=>c.applicationId!==candidate.id||c.sourceId!==candidate.ownerId));
 return removedQuickened&&!next.conditions.some(c=>c.name==='Quickened')?{...next,quickenedAction:false}:next;
}
