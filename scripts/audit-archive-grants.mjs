// Audit a committed archive, with exact name resolution matching the
// pinned Foundry source compiler. The report is evidence, not permission.
import fs from 'node:fs';
import path from 'node:path';
import {buildSourceReferenceIndex,resolveSourceReference,auditGrantReferences} from './foundry-source-references.mjs';
const [dir,out,catalogPath]=process.argv.slice(2);
if(!dir||!out||!catalogPath)throw Error('Usage: node scripts/audit-archive-grants.mjs <archive> <report> <reviewed-class-catalog>');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const records=manifest.packs.flatMap(p=>p.source.files.flatMap(f=>fs.readFileSync(path.join(dir,f.file),'utf8').trimEnd().split('\n').map(JSON.parse)));
const snapshot={packs:manifest.packs.map(p=>p.pack),records};
const mapping=Object.fromEntries(manifest.packs.map(p=>[p.pack,p.collection]));
const index=buildSourceReferenceIndex(snapshot,mapping,{allowSourceNames:true});
const result=auditGrantReferences(snapshot,mapping,{allowSourceNames:true});
const reviewed=JSON.parse(fs.readFileSync(catalogPath,'utf8'));
if(reviewed.revision!==manifest.revision)throw Error('Catalog revision mismatch');
const ids=new Set(reviewed.nodes.map(n=>n.id));
for(const node of reviewed.nodes){
 const source=index.records.get(node.id);
 if(!source||source.name!==node.name||source.type!==node.kind||!['ORC','OGL'].includes(source.license))throw Error('Invalid reviewed source '+node.id);
 for(const edge of node.grants){
   if(!ids.has(edge.targetId))throw Error('Missing reviewed edge target');
   let raw,level;
   if(node.kind==='class'){
     const key=edge.id.slice((node.id+'/item:').length);
     raw=source.system.items?.[key];level=raw?.level;
   }else{
     const key=Number(edge.id.slice((node.id+'/rule:').length));
     raw=source.system.rules?.[key];
     if(raw?.key!=='GrantItem'||Object.keys(raw).some(k=>!['key','uuid'].includes(k)))throw Error('Unsupported reviewed GrantItem '+edge.id);
     level=1;
   }
   if(raw?.uuid!==edge.reference||level!==edge.minLevel||resolveSourceReference(index,raw.uuid).id!==edge.targetId)throw Error('Reviewed edge does not match raw source '+edge.id);
 }
}
const report={schemaVersion:1,revision:manifest.revision,previous:manifest.grants.counts,counts:result.counts,reasons:result.reasons,reviewedClassNodes:reviewed.nodes.length,reviewedClassEdges:reviewed.nodes.reduce((n,r)=>n+r.grants.length,0),occurrences:result.occurrences};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,occurrences:undefined},null,2));
