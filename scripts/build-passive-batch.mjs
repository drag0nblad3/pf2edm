// Batch *review* compilation of all low-level passive standalone feat roots.
 // Never registers content, approves ownership, or promotes readiness.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive} from './foundry-content-automation.mjs';
import {compileArchive} from './foundry-unified-compiler.mjs';
import {readPack} from './foundry-subclass-resource-review.mjs';
import {comparePrinting} from './foundry-general-feat-source-review.mjs';
import {buildNativeHandoff} from './foundry-native-handoff.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const equal=(a,b)=>digest(a)===digest(b);
const unique=xs=>new Set(xs).size===xs.length;
const requireShape=(ok,reason)=>{if(!ok)throw Error(reason);};
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const actions=['aid','climb','escape','tumble-through'];
const initiativeOptions=new Map([['perception','initiative:perception'],['stealth','initiative:stealth'],['check:statistic:base:perception','initiative:perception'],['check:statistic:base:stealth','initiative:stealth']]);
const actionOptions=new Map(actions.map(a=>['action:'+a,'action:'+a]));
// Explicit policy restricted to the native contexts already demonstrated by
// the initiative, Fleet and contextual-check pilots. A source domain outside
// these contracts is NOT identity-mapped or assumed available.
export function passiveBindings(raw){
 const reject=code=>({ok:false,code});
 if(!obj(raw)||raw.key!=='FlatModifier')return reject('unsupported-family:'+String(raw?.key??'unknown'));
 if(!Number.isSafeInteger(raw.value)||raw.value===0)return reject('nonliteral-or-zero-modifier');
 const selectors=Array.isArray(raw.selector)?raw.selector:[raw.selector];
 if(!selectors.length||!unique(selectors)||selectors.some(s=>typeof s!=='string'||!s.trim()))return reject('invalid-selectors');
 const pred=raw.predicate??[];
 if(!Array.isArray(pred))return reject('malformed-predicate');
 if(selectors.every(s=>s==='initiative')){
  if(pred.some(p=>typeof p!=='string'||!initiativeOptions.has(p)))return reject('initiative-context-unmapped');
  return {ok:true,scope:'initiative',selectors:new Map([['initiative',['initiative']]]),options:initiativeOptions,concrete:['initiative']};
 }
 if(selectors.every(s=>s==='land-speed')){
  if(pred.length)return reject('derived-speed-predicate-unmapped');
  return {ok:true,scope:'derived-land-speed',selectors:new Map([['land-speed',['land-speed']]]),options:new Map(),concrete:['land-speed']};
 }
 if(selectors.every(s=>['check','skill-check','attack','attack-roll',...skills].includes(s))){
  // This is a narrowly scoped action check, not a generic skill/attack
  // bonus. Do not guess a mapping for unguarded or compound predicates.
  if(pred.length!==1||typeof pred[0]!=='string'||!actionOptions.has(pred[0]))return reject('action-check-context-unmapped');
  const map=new Map(selectors.map(s=>[s,s==='check'?['attack',...skills]:s==='skill-check'?skills:s==='attack-roll'?['attack']:[s]]));
  return {ok:true,scope:'contextual-action-check',selectors:map,options:actionOptions,concrete:[...new Set([...map.values()].flat())].sort(cmp)};
 }
 return reject('unmapped-selector-domain');
}

export function planPassiveRoot(record,doc,rows,edgeIds,revision){
 const label=record.id;
 requireShape(doc&&doc.id===label&&!doc.parentId&&doc.type==='feat'&&doc.revision===revision&&doc.file===record.file&&doc.name===record.name&&equal(doc.publication,record.publication)&&hash(doc.sourceFingerprint)&&hash(doc.archiveFingerprint),'Invalid source stamp '+label);
 const rules=record.system.rules??[];
 requireShape(Array.isArray(rules)&&Array.isArray(rows)&&rows.length===rules.length&&unique(rows.map(r=>r.id))&&equal(doc.occurrenceIds,rows.map(r=>r.id)),'Incomplete occurrence inventory '+label);
 requireShape(Array.isArray(edgeIds)&&unique(edgeIds)&&equal([...edgeIds].sort(cmp),[...doc.dependencyIds].sort(cmp)),'Incomplete dependency inventory '+label);
 const entries=[],blockers=new Set();
 if(!['ORC','OGL'].includes(record.publication?.license))blockers.add('non-open-source');
 if(record.items?.length)blockers.add('embedded-documents');
 if(edgeIds.length)blockers.add('dependent-root');
 if(!rows.length)blockers.add('no-structured-rule-evidence');
 for(const [index,row] of rows.entries()){
  const raw=rules[index];
  requireShape(row.sourceId===label&&row.index===index&&row.id===label+'/rule:'+index&&equal(raw,row.raw)&&digest(raw)===row.rawFingerprint,'Stale rule inventory '+row.id);
  const common={id:row.id,rawFingerprint:row.rawFingerprint,key:row.key};
  if(row.stages.translation==='disabled'){
   requireShape(raw?.ignored===true,'Unjustified disabled occurrence '+row.id);
   entries.push({...common,status:'source-disabled',handoffs:[]});continue;
  }
  const binding=passiveBindings(raw);
  if(!binding.ok){blockers.add(binding.code);entries.push({...common,status:'blocked',code:binding.code,handoffs:[]});continue;}
  const handoffs=binding.concrete.map(rollSelector=>buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,selectors:binding.selectors,options:binding.options,rollSelector}));
  const failures=handoffs.filter(h=>h.status!=='native-shape-review');
  if(failures.length){const code='native-handoff:'+failures[0].code;blockers.add(code);entries.push({...common,status:'blocked',code,handoffs:[]});continue;}
  entries.push({...common,status:'shape-candidate',scope:binding.scope,handoffs});
 }
 if(!entries.some(r=>r.status==='shape-candidate'))blockers.add('no-compatible-handoff');
 const ready=blockers.size===0;
 return {id:label,name:record.name,level:record.system.level.value,category:record.system.category??null,
  source:{documentId:label,revision,fingerprint:doc.sourceFingerprint,archiveFingerprint:doc.archiveFingerprint},
  publication:record.publication,dependencyIds:[...edgeIds].sort(cmp),occurrences:entries,
  status:ready?'complete-structured-handoff-candidate':'blocked',
  blockers:[...blockers].sort(cmp),reviewRequired:['source-prose','acquisition','native-ownership','context-completeness','behavioral-verification'],
  readiness:{runtimeBound:false,executable:false,verified:false}};
}

const norm=n=>n.trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ');
const group=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x),rows=m.get(k)??[];rows.push(x);m.set(k,rows);}return m};
export function buildPassiveBatch(root,archive,report,compact){
 requireShape(archive.integrityVerified&&archive.manifest.revision===report.revision,'Archive/revision not verified');
 const raw=readPack(root,archive,'feats');
 const docs=new Map(report.documents.map(d=>[d.id,d]));
 requireShape(docs.size===report.documents.length&&unique(report.occurrences.map(r=>r.id))&&unique(report.dependencies.map(r=>r.id)),'Duplicate compiler identity');
 const rules=group(report.occurrences,r=>r.sourceId),edges=group(report.dependencies,r=>r.sourceId);
 const rawNames=group(raw,r=>norm(r.name)),compactNames=group(Object.values(compact),r=>norm(r.n));
 const records=[];
 for(const r of raw){
  const level=r.system.level?.value;
  if(r.type!=='feat'||r.parentId||r.system.actionType?.value!=='passive'||!Number.isInteger(level)||level<1||level>5)continue;
  const d=docs.get(r.id);
  requireShape(d&&archive.documentFingerprints.get(r.id)===d.archiveFingerprint,'Archive source mismatch '+r.id);
  const entry=planPassiveRoot(r,d,rules.get(r.id)??[],(edges.get(r.id)??[]).map(e=>e.id),report.revision);
  if(entry.status==='complete-structured-handoff-candidate'){
   const rows=compactNames.get(norm(r.name))??[];
   entry.printing=rows.length===1?comparePrinting(rows[0],rawNames.get(norm(r.name))):{status:rows.length?'ambiguous-compact-name':'missing-compact-printing',matchingIds:[]};
   entry.acquisitionBlockers=['explicit-owner-and-slot-or-grant-review',...(entry.printing.matchingIds.length===1&&entry.printing.matchingIds[0]===r.id?[]:['exact-compact-printing-unresolved'])];
  }
  records.push(entry);
 }
 records.sort((a,b)=>a.level-b.level||cmp(a.id,b.id));
 const candidates=records.filter(r=>r.status==='complete-structured-handoff-candidate');
 const blockerMap=new Map(),scopeMap=new Map();
 for(const r of records)for(const code of r.blockers){const s=blockerMap.get(code)??new Set();s.add(r.id);blockerMap.set(code,s);}
 for(const r of candidates)for(const scope of new Set(r.occurrences.flatMap(o=>o.scope?[o.scope]:[]))){const s=scopeMap.get(scope)??new Set();s.add(r.id);scopeMap.set(scope,s);}
 const rank=m=>[...m].map(([key,ids])=>({key,uniqueRoots:ids.size})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.key,b.key));
 const summary={passiveRoots:records.length,completeStructuredHandoffCandidates:candidates.length,blockedRoots:records.length-candidates.length,
  candidateOccurrences:candidates.reduce((n,r)=>n+r.occurrences.filter(o=>o.status==='shape-candidate').length,0),
  handoffs:candidates.reduce((n,r)=>n+r.occurrences.reduce((m,o)=>m+o.handoffs.length,0),0),
  exactPrintingCandidates:candidates.filter(r=>r.printing.matchingIds.length===1&&r.printing.matchingIds[0]===r.id).length,
  scopes:rank(scopeMap),blockers:rank(blockerMap),runtimeBound:0,executable:0,verified:0};
 return {schemaVersion:1,revision:report.revision,scope:'offline complete structured passive root handoff candidates; not complete prose, acquisition or execution',summary,records};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2||args[0]!=='--out')throw Error('Usage: node scripts/build-passive-batch.mjs --out /tmp/passive-batch.json');
 const output=path.resolve(args[1]),parent=fs.realpathSync(path.dirname(output)),repo=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 if(parent===repo||parent.startsWith(repo+path.sep))throw Error('Review output must be outside repository');
 const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(root),report=compileArchive(archive);
 const compact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 const result=buildPassiveBatch(root,archive,report,compact);
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({revision:result.revision,summary:result.summary,candidates:result.records.filter(r=>r.status==='complete-structured-handoff-candidate').map(r=>({id:r.id,name:r.name,level:r.level,scopes:[...new Set(r.occurrences.flatMap(o=>o.scope?[o.scope]:[]))]}))}));
}
