// Generate an archive-backed candidate; never overwrite committed snapshots.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {packs,creatureMechanicalFacts,creatureRawRules} from './build-pf2e-bestiary.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snapshots=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8'));
const bytes=fs.readFileSync(path.join(compact,'creatures.json'));
const meta=snapshots.datasets['creatures.json'];
if(meta.upstreamRevision!==manifest.revision||createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Creature snapshot/archive revision or hash mismatch');
const current=JSON.parse(bytes),sources=readSourcePacks(archive,manifest,packs),byId=new Map(sources.map(r=>[r.id,r]));
if(byId.size!==sources.length||new Set(current.map(r=>r.id)).size!==current.length||current.length!==meta.count)throw Error('Invalid creature identities');
const toDoc=r=>({_id:r.sourceId,name:r.name,type:r.type,system:r.system,items:r.items?.map(toDoc)});
const result=current.map(r=>{
 const source=byId.get(r.id);
 if(!source||source.name!==r.name||source.license!==r.license||source.type!=='npc')throw Error('Creature source mismatch '+r.id);
 const d=toDoc(source);
 return {...r,...creatureMechanicalFacts(d),rawRules:creatureRawRules(d)};
});
const out=process.argv[2];
if(!out)throw Error('Specify a candidate output path outside the compact snapshot directory');
const resolved=path.resolve(out);
if(resolved===compact||resolved.startsWith(compact+path.sep))throw Error('Candidate must not overwrite committed compendium');
fs.writeFileSync(resolved,JSON.stringify(result));
console.log('Enriched '+result.length+' existing creature records; original fields unchanged.');
