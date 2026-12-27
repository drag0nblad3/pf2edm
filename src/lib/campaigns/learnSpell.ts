import {INSPIRED_MEMORY} from '../rules/integration/skillFeatIds';
import {inspiredMemoryLearns} from '../rules/integration/livingNexus';
import {campaignElapsedSeconds} from './campaignElapsedTime';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {getLevelDC} from '../pf2eRules';
import {earnIncomeDailyGp,resolveEarnIncomeTask} from '../rules/exploration/earnIncome';
import {checkedDie} from '../rules/resolution/checks';
import {dragonArcanaAccess,resolveDragonArcanaSpell} from '../rules/spellcasting/dragonArcana';
import type {CampaignState,CharacterSheet,DowntimeActivityRecord,SkillKey,SpellcasterProfile} from '../../types/pf2e';
import {listCompendiumSpells,normalizeRulesName} from '../pf2eRulesCompendium';
import {resolveSpellEntry} from '../pf2eCompendium';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {challengeModifier,canParticipate} from './challengeChecks';
import {canAttemptSkillAction} from '../rules/exploration/skillActionAccess';
import {mainPreparedBookCaster} from '../rules/spellcasting/preparationAccess';
import {slotRanks,preparesFromFullList} from '../spellcasting';
import {merchantCopper} from './merchantAccounting';
import {learnSpellMaterials,resolveLearnSpell} from '../rules/exploration/learnSpell';
import {skillOutcomeContributions} from '../rules/exploration/skillOutcomeRules';
import {ownsReviewedClassFeat} from '../rules/imports/reviewedClassFeatOwnership';
import {isDniFeat} from '../compendium/contentDni';
import type {DieRoller} from '../rules/resolution/checks';

const skillForTradition:Partial<Record<SpellcasterProfile['tradition'],SkillKey>>={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'};
function book(pc:CharacterSheet){
 // First supported family: native main class prepared book/familiar. Do not
 // grant repertoire slots, restricted spells, or unrelated archetype access.
 if(!['wizard','magus','witch'].includes(pc.className.trim().toLowerCase()))return;
 const caster=mainPreparedBookCaster(pc);
 if(!caster||preparesFromFullList(caster,pc.className))return;
 const skill=skillForTradition[caster.tradition];
 if(!skill||!canAttemptSkillAction(pc,pc.skills?.[skill]?.profRank,2))return;
 const highest=Math.max(0,...slotRanks(caster));
 if(highest<1)return;
 return {caster,skill,highest};
}
export type LearningOption={sourceId:string;name:string;rank:number;priceCopper:number;dc:number};
const shorthandSource='feats:v7Bt6hjmzYnLFLeG';
const retrySeconds=7*86400;
const prodigySource={source:'feats:FCzfh8QHMo7QJpAM',name:'Spellbook Prodigy',className:'wizard',level:1} as const;
function hasShorthand(pc:CharacterSheet,skill:SkillKey){
 const rank=pc.skills?.[skill]?.profRank??0;
 // Spellbook Prodigy explicitly grants this skill feat without its expert
 // prerequisite. Resolve the owned parent as well as ordinary acquisitions:
 // older sheets need not have materialized the child record.
 return !isDniFeat('Magical Shorthand',shorthandSource)&&([4,6,8].includes(rank)&&ownsLowLevelSource(pc,shorthandSource,2,'Skill')||
  skill==='arcana'&&[2,4,6,8].includes(rank)&&ownsReviewedClassFeat({...pc,side:'pc'},prodigySource,true));
}
/** Use the learner's own spent days within the parallel downtime window,
 * not another character's later completion. No wall-clock timestamps. */
function learnerElapsedSeconds(c:CampaignState,pc:CharacterSheet):number|undefined{
 if(c.activeSessionId)return;
 const elapsed=campaignElapsedSeconds(c),budget=getDowntimeBudget(c,pc);
 const session=c.completedSessions.find(r=>r.sessionNumber===budget.sessionNumber);
 if(elapsed===undefined||!budget.sessionNumber||!session?.gameTime||!Number.isSafeInteger(budget.used)||budget.used>session.gameTime.downtimeDays)return;
 const own=elapsed-(session.gameTime.downtimeDays-budget.used)*86400;
 return Number.isSafeInteger(own)&&own>=0?own:undefined;
}
/** Discount work is a distinct Earn Income-style project, not an upgraded
 * Learn a Spell roll. The lodge offers jobs at the learner's level, matching
 * its existing upper task-level policy. */
export function shorthandDiscountTask(pc:CharacterSheet){
 const b=book(pc),rank=b&&pc.skills?.[b.skill]?.profRank;
 if(!b||!hasShorthand(pc,b.skill)||(rank!==2&&rank!==4&&rank!==6&&rank!==8)||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)return;
 return {skill:b.skill,rank,taskLevel:pc.level,dc:getLevelDC(pc.level)};
}
export function shorthandDiscountAffordable(pc:CharacterSheet,priceCopper:number,days:number,balanceCopper:number){
 const task=shorthandDiscountTask(pc);
 return !!task&&Number.isSafeInteger(days)&&days>=1&&Number.isSafeInteger(priceCopper)&&priceCopper>=0&&Number.isSafeInteger(balanceCopper)&&balanceCopper>=0&&
  balanceCopper+Math.round(earnIncomeDailyGp(task.taskLevel,task.rank,'criticalSuccess')*100)*days>=priceCopper;
}
function mayRetry(pc:CharacterSheet,sourceId:string,skill:SkillKey,c?:CampaignState){
 const failedLevel=pc.failedSpellLearning?.[sourceId]??0;
 if(failedLevel<pc.level)return true;
 if(failedLevel!==pc.level||!c||!hasShorthand(pc,skill))return false;
 const failure=pc.failedSpellLearningAtSeconds?.[sourceId],now=learnerElapsedSeconds(c,pc);
 return typeof failure==='number'&&Number.isSafeInteger(failure)&&failure>=0&&now!==undefined&&now>=failure&&now-failure>=retrySeconds;
}
function choicesFor(pc:CharacterSheet,b:NonNullable<ReturnType<typeof book>>,c?:CampaignState):LearningOption[]{
 const known=new Set(b.caster.spells.map(s=>normalizeRulesName(s.name)));
 return listCompendiumSpells(s=>!!s.sourceId?.startsWith('spells:')&&(s.tr.includes(b.caster.tradition)||dragonArcanaAccess(pc,b.caster,s))&&!s.fo&&!s.t.includes('focus')&&(!s.ra||s.ra==='common')&&s.r>=0&&s.r<=Math.min(b.highest,4)&&!known.has(normalizeRulesName(s.n))&&mayRetry(pc,s.sourceId!,b.skill,c))
 .flatMap(s=>{const material=learnSpellMaterials(s.r);return material?[{sourceId:s.sourceId!,name:s.n,rank:s.r,...material}]:[];})
 .sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
}
export function spellLearningChoices(pc:CharacterSheet,c?:CampaignState){const b=book(pc);return b?choicesFor(pc,b,c):[];}
// The existing result and rank-time primitives compose the published feat.
function learningResult(pc:CharacterSheet,skill:SkillKey,rank:number,modifier:number,roll:DieRoller){
 const adjustments=skillOutcomeContributions(pc,'learn-a-spell',skill,pc.skills?.[skill]?.profRank).degreeAdjustments;
 const shorthand=hasShorthand(pc,skill);
 // Both the normal acquisition and the class grant settle through the same
 // degree-adjustment primitive. Never add a second copy of the same rider.
 const contributions=shorthand&&!adjustments.some(a=>a.source===shorthandSource)?[...adjustments,{source:shorthandSource,from:'success' as const,to:'criticalSuccess' as const}]:adjustments;
 return resolveLearnSpell(rank,modifier,roll,contributions,shorthand?10:undefined);
}
export interface LearnSpellPlan {campaignId:string;sessionNumber:number;actorId:string;sourceId:string;expectedUsed:number;natural:number;timestamp:string;discountDays?:number;discountTaskLevel?:number}
function context(c:CampaignState,pcId:string,sourceId:string,discountDays?:number){
 const pc=c.roster.find(p=>p.id===pcId);
 if(c.activeSessionId||!pc||!c.activePartyIds.includes(pcId)||!canParticipate(pc))return;
 const b=book(pc);if(!b)return;
 const option=choicesFor(pc,b,c).find(s=>s.sourceId===sourceId);if(!option)return;
 const budget=getDowntimeBudget(c,pc),balance=merchantCopper(c.treasuryGp??24);
 if(!budget.sessionNumber||budget.remaining<1||balance===undefined)return;
 if(discountDays===undefined?balance<option.priceCopper:discountDays>budget.remaining||!shorthandDiscountAffordable(pc,option.priceCopper,discountDays,balance))return;
 const modifier=challengeModifier(pc,b.skill)+(ownsLowLevelSource(pc,INSPIRED_MEMORY,3,'Skill')&&inspiredMemoryLearns(pc.daily,sourceId,campaignElapsedSeconds(c))?1:0);if(!Number.isSafeInteger(modifier))return;
 const spell=resolveDragonArcanaSpell(pc,b.caster,option.name,option.rank)??resolveSpellEntry(option.name,option.rank,b.caster.tradition,pc.level);
 if(spell.publishedSpellSourceId!==sourceId)return;
 return {pc,b,option,budget,balance,modifier,spell};
}
export function prepareLearnSpell(c:CampaignState,pcId:string,sourceId:string,roll:DieRoller,timestamp:string,discountDays?:number):LearnSpellPlan|undefined{
 const found=context(c,pcId,sourceId,discountDays);if(!found)return;
 const natural=checkedDie(roll,20);
 return {campaignId:c.id,sessionNumber:found.budget.sessionNumber,actorId:pcId,sourceId,expectedUsed:found.budget.used,natural,timestamp,
  ...(discountDays===undefined?{}:{discountDays,discountTaskLevel:found.pc.level})};
}
export function settleLearnSpell(c:CampaignState,plan:LearnSpellPlan):CampaignState{
 if(plan.campaignId!==c.id||!Number.isInteger(plan.natural)||plan.natural<1||plan.natural>20)return c;
 const found=context(c,plan.actorId,plan.sourceId,plan.discountDays);
 if(!found||found.budget.used!==plan.expectedUsed||found.budget.sessionNumber!==plan.sessionNumber)return c;
 const {pc,b,option,budget,balance,modifier,spell}=found;
 if(plan.discountDays!==undefined){
  const task=shorthandDiscountTask(pc);
  if(!task||plan.discountTaskLevel!==task.taskLevel)return c;
  const income=resolveEarnIncomeTask({taskLevel:task.taskLevel,proficiency:task.rank,modifier,dc:task.dc,requestedDays:plan.discountDays,availableDays:budget.remaining},()=>plan.natural);
  const dailyCopper=Math.round(income.dailyGp*100);
  // Stop when the whole price is covered; never mint surplus income.
  const daysSpent=dailyCopper>0?Math.min(income.daysSpent,Math.max(1,Math.ceil(option.priceCopper/dailyCopper))):income.daysSpent;
  const discount=Math.min(option.priceCopper,dailyCopper*daysSpent);
  const cost=option.priceCopper-discount,learned=balance>=cost;
  const id='learn-spell-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used;
  const entry:DowntimeActivityRecord={id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:'Learn a Spell',daysSpent,
   summary:pc.name+' used Magical Shorthand for '+option.name+' ('+daysSpent+'d, '+income.total+' vs DC '+task.dc+', '+income.degree+'). Discount: '+discount/100+' gp. '+(learned?'Learned for '+cost/100+' gp.':'Insufficient remaining funds; no spell learned or materials purchased.')};
  const settled=settleDowntimeActivity(c,entry,budget.used);if(settled===c||!learned)return settled;
  const failedTimes={...pc.failedSpellLearningAtSeconds};delete failedTimes[option.sourceId];
  return {...settled,treasuryGp:(balance-cost)/100,
   roster:settled.roster.map(p=>p.id!==pc.id?p:{...p,failedSpellLearningAtSeconds:failedTimes,spellcasters:p.spellcasters.map(s=>s===b.caster?{...s,spells:[...s.spells,spell]}:s)}),
   downtimeLog:(settled.downtimeLog??[]).map(r=>r.id===id?{...r,goldDeltaGp:-cost/100}:r)};
 }
 if(plan.discountTaskLevel!==undefined)return c;
 const result=learningResult(pc,b.skill,option.rank,modifier,()=>plan.natural);
 const id='learn-spell-'+budget.sessionNumber+'-'+pc.id+'-'+budget.used;
 const summary=pc.name+' studied '+option.name+' ('+(result.minutes<60?result.minutes+' min':result.hours+'h')+'; 1 downtime day): '+result.total+' vs DC '+result.dc+' ('+result.degree+'). '+(result.learned?'Added to known spells.':(hasShorthand(pc,b.skill)?'Retry after seven game days or gaining a level.':'Retry after gaining a level.'))+' Materials: '+result.costCopper/100+' gp.';
 const entry:DowntimeActivityRecord={id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:'Learn a Spell',daysSpent:1,summary};
 const settled=settleDowntimeActivity(c,entry,budget.used);if(settled===c)return c;
 const advanced=settled.roster.find(p=>p.id===pc.id);
 const failedAt=advanced&&hasShorthand(pc,b.skill)?learnerElapsedSeconds(settled,advanced):undefined;
 const failedTimes={...pc.failedSpellLearningAtSeconds};
 delete failedTimes[option.sourceId];
 if(!result.learned&&failedAt!==undefined)failedTimes[option.sourceId]=failedAt;
 return {...settled,treasuryGp:(balance-result.costCopper)/100,
  roster:settled.roster.map(p=>p.id!==pc.id?p:result.learned?{...p,failedSpellLearningAtSeconds:failedTimes,spellcasters:p.spellcasters.map(s=>s===b.caster?{...s,spells:[...s.spells,spell]}:s)}:{...p,failedSpellLearning:{...p.failedSpellLearning,[option.sourceId]:pc.level},failedSpellLearningAtSeconds:failedTimes}),
  downtimeLog:(settled.downtimeLog??[]).map(r=>r.id===id?{...r,goldDeltaGp:-result.costCopper/100}:r)};
}
