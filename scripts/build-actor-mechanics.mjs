// Build complete, source-owned actor mechanics databases from the pinned archive.
// Retain descriptions, rule elements, DCs, damage components, spellcasting and
// embedded equipment. No display-name deduplication or inferred automation.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {offlineDatabaseOutput,requireFreshReviewDirectory} from './build-source-databases.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const actorTypes=new Set(['npc','hazard','vehicle','character','familiar','army','loot']);
const glossaryPacks=['bestiary-ability-glossary-srd','bestiary-family-ability-glossary','bestiary-effects'];
export function projectActorRecords(roots,pack){
 const actors=[],items=[],seen=new Set();
 function visit(r,parent,owner){
  const expected=parent?parent.id+'/item:'+r.sourceId:pack+':'+r.sourceId;
  if(r.id!==expected||r.parentId!==(parent?.id??null)||r.pack!==pack||seen.has(r.id)||!r.system||!['ORC','OGL'].includes(r.license))throw Error('Invalid actor source '+r.id);
  seen.add(r.id);
  const {items:children=[],...record}=r;
  const childIds=children.map(c=>c.id);
  if(parent)items.push([r.id,{...record,ownerId:owner,childIds}]);
  else actors.push([r.id,{...record,childIds}]);
  for(const child of children)visit(child,r,owner);
 }
 for(const r of roots)if(actorTypes.has(r.type)||Array.isArray(r.items))visit(r,null,r.id);
 return {actors:actors.sort(([a],[b])=>cmp(a,b)),items:items.sort(([a],[b])=>cmp(a,b))};
}
export function buildActorDatabases(archive,output,{check=false}={}){
 const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
 if(!check)requireFreshReviewDirectory(output,'Unexpected stale actor database');
 const index={revision:manifest.revision,packs:{},glossaries:{},totals:{actors:0,embedded:0,glossaryRecords:0}};
 const expectedFiles=new Set();
 function write(file,value){
  expectedFiles.add(file);
  const bytes=JSON.stringify(value)+'\n',dest=path.join(output,file);
  if(check){if(fs.readFileSync(dest,'utf8')!==bytes)throw Error('Stale actor database '+file);}
  else fs.writeFileSync(dest,bytes);
 }
 // Scan every archive pack, not just books already displayed in the app.
 // Mixed packs and standalone adventures can also contain actor documents.
 for(const p of manifest.packs){
  if(!p.rootDocuments)continue;
  const rows=readSourcePacks(archive,manifest,[p.pack]);
  const {actors,items}=projectActorRecords(rows,p.pack);
  if(!actors.length)continue;
  const files=[],typeCounts={};
  for(const [,r] of items)typeCounts[r.type]=(typeCounts[r.type]??0)+1;
  // Bounded shards for later lazy loading, no giant default-client import.
  for(const [kind,records] of [['actors',actors],['embedded',items]]){
   for(let i=0;i<records.length;i+=200){
    const part=records.slice(i,i+200),file=p.pack+'-'+kind+'-'+String(i/200+1).padStart(3,'0')+'.json';
    write(file,{revision:manifest.revision,pack:p.pack,kind,records:Object.fromEntries(part)});
    files.push({file,kind,count:part.length,firstId:part[0][0],lastId:part.at(-1)[0]});
   }
  }
  index.packs[p.pack]={actors:actors.length,embedded:items.length,typeCounts,files};
  index.totals.actors+=actors.length;index.totals.embedded+=items.length;
 }
 for(const pack of glossaryPacks){
  const rows=readSourcePacks(archive,manifest,[pack]).sort((a,b)=>cmp(a.id,b.id));
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate glossary ID '+pack);
  const file=pack+'.json';
  write(file,{revision:manifest.revision,pack,records:Object.fromEntries(rows.map(r=>[r.id,r]))});
  index.glossaries[pack]={file,count:rows.length};index.totals.glossaryRecords+=rows.length;
 }
 write('index.json',index);
 for(const file of fs.readdirSync(output))if(file.endsWith('.json')&&!expectedFiles.has(file)){
  throw Error('Unexpected stale actor database '+file+'; use a dedicated fresh review directory');
 }
 return index;
}
export function actorDatabaseOptions(args,root){
 const flags=new Set();let out;
 for(let i=0;i<args.length;i++){
  const flag=args[i];
  if(!['--out','--check'].includes(flag)||flags.has(flag))throw Error('Usage: build-actor-mechanics.mjs --out OFFLINE_DIRECTORY [--check]');
  flags.add(flag);
  if(flag==='--out'){if(!args[i+1]||args[i+1].startsWith('--'))throw Error('--out requires an offline directory');out=args[++i];}
 }
 if(!out)throw Error('Actor mechanics review requires explicit --out OFFLINE_DIRECTORY');
 return {output:offlineDatabaseOutput(out,root),check:flags.has('--check')};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const {output,check}=actorDatabaseOptions(process.argv.slice(2),root);
 const index=buildActorDatabases(path.join(root,'data/pf2e-source'),output,{check});
 console.log(JSON.stringify(index.totals));
}
