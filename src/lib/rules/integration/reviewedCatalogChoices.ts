import type { RuleIssue } from '../core/contracts';
import { isPredicate, isRecord } from '../core/predicates';
import type { ReviewedChoiceAlternative, ReviewedFeatCatalogFilter, ReviewedCatalogChoiceResolver } from '../core/reviewedGrantInventory';
import { listCompendiumFeats, lookupArchivedFeatMechanics, type CompendiumFeat } from '../../pf2eRulesCompendium';
import featLinks from '../../../data/compendium/feats-source-links.json';

/** Resolve a typed, reviewed exact-ID cohort against the existing offline
 * compendium. Do not turn the compact, name-deduplicated index into an
 * asserted complete Foundry search. A missing/ambiguous candidate or stale
 * source revision blocks the whole choice. No names or raw query strings
 * are accepted as IDs, and no raw predicate is executed.
 */
const filterKeys=new Set(['kind','revision','candidates','categories','allTraits','anyTraits','excludedTraits','rarities','minLevel','maxLevel']);
const candidateKeys=new Set(['target','predicate']);
const targetKeys=new Set(['documentId','fingerprint','referenceId','identity']);
const rarityValues=new Set(['common','uncommon','rare','unique']);
const categories=new Set(['class','ancestry','skill','general','bonus','archetype','classfeature','ancestryfeature','deity','pfsboon','curse']);
const idPattern=/^feats:[A-Za-z0-9]+$/;
const hash=/^[a-f0-9]{64}$/;
const slug=/^[a-z][a-z0-9-]*$/;
const stringList=(v:unknown,valid:(s:string)=>boolean):v is readonly string[]=>Array.isArray(v)&&v.length>0&&v.length<=128&&
 Array.from(v).every(x=>typeof x==='string'&&valid(x))&&new Set(v).size===v.length;
const levelNumber=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=20;
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
function validFilter(value:unknown):value is ReviewedFeatCatalogFilter {
 if(!isRecord(value)||Object.keys(value).some(k=>!filterKeys.has(k))||value.kind!=='reviewed-feat-cohort'||!nonempty(value.revision)||
   !Array.isArray(value.candidates)||!value.candidates.length||value.candidates.length>4096||
   (value.minLevel!==undefined&&!levelNumber(value.minLevel))||
   (value.maxLevel!==undefined&&value.maxLevel!=='actor-level'&&!levelNumber(value.maxLevel)))return false;
 if(typeof value.minLevel==='number'&&typeof value.maxLevel==='number'&&value.minLevel>value.maxLevel)return false;
 for(const key of ['allTraits','anyTraits','excludedTraits'] as const){
  if(value[key]!==undefined&&!stringList(value[key],s=>slug.test(s)))return false;
 }
 if(value.categories!==undefined&&!stringList(value.categories,s=>categories.has(s)))return false;
 if(value.rarities!==undefined&&!stringList(value.rarities,s=>rarityValues.has(s)))return false;
 const seen=new Set<string>();
 for(const candidate of value.candidates){
  if(!isRecord(candidate)||Object.keys(candidate).some(k=>!candidateKeys.has(k))||
    (candidate.predicate!==undefined&&!isPredicate(candidate.predicate)))return false;
  const target=candidate.target;
  if(!isRecord(target)||Object.keys(target).some(k=>!targetKeys.has(k))||target.identity!=='exact-id'||
    typeof target.documentId!=='string'||!idPattern.test(target.documentId)||seen.has(target.documentId)||
    typeof target.fingerprint!=='string'||!hash.test(target.fingerprint)||!nonempty(target.referenceId))return false;
  seen.add(target.documentId);
 }
 return true;
}
function validFeat(f:CompendiumFeat):boolean {
 return nonempty(f.n)&&levelNumber(f.l)&&nonempty(f.c)&&Array.isArray(f.t)&&
   Array.from(f.t).every(t=>typeof t==='string'&&slug.test(t))&&
   (f.ra===undefined||rarityValues.has(f.ra));
}
/** Index only existing exact source links. Ambiguous duplicate IDs stay
 * ambiguous; do not choose a preferred name or publication by guessing. */
let bySource:ReadonlyMap<string,readonly CompendiumFeat[]>|undefined;
function sourceIndex(){
 if(bySource)return bySource;
 const next=new Map<string,CompendiumFeat[]>();
 for(const f of listCompendiumFeats()){
  if(typeof f.sourceId!=='string'||!idPattern.test(f.sourceId))continue;
  const list=next.get(f.sourceId)??[];
  list.push(f);next.set(f.sourceId,list);
 }
 bySource=next;return bySource;
}
export const resolveReviewedFeatCatalogChoice:ReviewedCatalogChoiceResolver=(filter,level,revision,occurrenceId)=>{
 const fail=(code:string,message:string):{alternatives:readonly ReviewedChoiceAlternative[];issues:readonly RuleIssue[]}=>({
  alternatives:[],issues:[{code,ruleId:occurrenceId,message}]
 });
 if(!validFilter(filter)||!levelNumber(level)||level<1)
  return fail('unsupported-catalog-filter','Expected bounded reviewed feat cohort and typed filters');
 if(filter.revision!==revision||revision!==featLinks.revision)
  return fail('stale-catalog-choice','Choice cohort and local source revision must agree');
 const max=filter.maxLevel==='actor-level'?level:filter.maxLevel??20;
 const min=filter.minLevel??0;
 const index=sourceIndex(),alternatives:ReviewedChoiceAlternative[]=[];
 for(const candidate of filter.candidates){
  const id=candidate.target.documentId,records=index.get(id);
  const source=lookupArchivedFeatMechanics(id);
  if(records?.length!==1||!source||!validFeat(records[0])||source.name!==records[0].n)
   return fail('unresolved-catalog-candidate','Exact unique local projection and archived source required: '+id);
  const feat=records[0],traits=new Set(feat.t);
  if(feat.l<min||feat.l>max||
    (filter.categories&&!filter.categories.includes(feat.c))||
    (filter.allTraits&&!filter.allTraits.every(t=>traits.has(t)))||
    (filter.anyTraits&&!filter.anyTraits.some(t=>traits.has(t)))||
    (filter.excludedTraits&&filter.excludedTraits.some(t=>traits.has(t)))||
    (filter.rarities&&!filter.rarities.includes((feat.ra??'common') as NonNullable<ReviewedFeatCatalogFilter['rarities']>[number])))continue;
  alternatives.push({value:id,target:candidate.target,...(candidate.predicate!==undefined?{predicate:candidate.predicate}:{})});
 }
 if(!alternatives.length)return fail('empty-catalog-choice','No reviewed local candidate satisfies current filters');
 return {alternatives:alternatives.sort((a,b)=>String(a.value).localeCompare(String(b.value))),issues:[]};
};
