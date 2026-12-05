// Index the existing source archive without copying the mechanical documents.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const hash=x=>createHash('sha256').update(x).digest('hex');
function checkedShard(root,f){
 if(typeof f.file!=='string'||! /^[A-Za-z0-9_-]+\.jsonl$/.test(f.file))throw Error('Invalid shard filename');
 const b=fs.readFileSync(path.join(root,f.file));
 if(b.length!==f.bytes||hash(b)!==f.sha256)throw Error('Source shard integrity '+f.file);
 return b;
}
export function buildMechanicalSourceIndex(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 if(manifest.schemaVersion!==1||manifest.upstream!=='foundryvtt/pf2e'||!Array.isArray(manifest.packs))throw Error('Invalid source archive');
 const records=Object.create(null),shards=Object.create(null);
 let roots=0,documents=0,rules=0;
 for(const p of manifest.packs){
   let packRoots=0,packDocs=0,packRules=0;
   for(const f of p.source.files){
     if(Object.hasOwn(shards,f.file))throw Error('Duplicate source shard '+f.file);
     const b=checkedShard(root,f);
     shards[f.file]={bytes:f.bytes,sha256:f.sha256,pack:p.pack};
     let offset=0,count=0;
     while(offset<b.length){
       const nl=b.indexOf(10,offset),end=nl<0?b.length:nl;
       if(end===offset)throw Error('Blank archive record '+f.file);
       const rootRecord=JSON.parse(b.subarray(offset,end).toString('utf8'));
       const visit=(r,parent=null,itemPath=[])=>{
         const expected=parent?parent.id+'/item:'+r.sourceId:p.pack+':'+r.sourceId;
         if(typeof r.sourceId!=='string'||!r.sourceId||r.id!==expected||r.pack!==p.pack||r.parentId!==(parent?.id??null)||Object.hasOwn(records,r.id)||!['ORC','OGL'].includes(r.license)||!r.system||typeof r.system!=='object')throw Error('Invalid or duplicate source '+r.id);
         records[r.id]={file:f.file,offset,length:end-offset,rootId:rootRecord.id,itemPath,type:r.type};
         packDocs++;packRules+=Array.isArray(r.system.rules)?r.system.rules.length:0;
         for(const child of r.items??[])visit(child,r,[...itemPath,child.sourceId]);
       };
       visit(rootRecord);count++;offset=end+1;
     }
     if(count!==f.records)throw Error('Source row count '+f.file);
     packRoots+=count;
   }
   if(packRoots!==p.rootDocuments||packRoots!==p.source.count||packDocs!==p.documents||packRules!==p.ruleElements)throw Error('Source census '+p.pack);
   roots+=packRoots;documents+=packDocs;rules+=packRules;
 }
 if(roots!==manifest.totals.rootDocuments||documents!==manifest.totals.documents||rules!==manifest.totals.ruleElements)throw Error('Archive census mismatch');
 return {schemaVersion:1,revision:manifest.revision,roots,documents,rules,shards,records};
}
export function readIndexedSource(root,index,id){
 if(!Object.hasOwn(index.records,id))return null;
 const loc=index.records[id],shard=index.shards[loc.file];
 if(!shard||!Number.isSafeInteger(loc.offset)||!Number.isSafeInteger(loc.length)||loc.offset<0||loc.length<=0||loc.offset+loc.length>shard.bytes)throw Error('Invalid source location '+id);
 const b=checkedShard(root,{file:loc.file,...shard});
 let r=JSON.parse(b.subarray(loc.offset,loc.offset+loc.length).toString('utf8'));
 if(r.id!==loc.rootId)throw Error('Invalid source root '+id);
 for(const key of loc.itemPath){
   const matches=(r.items??[]).filter(x=>x.sourceId===key);
   if(matches.length!==1)throw Error('Ambiguous embedded item '+id);
   r=matches[0];
 }
 if(r.id!==id)throw Error('Source identity mismatch '+id);
 return r;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [root,out]=process.argv.slice(2);
 if(!root||!out)throw Error('Usage: node scripts/build-mechanical-source-index.mjs <archive> <index.json>');
 const index=buildMechanicalSourceIndex(root);
 fs.writeFileSync(out,JSON.stringify(index));
 console.log('Indexed '+index.documents+' source documents, including '+(index.documents-index.roots)+' embedded records.');
}
