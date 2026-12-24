// Deterministic supplement for all playable equipment, using authoritative source IDs.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snap=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8')).datasets['equipment.json'];
const bytes=fs.readFileSync(path.join(compact,'equipment.json'));
if(snap.upstreamRevision!==manifest.revision||createHash('sha256').update(bytes).digest('hex')!==snap.sha256)throw Error('Equipment snapshot/archive integrity');
const display=JSON.parse(bytes),sources=readSourcePacks(archive,manifest,['equipment']),byId=new Map(display.map(r=>[r.id,r])),facts=[];
if(display.length!==snap.count||byId.size!==display.length)throw Error('Equipment identity/count mismatch');
const projected=new Set(["description","publication","level","traits","price","bulk","usage","category","group","baseItem","damage","acBonus","dexCap","checkPenalty","speedPenalty","strength","hardness","hp","range","reload","runes","uses","splashDamage","bonusDamage","material","capacity"]);
for(const r of sources){
 const c=byId.get(r.id);if(!c)continue;
 if(r.name!==c.n||r.license!==c.license||r.type!==c.type)throw Error('Equipment source mismatch '+r.id);
 const s=r.system,system=Object.fromEntries(Object.entries(s).filter(([k])=>!projected.has(k)));
 const sourceReferences=[...new Set(String(s.description?.value??'').match(/@(?:UUID|Localize|Check|Damage|Template)\[[^\]]+\]/g)??[])];
 facts.push([r.id,{system,...(sourceReferences.length?{sourceReferences}:{})}]);
}
if(facts.length!==display.length||new Set(facts.map(([id])=>id)).size!==display.length)throw Error('Unmatched equipment IDs');
facts.sort(([a],[b])=>a<b?-1:a>b?1:0);
const output=path.join(compact,'equipment-facts'),check=process.argv.includes('--check');
if(!check)fs.mkdirSync(output,{recursive:true});
for(let i=0;i<facts.length;i+=500){
 const file='equipment-'+String(i/500+1).padStart(2,'0')+'.json',dest=path.join(output,file),value=JSON.stringify({revision:manifest.revision,records:Object.fromEntries(facts.slice(i,i+500))});
 if(check){if(fs.readFileSync(dest,'utf8')!==value)throw Error('Stale equipment facts '+file);}else fs.writeFileSync(dest,value);
}
// A shard the index does not load would silently drop its records.
const shards=Math.ceil(facts.length/500),index=fs.readFileSync(path.join(output,'index.ts'),'utf8');
for(let i=0;i<shards;i++)if(!index.includes("import shard"+i+" from './equipment-"+String(i+1).padStart(2,'0')+".json'")||!new RegExp('\\bshard'+i+'\\.records\\b').test(index))throw Error('equipment-facts/index.ts does not load shard '+(i+1)+' of '+shards);
console.log((check?'Verified':'Generated')+' '+facts.length+' equipment source supplements.');
