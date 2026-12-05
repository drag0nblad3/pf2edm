// Preserve structured feat mechanics independently of the name-keyed display view.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snap=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8')).datasets['feats.json'];
const bytes=fs.readFileSync(path.join(compact,'feats.json'));
if(createHash('sha256').update(bytes).digest('hex')!==snap.sha256)throw Error('Feat snapshot integrity');
const display=JSON.parse(bytes),sources=readSourcePacks(archive,manifest,['feats']).filter(r=>r.type==='feat');
if(Object.keys(display).length!==snap.count||new Set(sources.map(r=>r.id)).size!==sources.length)throw Error('Feat identity/count mismatch');
const omitted=new Set(["description","publication","level","category","traits"]);
const byName=new Map(),facts=[];
for(const r of sources){
 const s=r.system,system=Object.fromEntries(Object.entries(s).filter(([k])=>!omitted.has(k)));
 const sourceReferences=[...new Set(String(s.description?.value??'').match(/@UUID\[[^\]]+\]/g)??[])];
 facts.push([r.id,{name:r.name,system,...(sourceReferences.length?{sourceReferences}:{})}]);
 const k=r.name.trim().toLowerCase(),a=byName.get(k)??[];a.push(r);byName.set(k,a);
}
facts.sort(([a],[b])=>a<b?-1:a>b?1:0);
const evidence={};
for(const [key,c] of Object.entries(display))evidence[key]=(byName.get(c.n.trim().toLowerCase())??[]).filter(r=>r.publication.title===c.src&&!!r.publication.remaster===!!c.rm).map(r=>r.id).sort();
const output=path.join(compact,'feat-facts'),check=process.argv.includes('--check');
if(!check)fs.mkdirSync(output,{recursive:true});
function write(file,records){
 const value=JSON.stringify({revision:manifest.revision,records}),dest=path.join(output,file);
 if(check){if(fs.readFileSync(dest,'utf8')!==value)throw Error('Stale feat facts '+file);}else fs.writeFileSync(dest,value);
}
for(let i=0;i<facts.length;i+=800)write('feats-'+String(i/800+1).padStart(2,'0')+'.json',Object.fromEntries(facts.slice(i,i+800)));
write('source-candidates.json',evidence);
console.log((check?'Verified':'Generated')+' '+facts.length+' feat source supplements.');
