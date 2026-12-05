// Source-ID keyed, checked-in mechanical supplements for existing playable creatures.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs,creatureMechanicalFacts} from './build-pf2e-bestiary.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snapshots=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8'));
const bytes=fs.readFileSync(path.join(compact,'creatures.json'));
const meta=snapshots.datasets['creatures.json'];
if(meta.upstreamRevision!==manifest.revision||createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Creature snapshot/archive revision or hash mismatch');
const current=JSON.parse(bytes),sources=readSourcePacks(archive,manifest,packs),byId=new Map(sources.map(r=>[r.id,r]));
if(byId.size!==sources.length||new Set(current.map(r=>r.id)).size!==current.length||current.length!==meta.count)throw Error('Invalid creature identities');
const output=path.join(compact,'creature-facts'),check=process.argv.includes('--check');
if(!check)fs.mkdirSync(output,{recursive:true});
const records=new Map(packs.map(p=>[p,[]]));
for(const r of current){
 const source=byId.get(r.id);
 if(!source||source.name!==r.name||source.license!=='ORC'||source.type!=='npc')throw Error('Creature source mismatch '+r.id);
 const facts=creatureMechanicalFacts({system:source.system});
 if(!['str','dex','con','int','wis','cha'].every(k=>Number.isFinite(facts.attributes[k])))throw Error('Missing creature ability modifier '+r.id);
 if(Number.isFinite(r.intelligenceMod)&&r.intelligenceMod!==facts.attributes.int)throw Error('Creature Intelligence drift '+r.id);
 records.get(source.pack).push([r.id,facts]);
}
for(const [pack,rows] of records){
 rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
 const value=JSON.stringify({revision:manifest.revision,records:Object.fromEntries(rows)}),file=path.join(output,pack+'.json');
 if(check){if(fs.readFileSync(file,'utf8')!==value)throw Error('Stale creature facts '+file);}else fs.writeFileSync(file,value);
}
console.log((check?'Verified':'Generated')+' mechanical facts for '+current.length+' creatures.');
