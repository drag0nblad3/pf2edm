import type {CampaignState,CharacterSheet,DowntimeActivityRecord,ImportedFeat} from '../../types/pf2e';
import {advancementFeatSlots,advancementSlotLabel,advancementFeatCandidates,validateAdvancementFeat,featNeedsSelection} from '../advancementFeatChoices';
import {lookupCompendiumFeat,lookupArchivedFeatMechanics,normalizeRulesName,type CompendiumFeat} from '../pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter,featKind} from '../rulesFilter';
import {classifyImportedFeat} from '../pf2eCompendium';
import {ownedMaximumHpDelta} from '../rules/imports/ownedVitalityRuntime';
import {getDowntimeBudget,settleDowntimeActivity} from '../campaignDowntime';
import {canParticipate} from './challengeChecks';

export const RETRAIN_SKILL_FEAT_DAYS=7;
const checkOnly=new Set(['Note','AdjustDegreeOfSuccess','RollOption']);
/** Only source-reviewed, ordinary skill feats with simple proficiency prerequisites
 * and no permanent acquisition writes/choices are in the initial retraining family.
 * Current-level slots avoid guessing historical proficiency and eligibility. */
function ordinarySkillFeat(f:CompendiumFeat|undefined):f is CompendiumFeat{
 if(!f||f.rm!==1||f.ra&&f.ra!=='common'||!f.sourceId||featKind(f)!=='skill'||featNeedsSelection(f)||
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
function removal(pc:CharacterSheet,oldId:string,freeArchetype:boolean){
 if(pc.levelAdvancementDraft)return;
 const matches=pc.feats.filter(f=>f.id===oldId);
 const old=matches.length===1?matches[0]:undefined;
 if(!old||old.category!=='Skill'||old.level!==pc.level||old.extra||old.sourceLink||old.dailyChoice||old.customRule||!old.publishedFeatSourceId||!old.slot)return;
 const published=lookupCompendiumFeat(old.name);
 if(!ordinarySkillFeat(published)||published.sourceId!==old.publishedFeatSourceId)return;
 const slots=advancementFeatSlots(pc.className,pc.level,freeArchetype);
 const slotIndex=slots?.findIndex((slot,i)=>advancementSlotLabel(pc.level,i,slot)===old.slot&&['skill','general'].includes(slot.kind))??-1;
 if(slotIndex<0||pc.feats.filter(f=>f.slot===old.slot).length!==1)return;
 const stripped={...pc,feats:pc.feats.filter(f=>f.id!==oldId)};
 if(!dependencyFree(pc,old,stripped))return;
 return {old,slotIndex,stripped};
}
export interface RetrainingChoice{oldId:string;oldName:string;replacements:{sourceId:string;name:string}[]}
export function skillRetrainingChoices(pc:CharacterSheet,freeArchetype=false):RetrainingChoice[]{
 return pc.feats.flatMap(old=>{
  const r=removal(pc,old.id,freeArchetype);if(!r)return [];
  const replacements=advancementFeatCandidates(r.stripped,r.slotIndex,undefined,freeArchetype)
    .filter(c=>c.status==='eligible'&&ordinarySkillFeat(c.feat)&&c.feat.sourceId!==old.publishedFeatSourceId)
    .map(c=>({sourceId:c.feat.sourceId!,name:c.feat.n}));
  return replacements.length?[{oldId:old.id,oldName:old.name,replacements}]:[];
 });
}
export interface SkillRetrainingPlan{campaignId:string;actorId:string;sessionNumber:number;expectedUsed:number;oldId:string;sourceId:string;timestamp:string}
function context(c:CampaignState,actorId:string,oldId:string,sourceId:string){
 const pc=c.roster.find(p=>p.id===actorId),free=c.variantRules?.freeArchetype===true;
 if(c.activeSessionId||!pc||!c.activePartyIds.includes(actorId)||!canParticipate(pc))return;
 const budget=getDowntimeBudget(c,pc);if(!budget.sessionNumber||budget.remaining<RETRAIN_SKILL_FEAT_DAYS)return;
 const r=removal(pc,oldId,free);if(!r||sourceId===r.old.publishedFeatSourceId)return;
 const checked=validateAdvancementFeat(r.stripped,r.slotIndex,sourceId,undefined,free);
 if(!checked.ok||!ordinarySkillFeat(checked.feat))return;
 const classified=classifyImportedFeat(checked.feat.n,'Skill',pc.level);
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
 return {...settled,roster:settled.roster.map(p=>p.id===r.pc.id?{...p,feats:r.next.feats}:p)};
}
