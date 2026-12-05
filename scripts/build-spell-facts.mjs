// Deterministic structured spell database, including rituals and alternate printings.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snap=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8')).datasets['spells.json'];
const bytes=fs.readFileSync(path.join(compact,'spells.json'));
if(createHash('sha256').update(bytes).digest('hex')!==snap.sha256)throw Error('Spell snapshot integrity');
const display=JSON.parse(bytes),sources=readSourcePacks(archive,manifest,['spells']).filter(r=>r.type==='spell');
if(Object.keys(display).length!==snap.count||new Set(sources.map(r=>r.id)).size!==sources.length)throw Error('Spell identity/count mismatch');
const byName=new Map();
for(const r of sources){const k=r.name.trim().toLowerCase(),a=byName.get(k)??[];a.push(r);byName.set(k,a);}
const facts=sources.map(r=>[r.id,{name:r.name,system:Object.fromEntries(Object.entries(r.system).filter(([k])=>k!=='description'))}]).sort(([a],[b])=>a<b?-1:a>b?1:0);
const evidence={};
for(const [key,c] of Object.entries(display)){
 const matches=(byName.get(c.n.trim().toLowerCase())??[]).filter(r=>r.publication.title===c.src&&!!r.publication.remaster===!!c.rm);
 evidence[key]={candidateIds:matches.map(r=>r.id).sort(),status:matches.length===1?'unique-name-publication-candidate':matches.length?'ambiguous':'unmatched'};
}
const output=path.join(compact,'spell-facts'),check=process.argv.includes('--check');
if(!check)fs.mkdirSync(output,{recursive:true});
function write(file,records){
 const value=JSON.stringify({revision:manifest.revision,records}),dest=path.join(output,file);
 if(check){if(fs.readFileSync(dest,'utf8')!==value)throw Error('Stale spell facts '+file);}else fs.writeFileSync(dest,value);
}
for(let i=0;i<facts.length;i+=400)write('spells-'+String(i/400+1).padStart(2,'0')+'.json',Object.fromEntries(facts.slice(i,i+400)));
write('source-candidates.json',evidence);
console.log((check?'Verified':'Generated')+' '+facts.length+' structured spell source records.');
