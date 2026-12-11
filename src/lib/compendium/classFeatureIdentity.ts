import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {literalClassActionChildren,literalClassSkillGrant} from './classLiteralGrants';
import { classifyImportedFeat } from './characterRules';
import type {CharacterSheet,ImportedFeat} from '../../types/pf2e';
import edges from '../../data/compendium/class-feature-edges.json';
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');

/** Only actual class progression edges can identify an authored class
 * feature. This does not grant an item, rewrite a character's level, or
 * infer an optional subclass/choice feature. Ambiguous edges stay manual. */
export function findClassFeatureEdge(className:string,name:string){
 const hits=edges.records.filter(e=>norm(e.className)===norm(className)&&norm(e.name)===norm(name));
 return hits.length===1?hits[0]:undefined;
}
export function linkAuthoredClassFeature(className:string,feat:ImportedFeat):ImportedFeat{
 if(feat.category!=='Feature'||feat.sourceLink)return feat;
 const edge=findClassFeatureEdge(className,feat.name);
 if(!edge)return feat;
 // The feature's name can be a label distinct from the exact source name;
 // only exact display/source matches are currently supported by admission.
 if(norm(edge.sourceName)!==norm(feat.name))return feat;
 // Authored records previously received an ordinary feat ID by name.
 // Replace only that namespace or a missing ID; preserve other explicit IDs.
 if(feat.publishedFeatSourceId&&!feat.publishedFeatSourceId.startsWith('feats:')&&feat.publishedFeatSourceId!==edge.id)return feat;
 return {...feat,publishedFeatSourceId:edge.id,sourceBook:edge.sourceBook};
}
export function linkAuthoredClassFeatures(pc:CharacterSheet):CharacterSheet{
 return {...pc,feats:pc.feats.map(f=>linkAuthoredClassFeature(pc.className,f))};
}

/** Mandatory progression grants, not choices. The class name is the
 * existing native class identity; a unique archived class must own each edge. */
export function acquiredClassFeatureEdges(className:string,level:number){
 const hits=edges.records.filter(e=>norm(e.className)===norm(className));
 if(new Set(hits.map(e=>e.classId)).size!==1||!Number.isSafeInteger(level))return [];
 return hits.filter(e=>e.level<=level);
}

/** Exact progression edges not already represented by an acquired ID.
 * This is read-only inventory, not an automatic choice/grant executor. */
export function implicitClassFeatureEdges(owner:{className?:string;level:number;feats?:readonly Pick<ImportedFeat,'id'|'sourceLink'|'publishedFeatSourceId'>[]}){
 if(!owner.className)return [];
 const present=new Set((owner.feats??[]).map(f=>f.sourceLink?.documentId??f.publishedFeatSourceId??f.id));
 return acquiredClassFeatureEdges(owner.className,owner.level).filter(edge=>!present.has(edge.id));
}
export function passiveClassEdgeFeat(edge:ReturnType<typeof acquiredClassFeatureEdges>[number]):ImportedFeat|undefined{
 if(edge.actionType!=='passive')return undefined;
 return {id:'class-edge:'+edge.edge,name:edge.sourceName,level:edge.level,actions:'passive',category:'Feature',ruleStatus:'resolved',publishedFeatSourceId:edge.id,sourceBook:edge.sourceBook,summary:''};
}

/** Native encounter synthesis uses the actual class progression edge, not an unrelated same-name feat. */
export function classifyNativeClassFeature(className:string,level:number,name:string):ImportedFeat{
 const edge=findClassFeatureEdge(className,name);
 const acquired=edge&&edge.level<=level;
 const feature=classifyImportedFeat(name,'Feature',acquired?edge.level:1);
 return acquired?linkAuthoredClassFeature(className,feature):feature;
}

/** Build-time acquisition uses the same source identities as advancement.
 * Only complete literal grant batches are added; missing choices remain absent. */
export function nativeLiteralClassGrants(className:string,level:number,owned:readonly ImportedFeat[]):ImportedFeat[]{
 const present=new Set(owned.map(f=>f.publishedFeatSourceId));
 const children:ImportedFeat[]=[];
 for(let rank=1;rank<=level;rank++){
  for(const grant of classLevelFeatureRequirements(className,rank)??[]){
   if(!grant.sourceId||!present.has(grant.sourceId))continue;
   const skill=literalClassSkillGrant(className,grant);
   for(const child of [...(literalClassActionChildren(className,grant)??[]),...(skill?[skill]:[])]){
    if(present.has(child.publishedFeatSourceId))continue;
    present.add(child.publishedFeatSourceId);children.push(child);
   }
  }
 }
 return children;
}
