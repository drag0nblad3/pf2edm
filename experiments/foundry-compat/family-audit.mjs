// Archive-only family diagnostics. Reuses native reference resolver;
// graph closure is not item acquisition or lifetime authorization.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readProfile,hypotheticalOptions} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {buildSourceReferenceIndex,auditGrantReferences} from '../../scripts/foundry-source-references.mjs';
import {compileDerived,phases,priorities} from './derived-state.mjs';
const inc=(m,k)=>m.set(k,(m.get(k)??0)+1);
const sorted=m=>Object.fromEntries([...m].sort(([a],[b])=>a<b?-1:a>b?1:0));
const top=m=>Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,20));
const simpleFields=new Set(['key','uuid','ignored']);
export function auditFamilies(records,packs,collections,revision){
 const paths=new Map(),modes=new Map(),phaseCounts=new Map(),derivedStatuses=new Map(),candidatePaths=new Map(),extraFields=new Map(),factRefs=new Map(),grantFields=new Map();
 let derived=0,grants=0,derivedCandidates=0;
 const derivedRoots=new Set(),grantRules=new Map();
 function visit(r){
   for(const [i,rule] of (Array.isArray(r.system?.rules)?r.system.rules:[]).entries()){
     if(rule?.key==='ActiveEffectLike'){
       derived++;const p=typeof rule.path==='string'?rule.path:'(invalid)';
       inc(paths,p);inc(modes,String(rule.mode));inc(phaseCounts,String(rule.phase??'applyAEs'));
       const binding=new Map([[p,{slot:p,phases:[...phases],modes:Object.keys(priorities)}]]);
       const result=compileDerived(rule,binding,hypotheticalOptions(rule.predicate));
       inc(derivedStatuses,result.code??result.status);
       if(result.status==='candidate'){
         derivedCandidates++;inc(candidatePaths,p);
         result.value.references.forEach(k=>inc(factRefs,k));
         if(!r.parentId)derivedRoots.add(r.id);
       }
       if(result.code==='extra-field')for(const k of Object.keys(rule).filter(k=>!['key','path','mode','phase','priority','value','predicate','ignored'].includes(k)))inc(extraFields,k);
     }else if(rule?.key==='GrantItem'){
       grants++;grantRules.set(r.id+'/rule:'+i,rule);
       for(const k of Object.keys(rule).filter(k=>!simpleFields.has(k)))inc(grantFields,k);
     }
   }
   for(const child of r.items??[])visit(child);
 }
 records.forEach(visit);
 const snapshot={packs,records};
 const refAudit=auditGrantReferences(snapshot,collections,{allowSourceNames:true});
 const index=buildSourceReferenceIndex(snapshot,collections,{allowSourceNames:true});
 const graph=new Map(),grantStatuses=new Map(),targetTypes=new Map(),simpleRoots=new Set();
 for(const e of refAudit.occurrences){
   const rule=grantRules.get(e.id);
   let status=e.status==='resolved-source'?'complex-grant':e.code??e.status;
   if(e.status==='resolved-source'){
     inc(targetTypes,e.type);
     // Only direct grants to standalone item records. All actual grant
     // lifecycle policies and target mechanics still require review.
     if(Object.keys(rule).every(k=>simpleFields.has(k))&&!index.records.get(e.targetId)?.parentId){
       status='simple-reference';
       const list=graph.get(e.sourceId)??[];list.push(e.targetId);graph.set(e.sourceId,list);
       if(!index.records.get(e.sourceId)?.parentId)simpleRoots.add(e.sourceId);
     }
   }
   inc(grantStatuses,status);
 }
 // Detect cycles and paths reaching cycles without recursive traversal.
 // A node is removable when all its outgoing simple edges are removable.
 const degree=new Map(),reverse=new Map();
 for(const [from,targets] of graph){
   degree.set(from,targets.length);
   for(const to of targets){if(!degree.has(to))degree.set(to,0);const incoming=reverse.get(to)??[];incoming.push(from);reverse.set(to,incoming);}
 }
 const queue=[...degree].filter(([,n])=>n===0).map(([id])=>id),depth=new Map();
 for(let i=0;i<queue.length;i++){
   const id=queue[i],d=depth.get(id)??0;
   for(const from of reverse.get(id)??[]){
     depth.set(from,Math.max(depth.get(from)??0,d+1));
     degree.set(from,degree.get(from)-1);
     if(degree.get(from)===0)queue.push(from);
   }
 }
 const blocked=[...graph.keys()].filter(k=>degree.get(k)>0);
 return {schemaVersion:1,revision,scope:'hypothetical derived shape and simple reference graph only; not runtime automation',
  derived:{occurrences:derived,candidates:derivedCandidates,rootDocuments:derivedRoots.size,statuses:sorted(derivedStatuses),paths:sorted(paths),candidatePaths:sorted(candidatePaths),modes:sorted(modes),phases:sorted(phaseCounts),extraFields:sorted(extraFields),factReferences:sorted(factRefs)},
  grants:{occurrences:grants,resolution:refAudit.counts,referenceReasons:refAudit.reasons,statuses:sorted(grantStatuses),extraFields:sorted(grantFields),targetTypes:sorted(targetTypes),simpleRootDocuments:simpleRoots.size,simpleGraphSources:graph.size,cycleOrReachesCycleSources:blocked.length,maxAcyclicSimpleDepth:Math.max(0,...[...graph.keys()].filter(k=>degree.get(k)===0).map(k=>depth.get(k)??0))}};
}
export function readFamilyAudit(directory){
 const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
 const records=[];
 // Keep only fields needed for graph identity and the two inspected families.
 function compact(r){return {id:r.id,sourceId:r.sourceId,parentId:r.parentId,pack:r.pack,type:r.type,name:r.name,
   system:{rules:(Array.isArray(r.system?.rules)?r.system.rules:[]).map(rule=>['GrantItem','ActiveEffectLike'].includes(rule?.key)?rule:null)},
   items:(r.items??[]).map(compact)};}
 const base=readProfile(directory,translateRule,r=>records.push(compact(r)));
 const packs=manifest.packs.map(p=>p.pack);
 const collections=Object.fromEntries(manifest.packs.map(p=>[p.pack,p.collection]));
 const r=auditFamilies(records,packs,collections,base.revision);
 if(r.derived.occurrences!==base.familyOccurrences.ActiveEffectLike||r.grants.occurrences!==base.familyOccurrences.GrantItem)throw Error('Family count mismatch');
 return r;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/family-audit.mjs <archive-dir> <new-report.json>');
 const r=readFamilyAudit(args[0]);
 fs.writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...r,derived:{...r.derived,paths:top(r.derived.paths),candidatePaths:top(r.derived.candidatePaths),factReferences:top(r.derived.factReferences)}},null,2));
}
