// Reconcile the exact compiler-proven source references to canonical definitions.
 // Identity is not acquisition, application, or target eligibility authority.
import {createReadStream,createWriteStream,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import readline from 'node:readline';
import {createHash} from 'node:crypto';
import {referenceOwner,makeOwnerSweep} from './primitive-reference-owner-wiring.mjs';
import {pinnedTarget} from './foundry-reference-review.mjs';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function classifyReference(row,edge,index){
 if(edge.disabled||edge.kind==='source-origin')return {stage:'supporting'};
 if(!pinnedTarget(edge))return {stage:'unresolved-identity',reason:edge.status??'unknown'};
 const target=index.get(edge.targetId);
 if(!target)return {stage:'outside-catalog',reason:'target absent from selected source partition'};
 // Exact-ID edges already came from the pinned database resolver; names
 // additionally require the existing upstream/reviewer evidence stamp.
 if(edge.status!=='exact-source'){
  const proof=edge.identity?.evidence;
  if(!proof)return {stage:'stale-proof',reason:'missing identity evidence'};
  const {fingerprint,...fields}=proof;
  if(!hash(fingerprint)||digest(fields)!==fingerprint||proof.sourceId!==row.id||proof.sourceFingerprint!==row.sourceFingerprint||
    proof.targetId!==edge.targetId||proof.targetFingerprint!==target.fingerprint||proof.reference!==edge.reference||
    proof.originalStatus!==edge.status||edge.identity.disposition==='upstream-compiled-name'&&edge.identity.upstream?.evidenceFingerprint!==fingerprint)
   return {stage:'stale-proof',reason:'identity evidence mismatch'};
 }
 return {stage:'canonical-identity-bound',targetId:edge.targetId,targetDefinition:target.key,targetFingerprint:target.fingerprint,ownerRequired:true};
}
async function* lines(file){for await(const l of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(l.trim())yield JSON.parse(l);}
export async function run(raw,canonical,out){
 const index=new Map(),stages={},groups=new Map(),seen=new Set();let sources=0,edges=0;const owners=makeOwnerSweep();
 for await(const g of lines(canonical))for(const a of g.aliases){
  if(index.has(a.id))throw Error('Duplicate canonical alias '+a.id);
  index.set(a.id,{key:g.key,fingerprint:a.sourceFingerprint,id:a.id,type:g.definition.type,parentId:a.parentId??(a.id.includes('/item:')?a.id.split('/item:')[0]:null)});
 }
 const stream=createWriteStream(out+'.jsonl',{flags:'wx'});
 try{for await(const row of lines(raw)){
  const member=index.get(row.id);if(!member||member.fingerprint!==row.sourceFingerprint||seen.has(row.id))throw Error('Source partition mismatch '+row.id);
  seen.add(row.id);sources++;
  const classified=[];
  for(const e of row.sourceDependencies??[]){
   const r=classifyReference(row,e,index);const owner=referenceOwner(row,e,r,index.get(r.targetId));classified.push({edge:e,result:r,owner});edges++;stages[r.stage]=(stages[r.stage]??0)+1;
   if(!groups.has(r.stage))groups.set(r.stage,new Set());groups.get(r.stage).add(member.key);
   if(!stream.write(JSON.stringify({sourceId:row.id,sourceDefinition:member.key,reference:e.reference,path:e.path,kind:e.kind,...r,owner})+'\n'))await once(stream,'drain');
  }
  owners.add(row,member,classified);
 }}finally{stream.end();await once(stream,'finish');}
 if(seen.size!==index.size)throw Error('Incomplete source partition');
 const ownership=owners.finish();
 if(ownership.bound!==(stages['canonical-identity-bound']??0))throw Error('Owner partition incomplete');
 writeFileSync(out+'-owners.json',JSON.stringify(ownership,null,2)+'\n',{flag:'wx'});
 console.log('CANONICAL_REFERENCE_OWNERS '+JSON.stringify({...ownership,closures:undefined}));
 const report={schemaVersion:1,sources,edges,stages,affectedDefinitions:Object.fromEntries([...groups].map(([k,v])=>[k,v.size])),scope:'Exact compiler-proven references to canonical target definitions; no source effect or grant activation'};
 writeFileSync(out+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log('CANONICAL_REFERENCE_WIRING '+JSON.stringify(report));
}
if(import.meta.main){const [,,raw,canonical,out]=process.argv;if(!raw||!canonical||!out)throw Error('Expected raw canonical output-prefix');await run(raw,canonical,out);}
