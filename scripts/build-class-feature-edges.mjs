// Preserve actual class-to-feature progression edges, not display-name guesses.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const manifest=JSON.parse(read('data/pf2e-source/manifest.json'));
function pack(name){
 const p=manifest.packs.find(p=>p.pack===name);
 if(!p)throw Error('Missing pack '+name);
 return p.source.files.flatMap(shard=>{
  const bytes=read('data/pf2e-source/'+shard.file);
  if(bytes.length!==shard.bytes||createHash('sha256').update(bytes).digest('hex')!==shard.sha256)throw Error('Archive fingerprint mismatch '+shard.file);
  const lines=bytes.toString('utf8').trim().split('\n');
  if(lines.length!==shard.records)throw Error('Archive record count mismatch '+shard.file);
  return lines.map(line=>JSON.parse(line));
 });
}
const features=pack('class-features'),classes=pack('classes'),records=[];
for(const c of classes)for(const [edge,x] of Object.entries(c.system.items??{})){
 const m=/^Compendium\.pf2e\.classfeatures\.Item\.(.+)$/.exec(x.uuid??'');
 const hits=m?features.filter(f=>f.name===m[1]||f.sourceId===m[1]):[];
 if(hits.length!==1)throw Error('Unresolved class progression '+c.id+':'+edge);
 const f=hits[0];
 records.push({classId:c.id,className:c.name,edge,name:x.name,level:x.level,id:f.id,sourceName:f.name,sourceBook:f.publication.title,sourceLevel:f.system.level?.value,actionType:f.system.actionType?.value});
}
records.sort((a,b)=>a.classId<b.classId?-1:a.classId>b.classId?1:a.edge<b.edge?-1:a.edge>b.edge?1:0);
const content=JSON.stringify({schemaVersion:1,revision:manifest.revision,records})+'\n';
const dest=new URL('src/data/compendium/class-feature-edges.json',root);
if(process.argv.includes('--check')){
 if(readFileSync(dest,'utf8')!==content)throw Error('Stale class feature edges');
}else writeFileSync(dest,content);
console.log('Class feature edges: '+records.length);
