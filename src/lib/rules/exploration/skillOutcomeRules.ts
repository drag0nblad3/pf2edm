import type {ImportedFeat} from '../../../types/pf2e';
import type {DegreeAdjustment} from '../resolution/checks';

type SkillOwner={level:number;feats?:readonly ImportedFeat[]};
type SkillOutcomeRule={
 source:string;minimumLevel:number;action:string;skill:string;minimumRank:number;
 degreeAdjustments?:readonly DegreeAdjustment[];
 extraCriticalFacts?:{minimumRank:number;count:number};
};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Player Core, exact published acquisition. Action, statistic and rank are
// supplied by the executing consumer, not by the visible feat label.
const rules:readonly SkillOutcomeRule[]=[{
 source:'feats:XvX1EyxWbbBF32NV',minimumLevel:2,action:'recall-knowledge',skill:'lore',minimumRank:2,
 degreeAdjustments:[{source:'feats:XvX1EyxWbbBF32NV',from:'criticalFailure',to:'failure'}],
 extraCriticalFacts:{minimumRank:6,count:1},
},{
 // Hobnobber: actual master Diplomacy, not a substituted Society check.
 source:'feats:4RjDxgvNXNl5GG9d',minimumLevel:1,action:'gather-information',skill:'diplomacy',minimumRank:6,
 degreeAdjustments:[{source:'feats:4RjDxgvNXNl5GG9d',from:'criticalFailure',to:'failure'}],
}];
export function skillOutcomeContributions(owner:SkillOwner,action:string,skill:string,rank:number|undefined){
 const applicable=rules.filter(rule=>rule.action===action&&rule.skill===skill&&[0,2,4,6,8].includes(rank??-1)&&rank!>=rule.minimumRank&&
  owner.level>=rule.minimumLevel&&owner.feats?.some(f=>f.level>=rule.minimumLevel&&f.level<=owner.level&&
   (f.sourceLink?f.sourceLink.documentId===rule.source&&f.sourceLink.revision===revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.source):
    (f.publishedFeatSourceId??f.id)===rule.source)));
 return {degreeAdjustments:applicable.flatMap(r=>r.degreeAdjustments??[]),
  extraCriticalFacts:Math.max(0,...applicable.map(r=>r.extraCriticalFacts&&rank!>=r.extraCriticalFacts.minimumRank?r.extraCriticalFacts.count:0))};
}
