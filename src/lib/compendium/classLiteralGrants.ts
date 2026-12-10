import type {ImportedFeat} from '../../types/pf2e';
import {classLevelFeatureRequirements,classLiteralActionGrantTargets} from '../characterSourceFacts';
import {lookupCompendiumFeat} from '../pf2eRulesCompendium';

type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
const skillGrantRows=[
 {parent:'class-features:JH6um0St37UrjLNG',className:'Inventor',level:1,name:'Inventor',id:'feats:XR95taODq1sq82Du'},
 {parent:'class-features:SQSq8uyENctclqew',className:'Runesmith',level:2,name:'Magical Crafting',id:'feats:xWY5omyIcILNR7y1'},
] as const;
/** Explicit literal skill-feat grants bypass ordinary elective prerequisites.
 * The parent must be a class-owned edge with a fully resolved literal grant. */
export function literalClassSkillGrant(className:string,grant:Requirement):ImportedFeat|undefined{
 const row=skillGrantRows.find(r=>r.className===className&&r.parent===grant.sourceId&&r.level===grant.level);
 if(!row||!grant.identityResolved||grant.choices.length||grant.grants.length!==1||
    grant.grants[0].uuid!=='Compendium.pf2e.feats-srd.Item.'+row.name)return;
 const hit=lookupCompendiumFeat(row.name);
 if(!hit||hit.sourceId!==row.id||hit.c!=='skill')return;
 return {id:'class-literal:'+row.parent+':'+row.id,name:hit.n,publishedFeatSourceId:row.id,
   category:'Skill',level:grant.level,actions:'passive',sourceBook:hit.src,ruleStatus:'resolved',
   summary:'Granted by '+grant.name, rulesText:hit.d,traits:[...hit.t]};
}
/** Materialize only completely resolved literal action grants, not dynamic
 * ChoiceSet children or unsupported conditional grants. */
export function literalClassActionChildren(className:string,grant:Requirement):ImportedFeat[]|undefined{
 if(!grant.sourceId)return;
 const targets=classLiteralActionGrantTargets(className,grant.level,grant.sourceId);
 if(!targets)return;
 return targets.flatMap(t=>t?[{id:'class-edge:'+grant.classId+':'+grant.edge+':grant:'+t.childId,
  publishedFeatSourceId:t.childId,name:t.childName,category:'Feature' as const,level:grant.level,
  actions:t.actions as ImportedFeat['actions'],traits:[...t.traits],sourceBook:t.childBook,
  ruleStatus:'resolved' as const,summary:'Granted by '+grant.name}]:[]);
}
