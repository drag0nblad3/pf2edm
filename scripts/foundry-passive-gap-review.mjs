// Analyze the coordinator's passive batch artifact without recompiling it.
// Counts describe structured blockers, never mechanical coverage or activation.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=x=>[...new Set(x)].sort(cmp);
const meta=new Set(['no-compatible-handoff']);
const scopeOf=code=>{
 if(code==='no-structured-rule-evidence')return 'source-evidence';
 if(code==='dependent-root'||code==='embedded-documents')return 'dependency-and-ownership';
 if(code.startsWith('unsupported-family:'))return 'rule-family';
 if(code.includes('context-unmapped')||code.includes('predicate-unmapped')||code==='unmapped-selector-domain')return 'context-contract';
 if(code==='nonliteral-or-zero-modifier'||code.startsWith('native-handoff:'))return 'modifier-contract';
 return 'other';
};
export function analyzePassiveGaps(batch){
 if(!batch||batch.schemaVersion!==1||!/^[0-9a-f]{40}$/.test(batch.revision??'')||!Array.isArray(batch.records))throw Error('Invalid passive batch artifact');
 const ids=new Set(),byBlocker=new Map(),bundles=new Map(),counts={roots:0,candidates:0,blocked:0};
 for(const r of batch.records){
  if(typeof r.id!=='string'||ids.has(r.id)||!Array.isArray(r.blockers)||r.blockers.some(b=>typeof b!=='string')||new Set(r.blockers).size!==r.blockers.length||
    !r.readiness||r.readiness.runtimeBound!==false||r.readiness.executable!==false||r.readiness.verified!==false)throw Error('Invalid passive root '+r.id);
  ids.add(r.id);counts.roots++;
  if(r.status==='complete-structured-handoff-candidate'){
   if(r.blockers.length)throw Error('Candidate has blockers '+r.id);
   counts.candidates++;continue;
  }
  if(r.status!=='blocked'||!r.blockers.length)throw Error('Invalid blocked root '+r.id);
  counts.blocked++;
  const substantive=sorted(r.blockers.filter(b=>!meta.has(b)));
  if(!substantive.length)substantive.push('unclassified-no-handoff');
  const key=JSON.stringify(substantive),group=bundles.get(key)??{blockers:substantive,rootIds:[]};group.rootIds.push(r.id);bundles.set(key,group);
  for(const b of substantive){
   const entry=byBlocker.get(b)??{key:b,kind:scopeOf(b),rootIds:[],soleBlockerRootIds:[],otherBlockers:new Map()};
   entry.rootIds.push(r.id);
   if(substantive.length===1)entry.soleBlockerRootIds.push(r.id);
   for(const other of substantive.filter(x=>x!==b))entry.otherBlockers.set(other,(entry.otherBlockers.get(other)??0)+1);
   byBlocker.set(b,entry);
  }
 }
 const s=batch.summary;
 if(!s||s.passiveRoots!==counts.roots||s.completeStructuredHandoffCandidates!==counts.candidates||s.blockedRoots!==counts.blocked||s.runtimeBound!==0||s.executable!==0||s.verified!==0)throw Error('Passive summary mismatch');
 const actual=new Map();
 for(const r of batch.records)for(const b of r.blockers)actual.set(b,(actual.get(b)??0)+1);
 if(!Array.isArray(s.blockers)||new Set(s.blockers.map(x=>x.key)).size!==s.blockers.length||s.blockers.length!==actual.size||
  s.blockers.some(b=>actual.get(b.key)!==b.uniqueRoots))throw Error('Blocker census mismatch');
 const ranked=[...byBlocker.values()].map(x=>({key:x.key,kind:x.kind,uniqueRoots:x.rootIds.length,
  soleSubstantiveBlockerRoots:x.soleBlockerRootIds.length,rootIds:sorted(x.rootIds),soleBlockerRootIds:sorted(x.soleBlockerRootIds),
  coBlockers:[...x.otherBlockers].map(([key,uniqueRoots])=>({key,uniqueRoots})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.key,b.key))}))
  .sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.key,b.key));
 const grouped=[...bundles.values()].map(x=>({...x,rootIds:sorted(x.rootIds),uniqueRoots:x.rootIds.length})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(JSON.stringify(a.blockers),JSON.stringify(b.blockers)));
 const priority=ranked.filter(x=>['rule-family','context-contract','modifier-contract'].includes(x.kind)).map(x=>({key:x.key,uniqueRoots:x.uniqueRoots,soleSubstantiveBlockerRoots:x.soleSubstantiveBlockerRoots,topCoBlockers:x.coBlockers.slice(0,5)}));
 return {schemaVersion:1,revision:batch.revision,scope:'Existing passive batch artifact gap analysis; sole substantive blocker is not an unlock guarantee. Acquisition, context, source prose, ownership and verification remain separate.',
  summary:{...counts,substantiveBlockers:ranked.length,blockerBundles:grouped.length,runtimeBound:0,executable:0,verified:0},ranked,priority,bundles:grouped};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==3||args[1]!=='--out')throw Error('Usage: node scripts/foundry-passive-gap-review.mjs /tmp/passive-batch.json --out /tmp/passive-gaps.json');
 const out=path.resolve(args[2]),parent=fs.realpathSync(path.dirname(out)),repo=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 if(parent===repo||parent.startsWith(repo+path.sep))throw Error('Review output must be outside repository');
 const review=analyzePassiveGaps(JSON.parse(fs.readFileSync(args[0],'utf8')));
 fs.writeFileSync(out,JSON.stringify(review,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({summary:review.summary,priority:review.priority}));
}
