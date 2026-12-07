// Export the exact unresolved semantic worklist; never classify from a UUID alone.
import {createReadStream,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import readline from 'node:readline';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const cmp=(a,b)=>a<b?-1:a>b?1:0;
async function* lines(file){for await(const line of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(line.trim())yield JSON.parse(line);}
export function pendingInline(e){return e.kind==='inline-uuid'&&e.stage==='canonical-identity-bound'&&e.owner?.stage==='semantic-review'&&e.owner?.code==='inline-reference-intent';}
export function groupWorklist(edges,sources){
 const groups=new Map(),ids=new Set();let occurrences=0;
 for(const e of edges){
  if(!pendingInline(e))continue;
  const s=sources.get(e.sourceId);
  if(!s||!s.sourceFingerprint||!Array.isArray(e.path)||!e.targetFingerprint||!e.sourceDefinition)throw Error('Missing inline source provenance '+e.sourceId);
  const id=hash([e.sourceId,s.sourceFingerprint,e.path,e.reference,e.targetId,e.targetFingerprint]);
  if(ids.has(id))throw Error('Duplicate inline occurrence '+id);
  ids.add(id);occurrences++;
  const g=groups.get(e.sourceDefinition)??{definition:e.sourceDefinition,low:false,occurrences:[]};
  const level=s.priorityLevel??s.level;
  const low=Number.isInteger(level)&&level<=(s.type==='spell'&&!s.parentId?3:6);
  g.low||=low;
  g.occurrences.push({id,sourceId:e.sourceId,sourceFingerprint:s.sourceFingerprint,sourceFile:s.sourceFile??null,name:s.name,type:s.type,level:level??null,parentId:s.parentId??null,path:e.path,reference:e.reference,targetId:e.targetId,targetFingerprint:e.targetFingerprint,targetDefinition:e.targetDefinition,disposition:'pending'});
  groups.set(g.definition,g);
 }
 const rows=[...groups.values()].sort((a,b)=>Number(b.low)-Number(a.low)||cmp(a.definition,b.definition));
 for(const g of rows)g.occurrences.sort((a,b)=>cmp(a.id,b.id));
 return {rows,occurrences,definitions:rows.length,lowDefinitions:rows.filter(r=>r.low).length};
}
export async function run(references,content,out){
 const edges=[],wanted=new Set(),sources=new Map();
 for await(const e of lines(references))if(pendingInline(e)){edges.push(e);wanted.add(e.sourceId);}
 for await(const s of lines(content))if(wanted.has(s.id)){
  if(sources.has(s.id))throw Error('Duplicate source '+s.id);
  sources.set(s.id,{sourceFingerprint:s.sourceFingerprint,sourceFile:s.sourceFile,name:s.name,type:s.type,priorityLevel:s.priorityLevel,level:s.level,parentId:s.parentId});
 }
 const {rows,...counts}=groupWorklist(edges,sources);
 mkdirSync(out);
 const batches=[];
 for(let i=0;i<rows.length;i+=250){
  const group=rows.slice(i,i+250),file='batch-'+String(batches.length+1).padStart(3,'0')+'.jsonl';
  const data=group.map(g=>JSON.stringify(g)).join('\n')+'\n';
  writeFileSync(join(out,file),data,{flag:'wx'});
  batches.push({file,definitions:group.length,occurrences:group.reduce((n,g)=>n+g.occurrences.length,0),lowDefinitions:group.filter(g=>g.low).length});
 }
 const manifest={schemaVersion:1,...counts,sourceDocuments:sources.size,batches,scope:'Exact resolved inline UUID references awaiting semantic review. Grouping is a work allocation aid, not an assertion of equivalent intent.'};
 writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 console.log('INLINE_REFERENCE_HANDOFF '+JSON.stringify({...manifest,batches:batches.length}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [,,refs,content,out]=process.argv;if(!refs||!content||!out)throw Error('Expected canonical-references.jsonl content.jsonl output-directory');await run(refs,content,out);
}
