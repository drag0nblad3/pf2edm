// Offline projection from the committed complete source archive. Never fetches upstream.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const selectors=new Set(["acrobatics","arcana","athletics","crafting","deception","diplomacy","intimidation","medicine","nature","occultism","performance","religion","society","stealth","survival","thievery","perception"]);
const eligible=rule=>rule?.key==='FlatModifier'&&rule.type==='item'&&Number.isSafeInteger(rule.value)&&rule.value!==0&&rule.ignored!==true&&typeof rule.selector==='string'&&selectors.has(rule.selector)&&(!Object.hasOwn(rule,'predicate')||Array.isArray(rule.predicate)&&rule.predicate.length===0)&&Object.keys(rule).every(k=>['key','selector','type','value','predicate','ignored'].includes(k));
export function projectWornItems(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 if(manifest.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(manifest.revision))throw Error('Invalid source archive');
 const pack=manifest.packs.find(p=>p.pack==='equipment');
 if(!pack)throw Error('Missing equipment archive');
 const records=[];
 for(const f of pack.source.files){
   const bytes=fs.readFileSync(path.join(root,f.file));
   if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive hash mismatch: '+f.file);
   for(const line of bytes.toString('utf8').trim().split('\n')){
     const x=JSON.parse(line);
     if(x.type!=='equipment'||x.parentId||!x.system?.usage?.value?.startsWith('worn')||!['ORC','OGL'].includes(x.license)||!Array.isArray(x.system.rules))continue;
     const modifiers=x.system.rules.flatMap((rule,index)=>eligible(rule)?[{index,selector:rule.selector,value:rule.value}]:[]);
     if(modifiers.length)records.push({id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,modifiers,unhandled:x.system.rules.filter(rule=>rule.ignored!==true&&!eligible(rule)).length});
   }
 }
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(new Set(records.map(x=>x.id)).size!==records.length||!records.length)throw Error('Invalid equipment projection');
 return {schemaVersion:1,revision:manifest.revision,records};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const data=projectWornItems('data/pf2e-source');
 const output='src/data/compendium/runtime-worn-item-rules.json';
 const json=JSON.stringify(data,null,2)+'\n';
 if(process.argv.includes('--check')){if(fs.readFileSync(output,'utf8')!==json)throw Error('Stale runtime worn item catalog');}
 else fs.writeFileSync(output,json);
 console.log(data.records.length+' worn item modifier sources');
}
