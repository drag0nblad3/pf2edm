import {campaignElapsedSeconds} from './campaignElapsedTime';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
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
import {rankedActivityTime} from '../rules/exploration/skillActivityTime';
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
function hasShorthand(pc:CharacterSheet,skill:SkillKey){
 return (pc.skills?.[skill]?.profRank??0)>=4&&ownsLowLevelSource(pc,shorthandSource,2,'Skill');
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
function mayRetry(pc:CharacterSheet,sourceId:string,skill:SkillKey,c?:CampaignState){
 const failedLevel=pc.failedSpellLearning?.[sourceId]??0;
 if(failedLevel<pc.level)return true;
 if(failedLevel!==pc.level||!c||!hasShorthand(pc,skill))return false;
 const failure=pc.failedSpellLearningAtSeconds?.[sourceId],now=learnerElapsedSeconds(c,pc);
 return typeof failure==='number'&&Number.isSafeInteger(failure)&&failure>=0&&now!==undefined&&now>=failure&&now-failure>=retrySeconds;
}
function choicesFor(pc:CharacterSheet,b:NonNullable<ReturnType<typeof book>>,c?:CampaignState):LearningOption[]{
 const known=new Set(b.caster.spells.map(s=>normalizeRulesName(s.name)));
 return listCompendiumSpells(s=>s.rm===1&&!!s.sourceId?.startsWith('spells:')&&s.tr.includes(b.caster.tradition)&&!s.fo&&!s.t.includes('focus')&&(!s.ra||s.ra==='common')&&s.r>=0&&s.r<=Math.min(b.highest,4)&&!known.has(normalizeRulesName(s.n))&&mayRetry(pc,s.sourceId!,b.skill,c))
 .flatMap(s=>{const material=learnSpellMaterials(s.r);return material?[{sourceId:s.sourceId!,name:s.n,rank:s.r,...material}]:[];})
 .sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
}
export function spellLearningChoices(pc:CharacterSheet,c?:CampaignState){const b=book(pc);return b?choicesFor(pc,b,c):[];}
// The existing result and rank-time primitives compose the published feat.
const shorthandTime={source:'feats:v7Bt6hjmzYnLFLeG',skills:['arcana','nature','occultism','religion'],minutesByRank:{2:10,4:10,6:10,8:10}} as const;
function learningResult(pc:CharacterSheet,skill:SkillKey,rank:number,modifier:number,roll:DieRoller){
 const adjustments=skillOutcomeContributions(pc,'learn-a-spell',skill,pc.skills?.[skill]?.profRank).degreeAdjustments;
 const minutes=adjustments.length?rankedActivityTime(pc,skill,shorthandTime):undefined;
 return resolveLearnSpell(rank,modifier,roll,adjustments,minutes);
}
export interface LearnSpellPlan {campaignId:string;sessionNumber:number;actorId:string;sourceId:string;expectedUsed:number;natural:number;timestamp:string}
function context(c:CampaignState,pcId:string,sourceId:string){
 const pc=c.roster.find(p=>p.id===pcId);
 if(c.activeSessionId||!pc||!c.activePartyIds.includes(pcId)||!canParticipate(pc))return;
 const b=book(pc);if(!b)return;
 const option=choicesFor(pc,b,c).find(s=>s.sourceId===sourceId);if(!option)return;
 const budget=getDowntimeBudget(c,pc),balance=merchantCopper(c.treasuryGp??24);
 if(!budget.sessionNumber||budget.remaining<1||balance===undefined||balance<option.priceCopper)return;
 const modifier=challengeModifier(pc,b.skill);if(!Number.isSafeInteger(modifier))return;
 const spell=resolveSpellEntry(option.name,option.rank,b.caster.tradition,pc.level);
 if(spell.publishedSpellSourceId!==sourceId)return;
 return {pc,b,option,budget,balance,modifier,spell};
}
export function prepareLearnSpell(c:CampaignState,pcId:string,sourceId:string,roll:DieRoller,timestamp:string):LearnSpellPlan|undefined{
 const found=context(c,pcId,sourceId);if(!found)return;
 const result=learningResult(found.pc,found.b.skill,found.option.rank,found.modifier,roll);
 return {campaignId:c.id,sessionNumber:found.budget.sessionNumber,actorId:pcId,sourceId,expectedUsed:found.budget.used,natural:result.natural,timestamp};
}
export function settleLearnSpell(c:CampaignState,plan:LearnSpellPlan):CampaignState{
 if(plan.campaignId!==c.id||!Number.isInteger(plan.natural)||plan.natural<1||plan.natural>20)return c;
 const found=context(c,plan.actorId,plan.sourceId);
 if(!found||found.budget.used!==plan.expectedUsed||found.budget.sessionNumber!==plan.sessionNumber)return c;
 const {pc,b,option,budget,balance,modifier,spell}=found;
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
