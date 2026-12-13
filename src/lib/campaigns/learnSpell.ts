import {dragonArcanaAccess} from '../rules/spellcasting/dragonArcana';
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
function choicesFor(pc:CharacterSheet,b:NonNullable<ReturnType<typeof book>>):LearningOption[]{
 const known=new Set(b.caster.spells.map(s=>normalizeRulesName(s.name)));
 return listCompendiumSpells(s=>s.rm===1&&!!s.sourceId?.startsWith('spells:')&&(s.tr.includes(b.caster.tradition)||dragonArcanaAccess(pc,b.caster,s))&&!s.fo&&!s.t.includes('focus')&&(!s.ra||s.ra==='common')&&s.r>=0&&s.r<=Math.min(b.highest,4)&&!known.has(normalizeRulesName(s.n))&&(pc.failedSpellLearning?.[s.sourceId!]??0)<pc.level)
 .flatMap(s=>{const material=learnSpellMaterials(s.r);return material?[{sourceId:s.sourceId!,name:s.n,rank:s.r,...material}]:[];})
 .sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
}
export function spellLearningChoices(pc:CharacterSheet){const b=book(pc);return b?choicesFor(pc,b):[];}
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
 const option=choicesFor(pc,b).find(s=>s.sourceId===sourceId);if(!option)return;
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
 const summary=pc.name+' studied '+option.name+' ('+(result.minutes<60?result.minutes+' min':result.hours+'h')+'; 1 downtime day): '+result.total+' vs DC '+result.dc+' ('+result.degree+'). '+(result.learned?'Added to known spells.':'Retry after gaining a level.')+' Materials: '+result.costCopper/100+' gp.';
 const entry:DowntimeActivityRecord={id,timestamp:plan.timestamp,afterSessionNumber:budget.sessionNumber,characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:'Learn a Spell',daysSpent:1,summary};
 const settled=settleDowntimeActivity(c,entry,budget.used);if(settled===c)return c;
 return {...settled,treasuryGp:(balance-result.costCopper)/100,
  roster:settled.roster.map(p=>p.id!==pc.id?p:result.learned?{...p,spellcasters:p.spellcasters.map(s=>s===b.caster?{...s,spells:[...s.spells,spell]}:s)}:{...p,failedSpellLearning:{...p.failedSpellLearning,[option.sourceId]:pc.level}}),
  downtimeLog:(settled.downtimeLog??[]).map(r=>r.id===id?{...r,goldDeltaGp:-result.costCopper/100}:r)};
}
