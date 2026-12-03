// Review queue, NOT ownership authorization. Use the existing pinned resolver
// and require explicit source/target identity, known publication license and
// standalone feat/action endpoints. No compendium prose retained in output.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readProfile} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {auditGrantReferences,buildSourceReferenceIndex} from '../../scripts/foundry-source-references.mjs';
const simple=new Set(['key','uuid','ignored']);
const kinds=new Set(['feat','action']);
const licenses=new Set(['ORC','OGL']);
const inc=(m,k)=>m.set(k,(m.get(k)??0)+1);
const sorted=m=>Object.fromEntries([...m].sort(([a],[b])=>a<b?-1:a>b?1:0));
export function grantReview(records,packs,collections,revision){
 const snapshot={records,packs},index=buildSourceReferenceIndex(snapshot,collections,{allowSourceNames:true});
 const audit=auditGrantReferences(snapshot,collections,{allowSourceNames:true});
 const statuses=new Map(),sourceTypes=new Map(),targetTypes=new Map(),byLevel=new Map(),eligible=[],edgesBySource=new Map();
 for(const e of audit.occurrences){
   const source=index.records.get(e.sourceId),rule=source.system.rules[e.index];
   const target=e.status==='resolved-source'?index.records.get(e.targetId):null;
   let reason=null;
   if(e.status!=='resolved-source')reason=e.code??e.status;
   else if(!Object.keys(rule).every(k=>simple.has(k)))reason='complex-fields';
   else if(source.parentId||target.parentId)reason='embedded-instance';
   else if(!kinds.has(source.type)||!kinds.has(target.type))reason='unsupported-endpoint-kind';
   else if(!licenses.has(source.publication?.license)||!licenses.has(target.publication?.license))reason='unverified-license';
   if(reason){inc(statuses,reason);continue;}
   inc(statuses,'review-queue');
   const level=source.system?.level?.value;
   const row={sourceId:source.id,ruleIndex:e.index,targetId:target.id,sourceType:source.type,targetType:target.type,
      sourceLicense:source.publication.license,targetLicense:target.publication.license,sourceLevel:Number.isInteger(level)?level:null,
      sourceOtherRuleCount:source.system.rules.filter((r,i)=>r&&i!==e.index).length,
      targetRuleCount:target.system.rules.filter(Boolean).length};
   eligible.push(row);inc(sourceTypes,source.type);inc(targetTypes,target.type);
   inc(byLevel,Number.isInteger(level)?level<=5?'low':'higher':'unknown');
   const a=edgesBySource.get(source.id)??[];a.push(row);edgesBySource.set(source.id,a);
 }
 // A source with any unresolved/unsupported grant edge cannot be assumed a
 // complete closure. Propagate that blockage along otherwise eligible edges.
 const bad=new Set();
 for(const e of audit.occurrences)if(!edgesBySource.get(e.sourceId)?.some(x=>x.ruleIndex===e.index))bad.add(e.sourceId);
 let changed=true;
 while(changed){changed=false;for(const [id,edges] of edgesBySource)if(!bad.has(id)&&edges.some(e=>bad.has(e.targetId))){bad.add(id);changed=true;}}
 const readySources=[...edgesBySource.keys()].filter(id=>!bad.has(id));
 const readySet=new Set(readySources);
 const rows=eligible.map(e=>({...e,allObservedGrantEdgesReviewable:readySet.has(e.sourceId)})).sort((a,b)=>(a.sourceLevel??999)-(b.sourceLevel??999)||a.sourceId.localeCompare(b.sourceId)||a.ruleIndex-b.ruleIndex);
 return {schemaVersion:1,revision,scope:'review queue only; every edge still needs explicit lifecycle and RAW approval',
 totals:{occurrences:audit.occurrences.length,reviewQueueEdges:rows.length,reviewQueueSources:edgesBySource.size,
 allObservedGrantEdgesReviewableSources:readySources.length,lowReviewQueueEdges:byLevel.get('low')??0,
 lowReviewQueueSources:new Set(rows.filter(e=>e.sourceLevel!==null&&e.sourceLevel<=5).map(e=>e.sourceId)).size},
 statuses:sorted(statuses),sourceTypes:sorted(sourceTypes),targetTypes:sorted(targetTypes),levelBands:sorted(byLevel),rows};
}
export function readGrantReview(directory){
 const m=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8')),records=[];
 function compact(r){return {id:r.id,sourceId:r.sourceId,parentId:r.parentId,pack:r.pack,type:r.type,name:r.name,
 publication:{license:r.publication?.license},system:{level:r.system?.level,rules:(Array.isArray(r.system?.rules)?r.system.rules:[]).map(x=>x?.key==='GrantItem'?x:x?{key:x.key}:null)},items:(r.items??[]).map(compact)};}
 const base=readProfile(directory,translateRule,r=>records.push(compact(r)));
 const result=grantReview(records,m.packs.map(p=>p.pack),Object.fromEntries(m.packs.map(p=>[p.pack,p.collection])),base.revision);
 if(result.totals.occurrences!==base.familyOccurrences.GrantItem)throw Error('Grant review count mismatch');
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/grant-review.mjs <archive-dir> <new-report.json>');
 const r=readGrantReview(args[0]);fs.writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 const {rows,...summary}=r;console.log(JSON.stringify(summary,null,2));
}
