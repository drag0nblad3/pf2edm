// Consume the existing dedicated source databases by exact verified archive ID.
// This is an offline join; no source copy or browser/runtime dependency.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fullPacks as generatedPacks,committedPacks} from './build-source-databases.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const read=(dir,file)=>JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function joinSourceDatabases(archive,dir,{expectedPacks=generatedPacks,requiredPacks=null}={}){
 if(archive.integrityVerified!==true||!(archive.documentFingerprints instanceof Map))throw Error('Source database join requires verified archive');
 const revision=archive.manifest.revision,index=read(dir,'index.json');
 if(index.revision!==revision||!object(index.databases))throw Error('Source database index revision/shape');
 const manifest=new Map(archive.manifest.packs.map(p=>[p.pack,p]));
 const joins=new Map(),seenFiles=new Set(['index.json']),counts=[];
 for(const [pack,entry] of Object.entries(index.databases).sort(([a],[b])=>cmp(a,b))){
  const source=manifest.get(pack);
  if(!source||!object(entry)||!Array.isArray(entry.files)||entry.count!==source.rootDocuments)throw Error('Source database pack census '+pack);
  let roots=0,documents=0,lastId=null;
  for(const loc of entry.files){
   if(!object(loc)||typeof loc.file!=='string'||! /^[a-z0-9-]+-[0-9]{3}\.json$/.test(loc.file)||!loc.file.startsWith(pack+'-')||seenFiles.has(loc.file))throw Error('Invalid or duplicate source database shard '+loc?.file);
   seenFiles.add(loc.file);
   const shard=read(dir,loc.file);
   if(shard.revision!==revision||shard.pack!==pack||!object(shard.records))throw Error('Source database shard identity '+loc.file);
   const ids=Object.keys(shard.records).sort(cmp);
   if(!ids.length||ids.length!==loc.count||ids[0]!==loc.firstId||ids.at(-1)!==loc.lastId||lastId!==null&&cmp(lastId,ids[0])>=0)throw Error('Source database shard boundaries '+loc.file);
   lastId=ids.at(-1);
   const visit=(record,id,rootId,parentId,itemPath)=>{
    const meta=archive.docs.get(id);
    if(!object(record)||record.id!==id||record.pack!==pack||record.parentId!==parentId||!meta||meta.parentId!==parentId||meta.pack!==pack||meta.sourceId!==record.sourceId||id!==(parentId?parentId+'/item:'+record.sourceId:pack+':'+record.sourceId)||joins.has(id))throw Error('Source database identity/owner '+id);
    // The archive loader hashes exact parsed JSON. A changed field, including
    // any nested rule or embedded owner, invalidates this join.
    if(hash(record)!==archive.documentFingerprints.get(id))throw Error('Source database fingerprint '+id);
    joins.set(id,{pack,file:loc.file,rootId,itemPath,archiveFingerprint:archive.documentFingerprints.get(id)});
    documents++;
    for(const child of record.items??[])visit(child,child.id,rootId,id,[...itemPath,child.sourceId]);
   };
   for(const id of ids){visit(shard.records[id],id,id,null,[]);roots++;}
  }
  if(roots!==source.rootDocuments||documents!==source.documents)throw Error('Source database document census '+pack);
  counts.push({pack,roots,documents,shards:entry.files.length});
 }
 const unindexedFiles=fs.readdirSync(dir).filter(f=>f.endsWith('.json')&&!seenFiles.has(f)).sort(cmp);
 if(unindexedFiles.length)throw Error('Unindexed source database shards: '+unindexedFiles.join(','));
 const expected=new Set(expectedPacks),committed=new Set(counts.map(c=>c.pack));
 if(requiredPacks&&requiredPacks.some(p=>!committed.has(p)))throw Error('Missing required committed source database packs');
 return {joins,summary:{revision,scope:'exact archive identity and fingerprint only; not runtime availability',committedPacks:counts,
  missingGeneratedPacks:[...expected].filter(p=>!committed.has(p)).sort(cmp),missingCommittedPacks:committedPacks.filter(p=>!committed.has(p)).sort(cmp),additionalCommittedPacks:[...committed].filter(p=>!expected.has(p)).sort(cmp),
  rootCount:counts.reduce((n,p)=>n+p.roots,0),documentCount:joins.size}};
}
