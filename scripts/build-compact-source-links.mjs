// Adopt explicit pinned source identities only when every projected field matches.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {projectCompactFeat} from './foundry-compact-feat-projection.mjs';
import {projectCompactSpell,legacySpellHeightening} from './foundry-compact-spell-projection.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),archive=path.join(root,'data/pf2e-source'),compact=path.join(root,'src/data/compendium');
const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
const snapshots=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8'));
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
for(const [pack,project] of [['feats',projectCompactFeat],['spells',projectCompactSpell]]){
 const filename=pack+'.json',bytes=fs.readFileSync(path.join(compact,filename)),meta=snapshots.datasets[filename];
 if(createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Snapshot integrity '+filename);
 const display=JSON.parse(bytes);
 if(Object.keys(display).length!==meta.count)throw Error('Snapshot count '+filename);
 const byName=new Map();
 for(const r of readSourcePacks(archive,manifest,[pack])){
  const k=r.name.trim().toLowerCase(),a=byName.get(k)??[];a.push(r);byName.set(k,a);
 }
 const matches={},mismatches={},corrections={};
 for(const [key,c] of Object.entries(display)){
  const {sourceId,...fields}=c;
  const candidates=(byName.get(c.n.trim().toLowerCase())??[]).filter(r=>r.type===(pack==='feats'?'feat':'spell')&&r.publication.title===c.src&&!!r.publication.remaster===!!c.rm&&(sourceId===undefined||sourceId===r.id));
  const exact=candidates.filter(r=>equal(project(r),fields));
  if(exact.length===1)matches[key]=exact[0].id;
  else if(pack==='spells'&&exact.length===0&&candidates.length===1){
   const source=candidates[0],expected=project(source),legacy=legacySpellHeightening(source),{hi,...rest}=expected;
   const reconstructed=legacy===undefined?rest:{...rest,hi:legacy};
   if(equal(reconstructed,fields)){
     matches[key]=source.id;
     corrections[key]={sourceId:source.id,hi:hi??null};
   }else mismatches[key]={candidateIds:candidates.map(r=>r.id).sort(),exactIds:[]};
  }else mismatches[key]={candidateIds:candidates.map(r=>r.id).sort(),exactIds:exact.map(r=>r.id).sort()};
 }
 const dest=path.join(compact,pack+'-source-links.json'),value=JSON.stringify({revision:manifest.revision,evidence:'unique-exact-compact-projection',matches,mismatches,...(pack==='spells'?{corrections}:{})});
 if(process.argv.includes('--check')){if(fs.readFileSync(dest,'utf8')!==value)throw Error('Stale source links '+pack);}else fs.writeFileSync(dest,value);
 console.log(pack+': '+Object.keys(matches).length+' source links; '+Object.keys(corrections).length+' proven heightening corrections; '+Object.keys(mismatches).length+' require review.');
}
