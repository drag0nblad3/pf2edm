// Generic, bounded offline review of structured class feature proficiency,
// tag-choice grants, and actor-flag progression dependencies. No acquisition.
import {createHash} from 'node:crypto';
import {readPack} from './foundry-subclass-resource-review.mjs';
import {targetShape} from './foundry-grant-handoff.mjs';
import {buildClassGrantGraph} from './foundry-class-grant-graph.mjs';
import {reviewConditionalGrants} from './foundry-class-conditional-grants.mjs';
import {reviewOptionDependencies} from './foundry-class-option-dependencies.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>hash(canonical(x));
const uniqueIndex=(list,label)=>{
 const out=new Map();
 for(const row of list){
  if(typeof row?.id!=='string'||out.has(row.id))throw Error('Duplicate or invalid '+label+' identity '+row?.id);
  out.set(row.id,row);
 }
 return out;
};
const bySource=list=>{
 const out=new Map();
 for(const row of list){const a=out.get(row.sourceId)??[];a.push(row.id);out.set(row.sourceId,a);}
 return out;
};
const sorted=x=>[...x].sort(cmp);
const slots=new Set(['perception','fortitude','reflex','will','simple','martial','advanced','unarmed','unarmored','light','medium','heavy','spellcasting']);
const keys=(x,allowed)=>Object.keys(x).every(k=>allowed.includes(k));
const unconditional=x=>x.predicate===undefined||Array.isArray(x.predicate)&&!x.predicate.length;
const active=x=>x.ignored===undefined||x.ignored===false;
const flag=/^[A-Za-z][A-Za-z0-9_-]*$/;
const requirements=['authoritative-acquisition','choice-eligibility-and-access','native-baseline-and-exclusive-provider','remaining-feature-mechanics','independent-verification'];
export function structuredProficiencyFields(record){
 const raw=record.system?.subfeatures?.proficiencies;
 if(raw===undefined)return [];
 if(!obj(raw))return [{path:['system','subfeatures','proficiencies'],raw,status:'blocked',code:'malformed-proficiency-map'}];
 return Object.entries(raw).sort(([a],[b])=>cmp(a,b)).map(([slot,value])=>{
  const path=['system','subfeatures','proficiencies',slot],base={path,raw:value,rawFingerprint:hash(value)};
  if(!slots.has(slot))return {...base,status:'blocked',code:'unmapped-proficiency-slot'};
  if(!obj(value)||!keys(value,['rank','attribute'])||!Number.isInteger(value.rank)||value.rank<0||value.rank>4||value.attribute!==undefined&&value.attribute!==null)
   return {...base,status:'blocked',code:'unsupported-proficiency-value'};
  return {...base,status:'structured-rank-review',slot,rank:value.rank,rankEncoding:'foundry-0-to-4'};
 });
}
export function tagGrantShape(rules,index){
 const r=rules[index],base={choiceIndex:index};
 if(!obj(r)||r.key!=='ChoiceSet'||!obj(r.choices)||!Array.isArray(r.choices.filter))return null;
 const tags=r.choices.filter.filter(x=>typeof x==='string'&&x.startsWith('item:tag:'));
 if(!tags.length)return null;
 const tag=tags.length===1?tags[0].slice(9):null;
 const grants=rules.map((g,i)=>({g,i})).filter(({g})=>g?.key==='GrantItem'&&g.uuid==='{item|flags.system.rulesSelections.'+r.flag+'}');
 const fail=code=>({...base,status:'blocked',code,tag,grantIndices:grants.map(x=>x.i)});
 if(!tag||!flag.test(tag)||r.choices.filter.length!==1||!keys(r.choices,['filter','itemType'])||
    r.choices.itemType!==undefined&&r.choices.itemType!=='feat'||!keys(r,['key','choices','flag','prompt','label','adjustName','allowNoSelection','ignored','predicate'])||
    !flag.test(r.flag??'')||!active(r)||!unconditional(r)||r.adjustName!==undefined&&r.adjustName!==false||r.allowNoSelection!==undefined&&r.allowNoSelection!==false)
  return fail('unsupported-tag-choice-shape');
 if(grants.length!==1)return fail('missing-or-ambiguous-choice-consumer');
 const {g,i}=grants[0];
 if(!active(g)||!unconditional(g)||!keys(g,['key','uuid','ignored','predicate','allowDuplicate'])||g.allowDuplicate!==undefined&&g.allowDuplicate!==false||i<=index||
    rules.filter(x=>x?.key==='ChoiceSet'&&x.flag===r.flag&&x.ignored!==true).length!==1)
  return fail('unsupported-choice-consumer');
 return {...base,status:'tag-grant-shape-review',tag,flag:r.flag,grantIndex:i};
}
// This is a source relationship census, not an active suppression graph.
// A route only records a potential acquisition path, never simultaneous ownership.
export function classSuppressionReview(features, {stamp,pinEdge,dependencies,progression,choiceRoutes,flagRoutes}){
 const featureIds=new Set(features.map(r=>r.id)), byId=new Map(features.map(r=>[r.id,r]));
 const bySource=bySourceIndex(dependencies.filter(e=>e.kind==='suppressed-feature'));
 const routes=new Map();
 const add=(id,route)=>{const list=routes.get(id)??[];list.push(route);routes.set(id,list);};
 for(const p of progression)add(p.target.id,{kind:'direct-progression',classId:p.source.id,minLevel:p.minLevel,progressionId:p.id});
 for(const c of choiceRoutes.filter(x=>x.shape.status==='tag-grant-shape-review'))
  for(const t of c.candidates)add(t.target.id,{kind:'tag-choice-candidate',classId:c.progression.source.id,minLevel:c.progression.minLevel,progressionId:c.progression.id,choiceId:c.choice.id,consumerId:c.consumer.id,selectionId:t.target.id});
 for(const f of flagRoutes)add(f.target.target.id,{kind:'selected-flag-grant',classId:f.consumerProgression.source.id,minLevel:f.consumerProgression.minLevel,progressionId:f.consumerProgression.id,choiceId:f.choiceRouteId,selectionId:f.selection.id,providerId:f.provider.id,consumerId:f.consumer.id});
 const sourceRoutes=id=>[...(routes.get(id)??[])].sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));
 const records=[];
 for(const r of features){
  const sub=r.system?.subfeatures,has=Object.hasOwn(sub??{},'suppressedFeatures'),value=has?sub.suppressedFeatures:[],edges=bySource.get(r.id)??[];
  if(!edges.length&&(!has||Array.isArray(value)&&!value.length))continue;
  const issues=[],relationships=[],seen=new Set(),consumed=new Set();
  if(!Array.isArray(value))issues.push({code:'malformed-suppression-inventory'});
  else for(const [i,reference] of value.entries()){
   const path=['system','subfeatures','suppressedFeatures',i],id=r.id+'/relationship:'+JSON.stringify(path),e=edges.find(x=>x.id===id);
   if(e)consumed.add(id);
   const target=typeof reference==='string'&&reference.startsWith('Compendium.')&&e&&featureIds.has(e.targetId)?pinEdge(id,r.id,e.targetId,path,reference):null;
   if(!target){issues.push({id,path,reference,code:'unresolved-class-suppression-target'});continue;}
   if(target.target.id===r.id||seen.has(target.target.id))issues.push({id,code:'self-or-duplicate-class-suppression-target'});
   seen.add(target.target.id);
   relationships.push({...target,reference,targetLevel:byId.get(target.target.id).system.level?.value??null,targetRoutes:sourceRoutes(target.target.id)});
  }
  for(const e of edges)if(!consumed.has(e.id))issues.push({id:e.id,code:'unmatched-class-suppression-edge'});
  records.push({source:stamp(r.id),sourceLevel:r.system.level?.value??null,sourceRoutes:sourceRoutes(r.id),rawInventory:value,relationships,issues,inventoryComplete:false,
   status:issues.length?'blocked':'class-suppression-source-review',requires:['authoritative-class-feature-acquisition','same-owner-active-target','choice-and-level-eligibility','suppressed-descendant-semantics','active-cycle-and-removal-review','native-overlap','independent-verification']});
 }
 records.sort((a,b)=>cmp(a.source.id,b.source.id));
 return {records,summary:{sources:records.length,relationships:records.reduce((n,r)=>n+r.relationships.length,0),blockedSources:records.filter(r=>r.issues.length).length,
  lowLevelSourceRoutes:records.reduce((n,r)=>n+r.sourceRoutes.length,0),runtimeBound:0,executable:0,verified:0},inventoryComplete:false};
}
const bySourceIndex=list=>{
 const map=new Map();
 for(const e of list){const a=map.get(e.sourceId)??[];a.push(e);map.set(e.sourceId,a);}
 return map;
};

export function buildStructuredClassReview(root,archive,report){
 if(archive.integrityVerified!==true||archive.manifest.revision!==report.revision)throw Error('Class review revision mismatch');
 const features=readPack(root,archive,'class-features'),classes=readPack(root,archive,'classes');
 const raw=uniqueIndex([...features,...classes],'archive record'),docs=uniqueIndex(report.documents,'document'),edges=uniqueIndex(report.dependencies,'dependency'),rows=uniqueIndex(report.occurrences,'occurrence');
 const featureIds=new Set(features.map(r=>r.id)),rowIds=bySource(report.occurrences),edgeIds=bySource(report.dependencies);
 const stamped=new Map();
 const archiveRuleRecords=new Map(archive.rules.map(x=>[x.record.id,x.record]));
 const ruleList=id=>raw.get(id)?.system?.rules??archiveRuleRecords.get(id)?.system?.rules??[];
 const stamp=id=>{
  if(stamped.has(id))return stamped.get(id);
  const d=docs.get(id),m=archive.docs.get(id);
  if(!d||!m||d.parentId||d.revision!==report.revision||d.archiveFingerprint!==archive.documentFingerprints.get(id)||! /^[a-f0-9]{64}$/.test(d.sourceFingerprint))throw Error('Stale source '+id);
  if(!Array.isArray(d.occurrenceIds)||!Array.isArray(d.dependencyIds))throw Error('Missing source inventory '+id);
  const rules=ruleList(id),expected=rules.map((_,i)=>id+'/rule:'+i);
  if(!same(d.occurrenceIds,expected)||!same(sorted(rowIds.get(id)??[]),sorted(expected))||
     !same(sorted(d.dependencyIds),sorted(edgeIds.get(id)??[])))throw Error('Inconsistent source inventory '+id);
  for(const i of rules.keys())occurrence(id,i);
  const result={id,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint};
  stamped.set(id,result);
  return result;
 };
 const occurrence=(id,index)=>{
  const oid=id+'/rule:'+index,r=rows.get(oid);
  if(!r||r.sourceId!==id||r.index!==index||!same(r.raw,ruleList(id)[index])||r.rawFingerprint!==digest(r.raw))throw Error('Stale occurrence '+oid);
  return {id:oid,rawFingerprint:r.rawFingerprint};
 };
 const pinEdge=(id,source,target,path,reference)=>{
  const e=edges.get(id),s=stamp(source),t=stamp(target);
  const pin=targetShape(e,docs.get(source),docs);
  if(!pin||pin.documentId!==target||e.sourceId!==source||!same(e.path,path)||e.reference!==reference)return null;
  return {id,source:s,target:t,identity:pin.identity,path};
 };
 // Validate each class/feature source, including sources that do not produce a lowered field.
 for(const record of [...classes,...features])stamp(record.id);
 const progression=[],unresolvedProgression=[];
 for(const c of classes){
  for(const [key,item] of Object.entries(c.system.items??{})){
   if(!Number.isInteger(item.level)||item.level<1||item.level>5)continue;
   const id=c.id+'/progression:'+key,e=edges.get(id);
   const target=e?.targetId;
   const pinned=target&&featureIds.has(target)&&e.kind==='progression'&&e.level===item.level?pinEdge(id,c.id,target,['system','items',key],item.uuid):null;
   if(pinned)progression.push({...pinned,minLevel:item.level});
   else unresolvedProgression.push({id,classId:c.id,minLevel:item.level,targetId:target??null,code:'unresolved-class-feature-progression'});
  }
 }
 progression.sort((a,b)=>cmp(a.id,b.id));
 const low=features.filter(r=>Number.isInteger(r.system.level?.value)&&r.system.level.value>=1&&r.system.level.value<=5);
 const structured=low.flatMap(r=>{
  const fields=structuredProficiencyFields(r);
  return fields.length?[{source:stamp(r.id),fields,sourceRuleIds:[...docs.get(r.id).occurrenceIds],dependencyIds:[...docs.get(r.id).dependencyIds],directRoutes:progression.filter(p=>p.target.id===r.id),inventoryComplete:false,requires:requirements}]:[];
 }).sort((a,b)=>cmp(a.source.id,b.source.id));
 const choiceRoutes=[];
 for(const p of progression){
  const wrapper=raw.get(p.target.id),rules=wrapper.system.rules;
  for(let i=0;i<rules.length;i++){
   const shape=tagGrantShape(rules,i);
   if(!shape)continue;
   const choice=occurrence(wrapper.id,i);
   const route={progression:p,choice,shape,requires:requirements,inventoryComplete:false};
   if(shape.status==='blocked'){choiceRoutes.push({...route,candidates:[]});continue;}
   const consumer=occurrence(wrapper.id,shape.grantIndex);
   // This is a class-feature pack subset of possible Foundry query results.
   // In particular no rarity, archetype, predicate, duplicate or access decision.
   const candidates=features.filter(r=>r.type==='feat'&&r.system.traits?.otherTags?.includes(shape.tag)).map(r=>({
    target:stamp(r.id),rarity:r.system.traits?.rarity??null,category:r.system.category??null,sourceLevel:r.system.level?.value??null,
    prerequisiteSource:r.system.prerequisites??null,sourceRuleIds:[...docs.get(r.id).occurrenceIds],dependencyIds:[...docs.get(r.id).dependencyIds],
    structuredProficiency:structuredProficiencyFields(r),status:'tag-match-review'
   })).sort((a,b)=>cmp(a.target.id,b.target.id));
   choiceRoutes.push({...route,consumer,candidates,queryComplete:false});
  }
 }
 // Bounded join of selected subclass's literal actor-flag map with another
 // scheduled class feature's dynamic GrantItem. No arbitrary actor mutation.
 const flagRoutes=[],unresolvedFlagRoutes=[];
 for(const route of choiceRoutes.filter(x=>x.shape.status==='tag-grant-shape-review')){
  for(const candidate of route.candidates){
   const provider=raw.get(candidate.target.id);
   for(const [i,r] of provider.system.rules.entries()){
    if(r.key!=='ActiveEffectLike'||typeof r.path!=='string'||!/^flags\.system\.[A-Za-z][A-Za-z0-9_]*$/.test(r.path)||!obj(r.value)||!Object.values(r.value).some(v=>typeof v==='string'&&v.startsWith('Compendium.')))continue;
    for(const consumerProgression of progression.filter(p=>p.source.id===route.progression.source.id&&p.minLevel>=route.progression.minLevel)){
     const consumer=raw.get(consumerProgression.target.id);
     for(const [j,g] of consumer.system.rules.entries()){
      if(g.key!=='GrantItem'||typeof g.uuid!=='string'||!g.uuid.startsWith('{actor|'+r.path+'.')||!g.uuid.endsWith('}'))continue;
      const field=g.uuid.slice(('{actor|'+r.path+'.').length,-1),reference=r.value[field];
      const providerOccurrence=occurrence(provider.id,i),consumerOccurrence=occurrence(consumer.id,j);
      const id=providerOccurrence.id+'/ref:'+JSON.stringify(['value',field]),e=edges.get(id);
      const base={choiceRouteId:route.choice.id,provider:providerOccurrence,selection:candidate.target,consumer:consumerOccurrence,consumerProgression,flagPath:r.path+'.'+field,reference:reference??null};
      const target=flag.test(field)&&typeof reference==='string'&&e?.targetId&&featureIds.has(e.targetId)?pinEdge(id,provider.id,e.targetId,['value',field],reference):null;
      if(!target||r.mode!=='override'||!active(r)||!unconditional(r)||!keys(r,['key','mode','path','value','ignored','predicate'])||
        !active(g)||!unconditional(g)||!keys(g,['key','uuid','ignored','predicate','allowDuplicate'])||g.allowDuplicate!==undefined&&g.allowDuplicate!==false){
       unresolvedFlagRoutes.push({...base,code:'unsupported-or-unresolved-flag-grant'});continue;
      }
      const targetRecord=raw.get(target.target.id);
      flagRoutes.push({...base,target,structuredProficiency:structuredProficiencyFields(targetRecord),targetRuleIds:[...docs.get(target.target.id).occurrenceIds],targetDependencyIds:[...docs.get(target.target.id).dependencyIds],status:'flag-grant-shape-review',inventoryComplete:false,requires:[...requirements,'provider-conflict-and-removal-review']});
     }
    }
   }
  }
 }
 const order=(a,b)=>cmp(JSON.stringify([a.choiceRouteId,a.selection?.id,a.consumer?.id]),JSON.stringify([b.choiceRouteId,b.selection?.id,b.consumer?.id]));
 flagRoutes.sort(order);unresolvedFlagRoutes.sort(order);
 // Typed reference identity only, independent of the feat-only runtime
 // grant handoff. Do not loosen targetShape or admit embedded documents.
 const externalTarget=(id,source,target,path,reference,kind='grant')=>{
  const e=edges.get(id),d=docs.get(target),m=archive.docs.get(target),s=stamp(source);
  if(!e||e.kind!==kind||e.sourceId!==source||e.targetId!==target||!same(e.path,path)||e.reference!==reference||
     !d||!m||d.parentId||m.parentId||d.type!==m.type||d.pack!==m.pack)return null;
  const t=stamp(target),proof=e.identity?.evidence,identity=e.identity?.disposition;
  if(!proof||!['exact-id','upstream-compiled-name','reviewed-name'].includes(identity))return null;
  const {fingerprint,...fields}=proof;
  if(hash(fields)!==fingerprint||proof.revision!==report.revision||proof.edgeId!==id||
     proof.sourceId!==source||proof.targetId!==target||proof.reference!==reference||
     proof.originalStatus!==e.status||proof.sourceFingerprint!==s.archiveFingerprint||proof.targetFingerprint!==t.archiveFingerprint)return null;
  if(identity==='exact-id'?e.status!=='exact-source':e.status!=='name-review')return null;
  if(identity==='upstream-compiled-name'&&(e.identity.upstream?.evidenceFingerprint!==fingerprint||e.identity.upstream?.upstreamRevision!==report.revision))return null;
  if(identity==='reviewed-name'&&(typeof e.identity.reviewEvidence!=='string'||!e.identity.reviewEvidence.trim()))return null;
  return {id,source:s,target:{...t,type:d.type,pack:d.pack,name:d.name,sourceLevel:d.level??null,sourceRuleIds:[...d.occurrenceIds],dependencyIds:[...d.dependencyIds]},identity,path};
 };
 const externalRecord=id=>{
  const m=archive.docs.get(id);
  if(!m||m.parentId||m.type!=='feat')return null;
  return {id,system:{rules:ruleList(id),level:{value:m.level}}};
 };
 const grantGraph=buildClassGrantGraph(features,{stamp,occurrence,pinEdge,dependencies:report.dependencies,progression,choiceRoutes,flagRoutes,externalTarget,externalRecord});
 const conditionalGrants=reviewConditionalGrants(grantGraph.nodes.map(n=>n.source.id),{stamp,ruleList,occurrence,dependency:id=>edges.get(id),typedTarget:externalTarget,
  predicateEvidence:(id,index,predicate)=>predicate===undefined?{status:'absent'}:{raw:predicate,...(rows.get(id+'/rule:'+index)?.syntax?.predicate??{status:'blocked',code:'missing-predicate-syntax'})}});
 const optionDependencies=reviewOptionDependencies([...classes.map(c=>c.id),...grantGraph.nodes.map(n=>n.source.id)],report.occurrences,{
  closures:grantGraph.closures,
  verify:row=>{
   const d=docs.get(row.sourceId),m=archive.docs.get(row.sourceId),rawRule=ruleList(row.sourceId)[row.index];
   if(!d||!m||d.revision!==report.revision||d.archiveFingerprint!==archive.documentFingerprints.get(row.sourceId)||
      !/^[a-f0-9]{64}$/.test(d.sourceFingerprint)||row.id!==row.sourceId+'/rule:'+row.index||!d.occurrenceIds.includes(row.id)||
      !same(row.raw,rawRule)||row.rawFingerprint!==digest(rawRule))throw Error('Stale option dependency occurrence '+row.id);
   return {id:d.id,fingerprint:d.sourceFingerprint,archiveFingerprint:d.archiveFingerprint,pack:m.pack,type:m.type,parentId:m.parentId};
  }
 });
 const suppression=classSuppressionReview(features,{stamp,pinEdge,dependencies:report.dependencies,progression,choiceRoutes,flagRoutes});
 return {schemaVersion:1,revision:report.revision,scope:'Low-level class feature source review; tag query subset and conditional routes, never acquisition or runtime authorization.',
  structured,choiceRoutes,flagRoutes,unresolvedFlagRoutes,unresolvedProgression,suppression,grantGraph,conditionalGrants,optionDependencies,inventoryComplete:false,
  summary:{classes:classes.length,structuredFeatures:structured.length,structuredFields:structured.reduce((n,x)=>n+x.fields.length,0),supportedFields:structured.reduce((n,x)=>n+x.fields.filter(f=>f.status==='structured-rank-review').length,0),
   choiceRoutes:choiceRoutes.length,shapeCompatibleChoices:choiceRoutes.filter(x=>x.shape.status==='tag-grant-shape-review').length,tagCandidateLinks:choiceRoutes.reduce((n,x)=>n+x.candidates.length,0),flagRoutes:flagRoutes.length,unresolvedFlagRoutes:unresolvedFlagRoutes.length,unresolvedProgression:unresolvedProgression.length,classSuppression:suppression.summary,classGrantGraph:grantGraph.summary,conditionalGrants:conditionalGrants.summary,optionDependencies:optionDependencies.summary,runtimeBound:0,executable:0,verified:0}};
}
