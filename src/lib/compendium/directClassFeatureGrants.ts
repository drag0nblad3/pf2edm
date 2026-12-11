import type {ImportedFeat} from '../../types/pf2e';
import {classLevelFeatureRequirements,classLiteralActionGrantTargets} from '../characterSourceFacts';
import {acquiredClassFeatureEdges,passiveClassEdgeFeat} from './classFeatureIdentity';
import {classifyImportedFeat} from './characterRules';
import {resolveTaggedClassChoices,taggedClassChoiceOptions,type TaggedClassChoice} from '../taggedClassChoices';

/** Exact unconditional literal feat grants reviewed against the pinned class-feature
 * documents and feat projection. A printed prerequisite or level does not apply
 * to a mandatory class grant. No arbitrary UUID, predicate or ChoiceSet inference. */
const literalFeats:Readonly<Record<string,{name:string;id:string;uuid:string}>>={
 'class-features:eZNCckLzbH3GyncH':{name:'Shield Block',id:'feats:jM72TjJ965jocBV8',uuid:'Compendium.pf2e.feats-srd.Item.Shield Block'},
 'class-features:U9t3cmF4eXFiF7oI':{name:'Diehard',id:'feats:I0BhPWqYf1bbzEYg',uuid:'Compendium.pf2e.feats-srd.Item.Diehard'},
 'class-features:JH6um0St37UrjLNG':{name:'Inventor',id:'feats:XR95taODq1sq82Du',uuid:'Compendium.pf2e.feats-srd.Item.Inventor'},
 'class-features:SQSq8uyENctclqew':{name:'Magical Crafting',id:'feats:xWY5omyIcILNR7y1',uuid:'Compendium.pf2e.feats-srd.Item.Magical Crafting'},
};
export function classLiteralFeatGrantRecords(className:string,level:number,parentId:string):ImportedFeat[]|undefined{
 const source=literalFeats[parentId];
 const parent=classLevelFeatureRequirements(className,level)?.find(g=>g.sourceId===parentId);
 if(!source||!parent||parent.choices.length||parent.grants.length!==1||parent.grants[0].index!==0||parent.grants[0].uuid!==source.uuid)return;
 const feat=classifyImportedFeat(source.name,'Feature',level);
 if(feat.publishedFeatSourceId!==source.id)return;
 return [{...feat,id:'class-grant:'+parent.classId+':'+parent.edge+':'+source.id,level,summary:'Granted by '+parent.name}];
}

/** Construct only complete literal acquisition batches. Unsupported choices and
 * other nested grants remain explicit obligations. Ownership does not assert
 * that the granted item's combat behavior is executable. */
export function directClassFeatureRecords(className:string,level:number,choices:readonly TaggedClassChoice[]=[]){
 const edges=acquiredClassFeatureEdges(className,level);
 const records:ImportedFeat[]=[];
 const unresolved:string[]=[];
 for(let at=1;at<=level;at++){
  const opts=taggedClassChoiceOptions(className,at,records);
  const selected=resolveTaggedClassChoices(className,at,choices.filter(c=>opts.some(o=>o.sourceId===c.sourceId&&o.flag===c.flag)),records);
  for(const req of classLevelFeatureRequirements(className,at)??[]){
   const edge=edges.find(e=>e.edge===req.edge&&e.id===req.sourceId&&e.classId===req.classId&&e.level===at);
   const parent=edge&&passiveClassEdgeFeat(edge);
   const actions=req.sourceId&&req.grants.length?classLiteralActionGrantTargets(className,at,req.sourceId):undefined;
   const feats=req.sourceId&&req.grants.length?classLiteralFeatGrantRecords(className,at,req.sourceId):undefined;
   const tagged=req.sourceId?selected?.get(req.sourceId):undefined;
   if(!edge||!parent||req.choices.length&&!tagged||req.grants.length&&!actions&&!feats&&!tagged){unresolved.push(req.name);continue;}
   const parentId='class-edge:'+edge.classId+':'+edge.edge;
   const embedded=tagged?.find(t=>t.id===parentId&&t.publishedFeatSourceId===req.sourceId);
   const record={...parent,id:parentId,...(embedded?.extra?{extra:embedded.extra}:{}),summary:'Mandatory class feature acquired at level '+at};
   // Put a granted action before its same-name passive wrapper so legacy
   // display lookups do not mistake a passive parent for the action.
   for(const target of actions??[])if(target)records.push({
    id:record.id+':grant:'+target.childId,name:target.childName,category:'Feature',level:at,
    actions:target.actions as ImportedFeat['actions'],traits:[...target.traits],ruleStatus:'resolved',
    publishedFeatSourceId:target.childId,sourceBook:target.childBook,summary:'Granted by '+edge.sourceName,
   });
   records.push(...(feats??[]),...(tagged??[]).filter(t=>t.id!==parentId),record);
  }
 }
 return {records,unresolved};
}
