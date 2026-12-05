// Offline audit: compact record identity and source field availability, not rules execution.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {projectCompactFeat} from './foundry-compact-feat-projection.mjs';
import {packs as creaturePacks,convert as convertCreature} from './build-pf2e-bestiary.mjs';
import {convertEquipment} from './build-pf2e-equipment.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>createHash('sha256').update(x).digest('hex');
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).filter(k=>x[k]!==undefined).map(k=>[k,canon(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const inc=(o,k)=>{o[k]=(o[k]??0)+1;};
const nameKey=x=>String(x??'').trim().toLowerCase();
const get=(o,key)=>key.split('.').reduce((v,k)=>v?.[k],o);
const doc=r=>({_id:r.sourceId,name:r.name,type:r.type,system:r.system,items:r.items?.map(doc)});
const ordinary=r=>r.type==='feat'&&!['mythic','bonus'].includes(r.system.category)&&!r.file.split('/').includes('mythic')&&(r.system.level?.value??0)<=20;
export const datasets={
 'feats.json':{packs:['feats'],eligible:ordinary,project:r=>projectCompactFeat(doc(r))},
 'spells.json':{packs:['spells'],eligible:r=>r.type==='spell'&&!r.system.ritual&&!r.file.split('/').includes('rituals')&&((r.system.level?.value??1)<=10||r.system.traits?.value?.includes('cantrip'))},
 'equipment.json':{packs:['equipment'],eligible:r=>!!convertEquipment(doc(r)),project:r=>convertEquipment(doc(r)),id:true},
 'creatures.json':{packs:creaturePacks,eligible:r=>!!convertCreature(doc(r),r.pack),project:r=>convertCreature(doc(r),r.pack),id:true},
 'familiar-abilities.json':{packs:['familiar-abilities'],eligible:r=>r.type==='action'},
 'staves.json':{packs:['equipment'],eligible:r=>r.system.traits?.value?.includes('staff')},
 'tactics.json':{packs:['actions'],eligible:r=>r.system.traits?.value?.includes('tactic')}
};
// Only exact value equality earns preserved. Other fields remain partial or
// archive-only; a source key being present is not proof of native semantics.
const paths={
 'feats.json':{'level.value':'l','category':'c','traits.value':'t','traits.rarity':'ra','publication.title':'src'},
 'spells.json':{'traits.value':'t','traits.traditions':'tr','traits.rarity':'ra','time.value':'a','range.value':'rng','target.value':'tg','duration.value':'du','area.type':'ar.t','area.value':'ar.v','defense.save.statistic':'sv','defense.passive.statistic':'pd','publication.title':'src'},
 'equipment.json':{'level.value':'l','traits.value':'t','traits.rarity':'ra','publication.title':'src','price.value':'price','price.per':'pricePer','bulk.value':'bulk','usage.value':'usage','category':'category','group':'group','baseItem':'baseItem'},
 'creatures.json':{'details.level.value':'level','attributes.hp.max':'hp','attributes.ac.value':'ac','attributes.speed.value':'speed','attributes.speed.otherSpeeds':'alternateSpeeds','perception.mod':'perception','traits.value':'traits','traits.size.value':'size','traits.rarity':'rarity','details.publication.title':'source','abilities.int.mod':'intelligenceMod','details.languages.value':'languages','saves.fortitude.value':'saves.fortitude','saves.reflex.value':'saves.reflex','saves.will.value':'saves.will'},
 'familiar-abilities.json':{'traits.rarity':'ra','publication.title':'src'},
 'staves.json':{'level.value':'l','traits.rarity':'ra','publication.title':'src'},
 'tactics.json':{'publication.title':'src'}
};
const partial={
 'feats.json':new Set(['actionType','actions','description','prerequisites','frequency','trigger','requirements','publication']),
 'spells.json':new Set(['level','damage','heightening','defense','duration','description','publication']),
 'equipment.json':new Set(['description','publication']),
 'creatures.json':new Set(['attributes','abilities','skills','perception','saves','details','traits']),
 'familiar-abilities.json':new Set(['description','publication','traits']),
 'staves.json':new Set(['description','publication','traits']),
 'tactics.json':new Set(['description','publication','traits','actionType','actions'])
};
const statKeys=new Set(['damage','acBonus','dexCap','checkPenalty','speedPenalty','strength','hardness','hp','range','reload','runes','uses','splashDamage','bonusDamage','material','capacity']);
function fieldAudit(name,source,record){
 const out={};
 const mapping={...paths[name]};
 if(name==='creatures.json'){
   for(const k of ['str','dex','con','int','wis','cha'])mapping['abilities.'+k+'.mod']='attributes.'+k;
   for(const k of ['weaknesses','resistances','immunities'])mapping['attributes.'+k]='sourceDefenses.'+k;
 }
 if(name==='equipment.json')for(const k of statKeys)mapping[k]='stats.'+k;
 function walk(value,p){
   const retained=get(record.sourceMechanics?.system,p);
   if(retained!==undefined){out[p]=equal(retained,value)?'preserved':'different';return;}
   if(Object.hasOwn(mapping,p)){
     const v=get(record,mapping[p]);
     out[p]=v===undefined?'archive-only':equal(v,value)?'preserved':'different';
     return;
   }
   // Keep compound values intact unless explicitly mapped descendants exist.
   const nested=Object.keys(mapping).some(k=>k.startsWith(p+'.'));
   if(nested&&value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length){
     for(const k of Object.keys(value).sort(cmp))walk(value[k],p+'.'+k);
   }else out[p]=partial[name].has(p.split('.')[0])?'partial-or-derived':'archive-only';
 }
 for(const k of Object.keys(source.system).sort(cmp))walk(source.system[k],k);
 if(source.items?.length)out['embeddedItems']='partial-or-derived';
 if(name==='creatures.json'&&record.rawRules){
   const expected=convertCreature(doc(source),source.pack,{includeRawRules:true})?.rawRules;
   out['rawRules']=expected&&equal(expected,record.rawRules)?'preserved':'different';
 }
 return out;
}
export function auditDataset(name,data,sourceRows,revision,snapshotRevision){
 const cfg=datasets[name];if(!cfg)throw Error('Unknown dataset '+name);
 const rows=Array.isArray(data)?data.map(r=>[r.id,r]):Object.entries(data);
 const source=sourceRows.filter(r=>cfg.packs.includes(r.pack));
 const byId=new Map(source.map(r=>[r.id,r])),byName=new Map();
 if(byId.size!==source.length)throw Error('Duplicate archive identity in '+name);
 for(const r of source){const key=nameKey(r.name),xs=byName.get(key)??[];xs.push(r);byName.set(key,xs);}
 const linked=new Set(),candidateIds=new Set(),ambiguousIds=new Set(),counts={},fieldCounts={},results=[];
 for(const [key,r] of rows){
   const label=r.n??r.name,book=r.src??r.source;
   let matches=[],method;
   if(cfg.id||typeof r.sourceId==='string'){
     const id=cfg.id?r.id:r.sourceId;
     const hit=byId.get(id);matches=hit?[hit]:[];method='id';
   }else{
     matches=(byName.get(nameKey(label))??[]).filter(x=>cfg.eligible(x)&&x.publication?.title===book);
     const remaster=r.rm===undefined?matches:matches.filter(x=>!!x.publication?.remaster===!!r.rm);
     if(remaster.length)matches=remaster;
     if(cfg.project&&matches.length>1){
       const exact=matches.filter(x=>equal(cfg.project(x),r));
       if(exact.length)matches=exact;
     }
     method='name-publication-review';
   }
   const candidates=matches.map(x=>x.id).sort(cmp);
   for(const id of candidates)(matches.length>1?ambiguousIds:candidateIds).add(id);
   const chosen=matches.length===1?matches[0]:null;
   const status=!chosen?(matches.length?'ambiguous':'unmatched'):method==='id'?'id-linked':'candidate-only';
   inc(counts,status);
   const result={key,name:label,status,method,candidates};
   if(chosen){
     if(method==='id')linked.add(chosen.id);
     result.sourceId=chosen.id;
     result.fields=fieldAudit(name,chosen,r);
     result.ruleElements=Array.isArray(chosen.system.rules)?chosen.system.rules.length:0;
     result.embeddedItems=chosen.items?.length??0;
     result.sourceIdentityNameMatches=chosen.name===label;
     if(cfg.project){const expected=cfg.project(chosen);const {sourceId,sourceMechanics,...display}=r;result.projectionMatches=equal(expected,cfg.id?{...display,...(sourceId?{sourceId}:{})}:display);}
     for(const [field,status] of Object.entries(result.fields))inc(fieldCounts,field+':'+status);
   }
   results.push(result);
 }
 const sourceCoverage=source.map(r=>({id:r.id,name:r.name,eligible:!!cfg.eligible(r),status:linked.has(r.id)?'id-linked':candidateIds.has(r.id)?'candidate-only':ambiguousIds.has(r.id)?'ambiguous':'not-matched'})).sort((a,b)=>cmp(a.id,b.id));
 return {revision,snapshotRevision:snapshotRevision??null,revisionMatches:snapshotRevision===revision,counts,fieldCounts,records:results,sourceCoverage};
}
export function readSourcePacks(root,manifest,requested){
 const rows=[];
 for(const pack of requested){
   const p=manifest.packs.find(p=>p.pack===pack);
   if(!p)throw Error('Missing archive pack '+pack);
   let count=0;
   for(const f of p.source.files){
     if(path.basename(f.file)!==f.file)throw Error('Unsafe archive filename');
     const bytes=fs.readFileSync(path.join(root,f.file));
     if(hash(bytes)!==f.sha256||bytes.length!==f.bytes)throw Error('Archive integrity '+f.file);
     const lines=bytes.toString('utf8').trimEnd().split('\n').filter(Boolean);
     if(lines.length!==f.records)throw Error('Archive count '+f.file);
     for(const line of lines){const r=JSON.parse(line);if(r.pack!==pack||r.parentId!==null||r.id!==pack+':'+r.sourceId)throw Error('Invalid source '+r.id);rows.push(r);count++;}
   }
   if(count!==p.rootDocuments||count!==p.source.count)throw Error('Archive pack count '+pack);
 }
 return rows;
}
function readSupplement(compact,kind,revision){
 const dir=path.join(compact,kind+'-facts'),result=new Map();
 const pattern=new RegExp('^'+kind+'s?-\\d+\\.json
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const snapshots=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8'));
 const sources=readSourcePacks(root,manifest,[...new Set(Object.values(datasets).flatMap(d=>d.packs))]);
 const reports={};
 for(const name of Object.keys(datasets)){
   const bytes=fs.readFileSync(path.join(compact,name)),meta=snapshots.datasets[name];
   if(hash(bytes)!==meta.sha256)throw Error('Snapshot integrity '+name);
   const data=JSON.parse(bytes);
   if((Array.isArray(data)?data.length:Object.keys(data).length)!==meta.count)throw Error('Snapshot count '+name);
   let effective=data;
   if(name==='creatures.json'){
     const joined=new Map();
     for(const pack of creaturePacks){
       const shard=JSON.parse(fs.readFileSync(path.join(compact,'creature-facts',pack+'.json'),'utf8'));
       if(shard.revision!==manifest.revision)throw Error('Creature facts revision mismatch');
       for(const [id,facts] of Object.entries(shard.records)){if(joined.has(id))throw Error('Duplicate creature facts '+id);joined.set(id,facts);}
     }
     if(joined.size!==data.length||data.some(r=>!joined.has(r.id)))throw Error('Creature facts coverage mismatch');
     effective=data.map(r=>({...r,...joined.get(r.id)}));
   }
   if(['feats.json','spells.json','equipment.json'].includes(name)){
     const pack=name.replace('.json',''),kind=pack==='equipment'?pack:pack.slice(0,-1);
     const mechanics=readSupplement(compact,kind,manifest.revision);
     if(pack==='equipment'){
       if(mechanics.size!==data.length||data.some(r=>!mechanics.has(r.id)))throw Error('Equipment mechanical supplement coverage mismatch');
       effective=data.map(r=>({...r,sourceMechanics:mechanics.get(r.id)}));
     }else{
       const links=JSON.parse(fs.readFileSync(path.join(compact,pack+'-source-links.json'),'utf8'));
       if(links.revision!==manifest.revision)throw Error('Source link revision mismatch '+pack);
       effective=Object.fromEntries(Object.entries(data).map(([key,r])=>{
         const id=r.sourceId??(Object.hasOwn(links.matches,key)?links.matches[key]:undefined);
         if(!id)return [key,r];
         if(!mechanics.has(id))throw Error('Missing linked mechanical source '+id);
         let value={...r,sourceId:id,sourceMechanics:mechanics.get(id)};
         if(links.corrections&&Object.hasOwn(links.corrections,key)){
           const correction=links.corrections[key];
           if(correction.sourceId!==id)throw Error('Heightening correction identity mismatch '+key);
           if(correction.hi===null)delete value.hi;else value.hi=correction.hi;
         }
         return [key,value];
       }));
     }
   }
   reports[name]=auditDataset(name,effective,sources,manifest.revision,meta.upstreamRevision);
 }
 return {schemaVersion:1,sourceRevision:manifest.revision,archiveTotals:manifest.totals,datasets:reports,
  otherPacks:manifest.packs.filter(p=>!Object.values(datasets).some(d=>d.packs.includes(p.pack))).map(p=>({pack:p.pack,roots:p.rootDocuments,documents:p.documents,ruleElements:p.ruleElements})),
  limitations:['No name-based link is authoritative. No runtime automation is inferred. Archive-only is not necessarily a runtime defect: another catalog may preserve it. Eligibility is a projection-policy candidate, not an assertion of licensed availability. Unknown revision remains unknown.']};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const report=runAudit(path.join(root,'data/pf2e-source'),path.join(root,'src/data/compendium'));
 fs.writeFileSync(process.argv[2]??'content-fidelity.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(Object.fromEntries(Object.entries(report.datasets).map(([k,v])=>[k,{...v.counts,revisionMatches:v.revisionMatches,sourceNotMatched:v.sourceCoverage.filter(x=>x.eligible&&x.status==='not-matched').length}])),null,2));
}
);
 const files=fs.readdirSync(dir).filter(f=>pattern.test(f)).sort(cmp);
 if(!files.length)throw Error('Missing mechanical supplement '+kind);
 for(const f of files){
   const shard=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
   if(shard.revision!==revision)throw Error('Mechanical supplement revision mismatch '+f);
   for(const [id,record] of Object.entries(shard.records)){
     if(result.has(id))throw Error('Duplicate mechanical source '+id);
     result.set(id,record);
   }
 }
 return result;
}
export function runAudit(root,compact){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const snapshots=JSON.parse(fs.readFileSync(path.join(compact,'snapshots.json'),'utf8'));
 const sources=readSourcePacks(root,manifest,[...new Set(Object.values(datasets).flatMap(d=>d.packs))]);
 const reports={};
 for(const name of Object.keys(datasets)){
   const bytes=fs.readFileSync(path.join(compact,name)),meta=snapshots.datasets[name];
   if(hash(bytes)!==meta.sha256)throw Error('Snapshot integrity '+name);
   const data=JSON.parse(bytes);
   if((Array.isArray(data)?data.length:Object.keys(data).length)!==meta.count)throw Error('Snapshot count '+name);
   let effective=data;
   if(name==='creatures.json'){
     const joined=new Map();
     for(const pack of creaturePacks){
       const shard=JSON.parse(fs.readFileSync(path.join(compact,'creature-facts',pack+'.json'),'utf8'));
       if(shard.revision!==manifest.revision)throw Error('Creature facts revision mismatch');
       for(const [id,facts] of Object.entries(shard.records)){if(joined.has(id))throw Error('Duplicate creature facts '+id);joined.set(id,facts);}
     }
     if(joined.size!==data.length||data.some(r=>!joined.has(r.id)))throw Error('Creature facts coverage mismatch');
     effective=data.map(r=>({...r,...joined.get(r.id)}));
   }
   reports[name]=auditDataset(name,effective,sources,manifest.revision,meta.upstreamRevision);
 }
 return {schemaVersion:1,sourceRevision:manifest.revision,archiveTotals:manifest.totals,datasets:reports,
  otherPacks:manifest.packs.filter(p=>!Object.values(datasets).some(d=>d.packs.includes(p.pack))).map(p=>({pack:p.pack,roots:p.rootDocuments,documents:p.documents,ruleElements:p.ruleElements})),
  limitations:['No name-based link is authoritative. No runtime automation is inferred. Archive-only is not necessarily a runtime defect: another catalog may preserve it. Eligibility is a projection-policy candidate, not an assertion of licensed availability. Unknown revision remains unknown.']};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const report=runAudit(path.join(root,'data/pf2e-source'),path.join(root,'src/data/compendium'));
 fs.writeFileSync(process.argv[2]??'content-fidelity.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(Object.fromEntries(Object.entries(report.datasets).map(([k,v])=>[k,{...v.counts,revisionMatches:v.revisionMatches,sourceNotMatched:v.sourceCoverage.filter(x=>x.eligible&&x.status==='not-matched').length}])),null,2));
}
