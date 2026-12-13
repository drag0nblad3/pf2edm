import type {Combatant,ConditionInstance,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {effectiveCombatSkillRank,combatTemporaryLores} from './temporaryMutagenSkills';
import type {NumericModifier} from '../resolution/modifiers';
import type {AbilityClock} from './abilityResources';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const puzzle={feat:'Puzzle Solver',sourceId:'feats:0Cc2oFLuwQ6DCQCu',trait:'minotaur'};
const kin={feat:'Kin Hunter',sourceId:'feats:AO3qHCGDU552NEIj',trait:'yaoguai'};
function owns(actor:Combatant,row:typeof puzzle){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
 matchesAncestryFeat([row.trait],actor.playerAncestry,actor.playerHeritage)&&
 (ownedFixedAncestrySource(actor.feats??[],actor.level,row,revision)?.level??0)>=5;
}
/** Read a subject-bound next-check benefit without consuming it during preview.
 * Only an actual individual target matches; creature names are never keys. */
export function recallSubjectCheckModifiers(actor:Combatant,targetId:string):NumericModifier[]{
 if(!targetId||!owns(actor,puzzle))return [];
 const grant=actor.conditions.find(c=>c.name==='Puzzle Solver'&&c.sourceId===actor.id&&c.vsId===targetId&&[1,2].includes(c.value??0));
 return grant?[{source:puzzle.sourceId,type:'circumstance',value:grant.value!}]:[];
}
function rankFor(actor:Combatant,id:string){
 const key=id.replace(/^assurance:/,'');
 if(key.startsWith('skill:'))return effectiveCombatSkillRank(actor,key.slice(6) as SkillKey);
 const lores=combatTemporaryLores(actor).filter(l=>key==='lore:'+l.name);
 return lores.length===1?lores[0].profRank:undefined;
}
/** Called only after a real settled Recall Knowledge check, including a
 * failed check. Consume an earlier matching reward before granting another.
 * Hourly use requires the authoritative game-time clock, not wall time. */
export function settleAncestryRecallRewards(actor:Combatant,target:Combatant,optionId:string,degree:DegreeOfSuccess|undefined,clock:AbilityClock|undefined):Combatant{
 if(!degree||!target.id||!optionId)return actor;
 let conditions=actor.conditions;
 if(recallSubjectCheckModifiers(actor,target.id).length)conditions=conditions.filter(c=>!(c.name==='Puzzle Solver'&&c.sourceId===actor.id&&c.vsId===target.id));
 let daily=actor.daily;
 const now=clock?.nowSeconds,ready=daily?.actionReadyAt?.[puzzle.sourceId]??0;
 if(owns(actor,puzzle)&&Number.isSafeInteger(now)&&now!>=0&&Number.isSafeInteger(ready)&&ready>=0&&now!>=ready){
  const grant:ConditionInstance={name:'Puzzle Solver',sourceId:actor.id,vsId:target.id,value:(rankFor(actor,optionId)??0)>=6?2:1};
  conditions=[...conditions.filter(c=>!(c.name==='Puzzle Solver'&&c.sourceId===actor.id)),grant];
  daily={...daily,actionReadyAt:{...daily?.actionReadyAt,[puzzle.sourceId]:now!+3600}};
 }
 const skill=optionId.replace(/^assurance:/,'').toLowerCase();
 if(owns(actor,kin)&&['success','criticalSuccess'].includes(degree)&&['skill:occultism','lore:yaoguai lore'].includes(skill)&&target.recallCreatureId){
  const grant:ConditionInstance={name:'Kin Hunter',sourceId:actor.id,applicationId:target.recallCreatureId,durationRounds:10,expiresAt:'start',expiresOnId:actor.id};
  conditions=[...conditions.filter(c=>!(c.name==='Kin Hunter'&&c.sourceId===actor.id&&c.applicationId===target.recallCreatureId)),grant];
 }
 return conditions===actor.conditions&&daily===actor.daily?actor:{...actor,conditions,daily};
}
/** Source identity is the exact published creature type, not shared traits.
 * A live grant supplies both damage and saves; source-less saves get neither. */
function kinHunterActive(actor:Combatant,origin:Pick<Combatant,'recallCreatureId'>|undefined){
 return !!origin?.recallCreatureId&&owns(actor,kin)&&actor.conditions.some(c=>c.name==='Kin Hunter'&&c.sourceId===actor.id&&c.applicationId===origin.recallCreatureId&&c.expiresOnId===actor.id&&c.expiresAt==='start'&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=10);
}
export function kinHunterSaveModifiers(actor:Combatant,origin:Pick<Combatant,'recallCreatureId'>|undefined):NumericModifier[]{
 return kinHunterActive(actor,origin)?[{source:kin.sourceId,type:'circumstance',value:1}]:[];
}
/** Same exact published creature type, not broad traits, for Kin Hunter. */
export function kinHunterDamageModifiers(actor:Combatant,target:Combatant,weaponDice:number):NumericModifier[]{
 if(!Number.isSafeInteger(weaponDice)||weaponDice<1)return [];
 return kinHunterActive(actor,target)?
 [{source:kin.sourceId,type:'circumstance',value:weaponDice}]:[];
}
