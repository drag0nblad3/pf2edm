import {freeArchetypeRule,type FreeArchetypeRule} from '../rules/core/campaignArchetypePolicy';
import type {CampaignState,CharacterSheet,DowntimeActivityRecord,ImportedFeat,SkillKey,ProficiencyRank} from '../../types/pf2e';
import {advancementFeatSlots,advancementSlotLabel,advancementFeatCandidates,validateAdvancementFeat,featNeedsSelection} from '../advancementFeatChoices';
import {lookupCompendiumFeat,lookupArchivedFeatMechanics,normalizeRulesName,type CompendiumFeat} from '../pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter,featKind} from '../rulesFilter';
import {classifyImportedFeat} from '../pf2eCompendium';
import {ownedMaximumHpDelta} from '../rules/imports/ownedVitalityRuntime';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {canParticipate} from './challengeChecks';
import {ALL_SKILLS} from '../pf2eRules';
import links from '../../data/compendium/feats-source-links.json';

export const RETRAIN_SKILL_FEAT_DAYS=7;
const checkOnly=new Set(['Note','AdjustDegreeOfSuccess','RollOption']);
/** Only source-reviewed, ordinary skill feats with simple proficiency prerequisites
 * and no permanent acquisition writes/choices are in the initial retraining family.
 * Earlier slots require an independently recorded, contiguous native skill
 * progression ledger rather than today's proficiency projected backward. */
function ordinarySkillFeat(f:CompendiumFeat|null|undefined):f is CompendiumFeat{
 if(!f||f.ra&&f.ra!=='common'||!f.sourceId||featKind(f)!=='skill'||featNeedsSelection(f)||
   !/^(trained|expert|master|legendary) in (acrobatics|arcana|athletics|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery)$/i.test(f.pre??''))return false;
 const archive=lookupArchivedFeatMechanics(f.sourceId);
 return !!archive&&archive.name===f.n&&Array.isArray(archive.system.rules)&&archive.system.rules.every(r=>r&&typeof r==='object'&&checkOnly.has(String(r.key)));
}
function dependencyFree(pc:CharacterSheet,old:ImportedFeat,stripped:CharacterSheet){
 if((pc.specials??[]).some(s=>normalizeRulesName(s).includes(normalizeRulesName(old.name))))return false;
 for(const f of stripped.feats){
  // Evaluate each remaining acquisition's prerequisites without treating the
  // acquisition itself as an already-owned duplicate.
  const before=contextFromCharacter({...pc,feats:pc.feats.filter(v=>v!==f)});
  const after=contextFromCharacter({...stripped,feats:stripped.feats.filter(v=>v!==f)});
  const published=lookupCompendiumFeat(f.name);
  if((f.prerequisites??published?.pre??'').toLowerCase().includes(old.name.toLowerCase()))return false;
  if(published&&checkFeatEligibility(published,before,{slotLevel:f.level}).status==='ok'&&checkFeatEligibility(published,after,{slotLevel:f.level}).status!=='ok')return false;
  if(f.publishedFeatSourceId&&lookupArchivedFeatMechanics(f.publishedFeatSourceId)?.sourceReferences?.some(r=>r.includes(old.publishedFeatSourceId!.split(':')[1])))return false;
 }
 return ownedMaximumHpDelta(pc,stripped,true)===0;
}
/** Only simple single-skill prerequisites are admitted by ordinarySkillFeat,
 * so reverse exact recorded skill deltas, not attributes or other statistics.
 * Historical projections are selection-only, never committed to the roster. */
export function historicalSkillFeatProjection(pc:CharacterSheet,level:number):CharacterSheet|undefined{
 if(!Number.isInteger(level)||level<2||level>pc.level)return;
 if(level===pc.level)return pc;
 const skills={...pc.skills};
 for(let at=pc.level;at>level;at--){
  const rows=(pc.levelHistory??[]).filter(r=>r.level===at),row=rows[0];
  if(rows.length!==1||!['level-up','iconic-plan'].includes(row.source))return;
  const seen=new Set<SkillKey>();
  for(const increase of row.skillIncreases??[]){
   const skill=ALL_SKILLS.find(s=>s.key===increase.skill.trim().toLowerCase()||s.label.toLowerCase()===increase.skill.trim().toLowerCase())?.key;
   if(!skill)continue; // Lore is not an admitted ordinary prerequisite.
   if(seen.has(skill)||increase.fromRank===undefined||![0,2,4,6,8].includes(increase.fromRank)||
    ![2,4,6,8].includes(increase.toRank)||increase.fromRank>=increase.toRank||skills[skill]?.profRank!==increase.toRank)return;
   seen.add(skill);
   const prior=increase.fromRank;
   skills[skill]={...skills[skill],profRank:prior,modifier:skills[skill].modifier-(increase.toRank-prior)};
  }
 }
 // A level-2 character cannot have acquired expert skill ranks ordinarily;
 // use the historical cap as a conservative cross-check, not inferred rank.
 const cap:ProficiencyRank=level>=15?8:level>=7?6:level>=3?4:2;
 if(Object.values(skills).some(s=>s.profRank>cap))return;
 return {...pc,level,skills,feats:pc.feats.filter(f=>f.level<=level)};
}
function removal(pc:CharacterSheet,oldId:string,freeArchetype:FreeArchetypeRule){
 if(pc.levelAdvancementDraft)return;
 const matches=pc.feats.filter(f=>f.id===oldId);
 const old=matches.length===1?matches[0]:undefined;
 if(!old||old.category!=='Skill'||old.level<2||old.level>pc.level||old.extra||old.dailyChoice||old.customRule||!old.publishedFeatSourceId||!old.slot)return;
 const published=lookupCompendiumFeat(old.name);
 if(!ordinarySkillFeat(published)||published.sourceId!==old.publishedFeatSourceId||old.sourceLink&&(old.sourceLink.documentId!==published.sourceId||old.sourceLink.revision!==links.revision))return;
 const slots=advancementFeatSlots(pc.className,old.level,freeArchetype);
 const slotIndex=slots?.findIndex((slot,i)=>advancementSlotLabel(old.level,i,slot)===old.slot&&['skill','general'].includes(slot.kind))??-1;
 if(slotIndex<0||pc.feats.filter(f=>f.slot===old.slot).length!==1)return;
 const stripped={...pc,feats:pc.feats.filter(f=>f.id!==oldId)};
 if(!dependencyFree(pc,old,stripped))return;
 const historical=historicalSkillFeatProjection(stripped,old.level);
 if(!historical)return;
 return {old,slotIndex,stripped,historical};
}
export interface RetrainingChoice{oldId:string;oldName:string;replacements:{sourceId:string;name:string}[]}
export function skillRetrainingChoices(pc:CharacterSheet,freeArchetype:FreeArchetypeRule=false):RetrainingChoice[]{
 return pc.feats.flatMap(old=>{
  const r=removal(pc,old.id,freeArchetype);if(!r)return [];
  const replacements=advancementFeatCandidates(r.historical,r.slotIndex,undefined,freeArchetype)
    .filter(c=>c.status==='eligible'&&ordinarySkillFeat(c.feat)&&c.feat.sourceId!==old.publishedFeatSourceId&&
      !r.stripped.feats.some(f=>normalizeRulesName(f.name)===normalizeRulesName(c.feat.n))&&
      checkFeatEligibility(c.feat,contextFromCharacter(r.stripped),{slotLevel:r.old.level}).status==='ok')
    .map(c=>({sourceId:c.feat.sourceId!,name:c.feat.n}));
  return replacements.length?[{oldId:old.id,oldName:old.name,replacements}]:[];
 });
}
export interface SkillRetrainingPlan{campaignId:string;actorId:string;sessionNumber:number;expectedUsed:number;oldId:string;sourceId:string;timestamp:string}
function context(c:CampaignState,actorId:string,oldId:string,sourceId:string){
 const pc=c.roster.find(p=>p.id===actorId),free=freeArchetypeRule(c.variantRules);
 if(c.activeSessionId||!pc||!c.activePartyIds.includes(actorId)||!canParticipate(pc))return;
 const budget=getDowntimeBudget(c,pc);if(!budget.sessionNumber||budget.remaining<RETRAIN_SKILL_FEAT_DAYS)return;
 const r=removal(pc,oldId,free);if(!r||sourceId===r.old.publishedFeatSourceId)return;
 const checked=validateAdvancementFeat(r.historical,r.slotIndex,sourceId,undefined,free);
 if(!checked.ok||!ordinarySkillFeat(checked.feat)||r.stripped.feats.some(f=>normalizeRulesName(f.name)===normalizeRulesName(checked.feat.n))||
  checkFeatEligibility(checked.feat,contextFromCharacter(r.stripped),{slotLevel:r.old.level}).status!=='ok')return;
 const classified=classifyImportedFeat(checked.feat.n,'Skill',r.old.level);
 if(classified.publishedFeatSourceId!==sourceId||r.stripped.feats.some(f=>f.id===classified.id))return;
 const replacement={...classified,slot:r.old.slot};
 const next={...pc,feats:pc.feats.map(f=>f.id===oldId?replacement:f)};
 if(ownedMaximumHpDelta(pc,next,true)!==0)return;
 return {pc,budget,old:r.old,replacement,next};
}
export function prepareSkillRetraining(c:CampaignState,actorId:string,selection:string,days:number,timestamp:string):SkillRetrainingPlan|undefined{
 if(!Number.isInteger(days)||days<RETRAIN_SKILL_FEAT_DAYS)return;
 let parsed:unknown;try{parsed=JSON.parse(selection);}catch{return;}
 if(!Array.isArray(parsed)||parsed.length!==2||parsed.some(s=>typeof s!=='string'))return;
 const [oldId,sourceId]=parsed as string[],r=context(c,actorId,oldId,sourceId);if(!r)return;
 return {campaignId:c.id,actorId,sessionNumber:r.budget.sessionNumber,expectedUsed:r.budget.used,oldId,sourceId,timestamp};
}
export function settleSkillRetraining(c:CampaignState,plan:SkillRetrainingPlan):CampaignState{
 if(c.id!==plan.campaignId)return c;
 const r=context(c,plan.actorId,plan.oldId,plan.sourceId);
 if(!r||r.budget.sessionNumber!==plan.sessionNumber||r.budget.used!==plan.expectedUsed)return c;
 const entry:DowntimeActivityRecord={id:'retrain-'+plan.sessionNumber+'-'+plan.actorId+'-'+plan.expectedUsed,timestamp:plan.timestamp,afterSessionNumber:plan.sessionNumber,
 characterId:r.pc.id,characterName:r.pc.name,activityType:'downtime_project',projectKind:'Retraining',daysSpent:RETRAIN_SKILL_FEAT_DAYS,
 summary:r.pc.name+' retrained '+r.old.name+' into '+r.replacement.name+' (same skill feat slot; 7 days).'};
 const settled=settleDowntimeActivity(c,entry,plan.expectedUsed);if(settled===c)return c;
 return {...settled,roster:settled.roster.map(p=>p.id===r.pc.id?{...p,feats:r.next.feats,
  ...(p.levelHistory?.some(h=>h.level===p.level)?{levelHistory:p.levelHistory.map(h=>h.level===p.level?{...h,notes:[...(h.notes??[]),entry.summary]}:h)}:{})}:p)};
}
