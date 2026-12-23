import {timedConsumableRecallDegreeAdjustments} from '../integration/timedConsumableEffects';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {stagedChoiceSkillDegrees} from '../integration/temporaryMutagenSkills';
import {withOwnedDegrees} from '../imports/ownedCheckRules';
import {ALL_SKILLS} from '../../pf2eRules';
import type {ConditionInstance,ImportedFeat,SkillKey} from '../../../types/pf2e';
import type {DegreeAdjustment} from '../resolution/checks';

type SkillOwner={side?:string;level:number;ancestry?:string;heritage?:string;playerAncestry?:string;playerHeritage?:string;masterCombatantId?:string;feats?:readonly ImportedFeat[];conditions?:readonly ConditionInstance[];persistentConditions?:readonly ConditionInstance[]};
type SkillOutcomeRule={
 source:string;minimumLevel:number;action:string;skill:string|readonly string[];minimumRank:number;
 degreeAdjustments?:readonly DegreeAdjustment[];
 extraCriticalFacts?:{minimumRank:number;count:number};
};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Player Core, exact published acquisition. Action, statistic and rank are
// supplied by the executing consumer, not by the visible feat label.
const rules:readonly SkillOutcomeRule[]=[{
 // Forager: the floor applies only to a rolled Survival Subsist check.
 source:'feats:8qebBeOJsyRIchcu',minimumLevel:1,action:'subsist',skill:'survival',minimumRank:2,
 degreeAdjustments:[{source:'feats:8qebBeOJsyRIchcu',from:'criticalFailure',to:'success'},{source:'feats:8qebBeOJsyRIchcu',from:'failure',to:'success'}],
},{
 source:'feats:FCzfh8QHMo7QJpAM',minimumLevel:1,action:'learn-a-spell',skill:'arcana',minimumRank:2,
 degreeAdjustments:[{source:'feats:FCzfh8QHMo7QJpAM',from:'criticalFailure',to:'failure'}],
},{
 // Magical Shorthand: the actual tradition statistic must be expert.
 source:'feats:v7Bt6hjmzYnLFLeG',minimumLevel:2,action:'learn-a-spell',skill:['arcana','nature','occultism','religion'],minimumRank:4,
 degreeAdjustments:[{source:'feats:v7Bt6hjmzYnLFLeG',from:'success',to:'criticalSuccess'}],
},{
 source:'feats:XvX1EyxWbbBF32NV',minimumLevel:2,action:'recall-knowledge',skill:'lore',minimumRank:2,
 degreeAdjustments:[{source:'feats:XvX1EyxWbbBF32NV',from:'criticalFailure',to:'failure'}],
 extraCriticalFacts:{minimumRank:6,count:1},
},{
 // Hobnobber: actual master Diplomacy, not a substituted Society check.
 source:'feats:4RjDxgvNXNl5GG9d',minimumLevel:1,action:'gather-information',skill:'diplomacy',minimumRank:6,
 degreeAdjustments:[{source:'feats:4RjDxgvNXNl5GG9d',from:'criticalFailure',to:'failure'}],
},{
 // Text Decoder: any legal Decipher Writing statistic; alternate statistics
 // are admitted by authoredSkillActions, not this outcome contribution.
 source:'feats:CR23F2O59fc70RXM',minimumLevel:4,action:'decipher-writing',skill:['arcana','occultism','religion','society'],minimumRank:0,
 degreeAdjustments:[{source:'feats:CR23F2O59fc70RXM',from:'criticalFailure',to:'failure'}],
},{
 // Shameless Request: the modeled degree improvement applies to ordinary
 // authored Requests; an outrageous-request surcharge needs explicit context.
 source:'feats:KIK2Eza9TK47MEb2',minimumLevel:7,action:'request',skill:'diplomacy',minimumRank:6,
 degreeAdjustments:[{source:'feats:KIK2Eza9TK47MEb2',from:'criticalFailure',to:'failure'}],
}];
const ruleSources:ReadonlySet<string>=new Set(rules.map(r=>r.source));
const ancestryLoreRules=[{feat:'Ancestral Insight',sourceId:'feats:n7JXquVGxQOfrCsf',trait:'azarketi',lores:['alghollthu','azlanti']}] as const;
export function skillOutcomeContributions(owner:SkillOwner,action:string,skill:string,rank:number|undefined,context?:{loreName?:string;rolled?:boolean}){
 const conditions=owner.conditions??owner.persistentConditions??[],lore=context?.loreName?.trim().toLowerCase().replace(/\s+lore$/,'').trim();
 const ancestry=owner.playerAncestry??owner.ancestry,heritage=owner.playerHeritage??owner.heritage??'';
 const ancestryDegrees:DegreeAdjustment[]=action==='recall-knowledge'&&skill==='lore'&&context?.rolled===true&&lore&&ancestry&&owner.side!=='enemy'&&!owner.masterCombatantId&&[2,4,6,8].includes(rank??0)?
  ancestryLoreRules.filter(r=>(r.lores as readonly string[]).includes(lore)&&matchesAncestryFeat([r.trait],ancestry,heritage)&&ownedFixedAncestrySource(owner.feats??[],owner.level,r,revision))
   .map<DegreeAdjustment>(r=>({source:r.sourceId,from:'criticalFailure',to:'failure'})):[];

 const applicable=rules.filter(rule=>rule.action===action&&(typeof rule.skill==='string'?rule.skill===skill:rule.skill.includes(skill))&&[0,2,4,6,8].includes(rank??-1)&&rank!>=rule.minimumRank&&
  owner.level>=rule.minimumLevel&&owner.feats?.some(f=>f.level>=rule.minimumLevel&&f.level<=owner.level&&
   (f.sourceLink?f.sourceLink.documentId===rule.source&&f.sourceLink.revision===revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.source):
    (f.publishedFeatSourceId??f.id)===rule.source)));
 const rope=ropeRunnerDegreeAdjustments(owner,action,skill);
 const swim=action==='swim'&&skill==='athletics'&&ownedArchetypeGrant({...owner,side:owner.side??'pc'},'marineMarauder')?[{source:'feats:3tddWriePr7etTOt',from:'success' as const,to:'criticalSuccess' as const}]:[];
 const published=[...applicable.flatMap(r=>r.degreeAdjustments??[]),...rope,...swim,...ancestryDegrees,...stagedChoiceSkillDegrees(conditions,skill,action),...(action==='recall-knowledge'?timedConsumableRecallDegreeAdjustments(conditions):[])];
 const statistic=skill==='lore'||ALL_SKILLS.some(s=>s.key===skill)?skill as SkillKey|'lore':undefined;
 return {degreeAdjustments:statistic?withOwnedDegrees({id:'skill-owner',...owner},{kind:'skill',statistic,action,rank},published,ruleSources):published,
  extraCriticalFacts:Math.max(0,...applicable.map(r=>r.extraCriticalFacts&&rank!>=r.extraCriticalFacts.minimumRank?r.extraCriticalFacts.count:0))};
}

/** Rope Runner's check upgrade applies to Climb/Balance only; the separate
 * rope-specific speed and off-guard clauses require surface evidence. */
export function ropeRunnerDegreeAdjustments(owner:SkillOwner,action:string,skill:string):DegreeAdjustment[]{
 return ((action==='climb'&&skill==='athletics')||(action==='balance'&&skill==='acrobatics'))&&
  ownedArchetypeGrant({...owner,side:owner.side??'pc'},'ropeRunner')?
  [{source:'feats:wpqKltAoJjRQgWow',from:'success',to:'criticalSuccess'}]:[];
}

// Read-only reporting view of the same rules consumed by skillOutcomeContributions.
export {rules as skillOutcomeRuleBindings};
