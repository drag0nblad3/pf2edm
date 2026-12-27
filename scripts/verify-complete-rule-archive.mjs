import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {revision} from './build-pf2e-bestiary.mjs';
import {PINNED_SIDE_FILES,loadPinnedSideFile} from './primitive-localization-source.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
export function verifyCompleteArchive(dir){
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 if(manifest.schemaVersion!==1||manifest.upstream!=='foundryvtt/pf2e'||manifest.revision!==revision||!Array.isArray(manifest.packs))throw Error('Invalid archive manifest');
 const expected=new Set(['manifest.json']),ids=new Set(),packs=new Set();
 let roots=0,documents=0,rules=0,exclusions=0;
 const read=(section,visit)=>{
   let count=0;
   for(const entry of section.files){
     if(!/^[a-zA-Z0-9_-]+\.jsonl$/.test(entry.file)||expected.has(entry.file))throw Error('Invalid or duplicate archive filename '+entry.file);
     expected.add(entry.file);
     const bytes=fs.readFileSync(path.join(dir,entry.file));
     if(bytes.length!==entry.bytes||hash(bytes)!==entry.sha256)throw Error('Archive checksum mismatch '+entry.file);
     const lines=bytes.toString('utf8').trimEnd().split('\n');
     if(lines.length!==entry.records)throw Error('Archive row mismatch '+entry.file);
     for(const line of lines)visit(JSON.parse(line));
     count+=lines.length;
   }
   if(count!==section.count)throw Error('Archive section count mismatch');
   return count;
 };
 for(const p of manifest.packs){
   if(packs.has(p.pack))throw Error('Duplicate pack '+p.pack);packs.add(p.pack);
   let d=0,r=0;
   const visit=(record,parent=null)=>{
     if(record.pack!==p.pack||record.parentId!==(parent?.id??null)||record.id!==(parent?parent.id+'/item:'+record.sourceId:p.pack+':'+record.sourceId)||ids.has(record.id)||!['ORC','OGL'].includes(record.license)||!record.system||typeof record.system!=='object')throw Error('Invalid archive source '+record.id);
     ids.add(record.id);d++;
     if(Array.isArray(record.system.rules))r+=record.system.rules.length;
     for(const child of record.items??[])visit(child,record);
   };
   const n=read(p.source,x=>visit(x));const e=read(p.rejects,()=>{});
   if(n!==p.rootDocuments||d!==p.documents||r!==p.ruleElements||e!==p.exclusions)throw Error('Archive pack count mismatch '+p.pack);
   roots+=n;documents+=d;rules+=r;exclusions+=e;
 }
 let resolved=0,unresolved=0,disabled=0;
 read(manifest.grants,g=>{
   if(!ids.has(g.sourceId))throw Error('Missing grant source');
   if(g.status==='resolved-source'){if(!ids.has(g.targetId))throw Error('Missing resolved grant target');resolved++;}
   else if(g.status==='disabled')disabled++;else if(g.status==='unresolved')unresolved++;else throw Error('Unknown grant status');
 });
 const actual={packs:packs.size,rootDocuments:roots,documents,ruleElements:rules,exclusions};
 for(const [key,n] of Object.entries(actual))if(manifest.totals[key]!==n)throw Error('Archive total mismatch '+key);
 if(resolved!==manifest.grants.counts.resolvedSource||unresolved!==manifest.grants.counts.unresolved||disabled!==manifest.grants.counts.disabled)throw Error('Grant audit count mismatch');
 // A few Foundry files sit beside the archive, outside its manifest. Each is
 // pinned by its own Git blob, which this checks.
 for(const name of Object.keys(PINNED_SIDE_FILES))if(fs.existsSync(path.join(dir,name))){loadPinnedSideFile(path.join(dir,name),manifest.revision);expected.add(name);}
 for(const name of fs.readdirSync(dir))if(!expected.has(name))throw Error('Unexpected archive entry '+name);
 console.log('Verified archive '+JSON.stringify(actual)+'; '+resolved+' resolved grant references.');
 return actual;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))verifyCompleteArchive(process.argv[2]);
