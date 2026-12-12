import type {CharacterSheet,ImportedFeat,SaveKey} from '../types/pf2e';
import {classLevelFeatureRequirements,characterSourceRevision} from './characterSourceFacts';
import type {RuleElement} from './rules/core/contracts';

export const mentalWardsSource='class-features:3lEayfk8eSNihPt7';
const saves:readonly SaveKey[]=['fortitude','reflex','will'];
const pathSource={id:'class-features:1K6m6AVmn3r8XZ9d',name:'Path to Perfection',className:'Monk',level:7,flag:'pathToPerfection',rank:6 as const,ruleIndex:2};
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
type ChoiceOwner={id:string;className?:string;level?:number;feats?:readonly (Pick<ImportedFeat,'id'|'name'|'level'|'actions'|'sourceBook'|'sourceLink'|'publishedFeatSourceId'> & Partial<Pick<ImportedFeat,'category'|'extra'>>)[]};
const isSave=(value:unknown):value is SaveKey=>typeof value==='string'&&saves.some(s=>s===value);
/** Exact pinned PC2 choice: one save becomes master and its successes improve.
 * Stored selection is the parent feature's extra, not a new actor flag. */
export function classSaveChoiceEdge(g:Requirement){
 return g.identityResolved&&g.sourceId===pathSource.id&&g.level===pathSource.level&&g.choices.length===1&&g.choices[0].flag===pathSource.flag&&!g.grants.length;
}
export function classSaveChoiceOptions(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.className!==pathSource.className||pc.level!==pathSource.level-1)return [];
 return saves.filter(s=>{const rank=pc.sheetDetails?.proficiencies?.saves?.[s];return rank===4||rank===6||rank===8;});
}
export function settleClassSaveChoice(before:CharacterSheet,staged:CharacterSheet,value:string):CharacterSheet|undefined{
 if(!isSave(value)||!classSaveChoiceOptions(before).includes(value)||staged.id!==before.id||staged.className!==pathSource.className||staged.level!==pathSource.level)return;
 const details=staged.sheetDetails,proficiencies=details?.proficiencies,prior=proficiencies?.saves?.[value];
 if(!details||!proficiencies||prior!==4&&prior!==6&&prior!==8)return;
 const rank=prior===8?8:pathSource.rank;
 return {...staged,saves:{...staged.saves,[value]:staged.saves[value]+rank-prior},
  sheetDetails:{...details,proficiencies:{...proficiencies,saves:{...proficiencies.saves,[value]:rank}}}};
}
/** Bind the published dynamic selector to the acquired, validated save.
 * No class-name-only admission, implicit feature or unchecked source hint. */
export function ownedClassSaveChoiceElements(owner:ChoiceOwner,save:SaveKey):RuleElement[]{
 // Impossible Magic, Mental Wards (Necromancer 3). Bind the exact mandatory
 // class edge; the shared degree registry evaluates actual effect and origin traits.
 if(owner.className==='Necromancer'&&save==='will'&&(owner.level??0)>=3&&characterSourceRevision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'){
  const id=mentalWardsSource;
  const edge=classLevelFeatureRequirements('Necromancer',3)?.find(e=>e.identityResolved&&e.sourceId===id);
  const matches=owner.feats?.filter(f=>f.publishedFeatSourceId===id&&f.id==='class-edge:'+edge?.classId+':'+edge?.edge&&f.name==='Mental Wards'&&f.category==='Feature'&&f.level===3&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===characterSourceRevision));
  if(edge&&matches?.length===1)return [{id:JSON.stringify([owner.id,id,'mental-wards']),type:'AdjustDegreeOfSuccess',source:{id,kind:'feat',name:'Mental Wards',edition:'remaster',origin:'foundryvtt/pf2e@'+characterSourceRevision},predicate:{all:[{any:[{option:'effect:trait:mental'},{option:'effect:trait:possession'}]},{any:[{option:'origin:trait:undead'},{option:'origin:trait:haunt'}]}]},data:{selector:save,from:['success']}}];
 }
 const fixed={id:'class-features:ScUPQN2FDfr9shQj',name:'Unassailable Soul',className:'Exemplar',level:7,save:'will'};
 if(owner.className===fixed.className&&save===fixed.save&&(owner.level??0)>=fixed.level&&owner.feats?.some(f=>f.publishedFeatSourceId===fixed.id&&f.category==='Feature'&&f.level===fixed.level&&(f.actions===undefined||f.actions==='passive')))
  return [{id:JSON.stringify([owner.id,fixed.id+'/rule:0']),type:'AdjustDegreeOfSuccess',source:{id:fixed.id,kind:'feat',name:fixed.name,edition:'remaster',origin:'foundryvtt/pf2e@'+characterSourceRevision},data:{selector:save,from:['success']}}];
 if(owner.className!==pathSource.className||owner.level===undefined||owner.level<pathSource.level)return [];
 const records=owner.feats?.filter(f=>(f.sourceLink?.documentId??f.publishedFeatSourceId)===pathSource.id)??[];
 const feat=records[0];
 if(records.length!==1||!feat||feat.name!==pathSource.name||feat.category!=='Feature'||feat.level!==pathSource.level||feat.actions!=='passive'||
    feat.extra!==save||feat.sourceLink&&feat.sourceLink.revision!==characterSourceRevision)return [];
 return [{id:JSON.stringify([owner.id,pathSource.id+'/rule:'+pathSource.ruleIndex]),type:'AdjustDegreeOfSuccess',
  source:{id:pathSource.id,kind:'feat',name:pathSource.name,edition:'remaster',origin:'foundryvtt/pf2e@'+characterSourceRevision},
  data:{selector:save,from:['success']}}];
}

export {pathSource as classSaveChoiceBinding};
