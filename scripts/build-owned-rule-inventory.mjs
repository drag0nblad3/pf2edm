// Reproducible owned rule inventory; full rule lists, never an admission list.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const manifest=JSON.parse(read('data/pf2e-source/manifest.json'));
const packs=new Set(['feats','class-features','ancestry-features','equipment']);
const records=[];
for(const pack of manifest.packs.filter(p=>packs.has(p.pack))){
 for(const shard of pack.source.files){
  const bytes=read('data/pf2e-source/'+shard.file);
  if(bytes.length!==shard.bytes||createHash('sha256').update(bytes).digest('hex')!==shard.sha256)throw Error('Archive fingerprint mismatch '+shard.file);
  const lines=bytes.toString('utf8').trim().split('\n');
  if(lines.length!==shard.records)throw Error('Archive record count mismatch '+shard.file);
  for(const line of lines){
   const d=JSON.parse(line);
   if(d.parentId!==null||!Array.isArray(d.system?.rules)||!d.system.rules.length)continue;
   records.push({id:d.id,name:d.name,type:d.type,file:d.file,parentId:d.parentId,publication:d.publication,level:d.system?.level?.value,system:{actionType:d.system?.actionType??{value:'unknown'},rules:d.system?.rules}});
  }
 }
}
records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
if(new Set(records.map(d=>d.id)).size!==records.length)throw Error('Duplicate source ID');
const content=JSON.stringify({schemaVersion:1,upstream:'foundryvtt/pf2e',revision:manifest.revision,records})+'\n';
const dest=new URL('src/data/compendium/owned-rule-inventory.json',root);
if(process.argv.includes('--check')){
 if(readFileSync(dest,'utf8')!==content)throw Error('Stale owned rule inventory; regenerate from pinned archive');
}else writeFileSync(dest,content);
console.log('Owned rule inventory: '+records.length+' complete rule-bearing roots');
