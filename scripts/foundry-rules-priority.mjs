#!/usr/bin/env node
// Offline opportunity inventory, NOT an automation or RAW parity certificate.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const rank=(a,b)=>b.lowRoots-a.lowRoots||b.roots-a.roots||b.occurrences-a.occurrences||cmp(a.key,b.key);
const bucket=(type,level)=>{
  if(!Number.isInteger(level))return 'unknown';
  const cutoff=type==='spell'?3:['npc','hazard'].includes(type)?6:['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(type)?5:null;
  return cutoff===null?'unclassified':level<=cutoff?'low':'other';
};
const levelOf=r=>r.system?.level?.value??r.system?.details?.level?.value;
export function buildPriorityIndex(records,revision){
  const families=new Map(),groups=new Map(),seen=new Set(),rows=[];
  let documents=0,rootDocuments=0,occurrences=0;
  const family=k=>{
    if(!families.has(k))families.set(k,{key:k,occurrences:0,documents:0,roots:0,lowRoots:0,embeddedDocuments:0,soleFamilyRoots:0,lowSoleFamilyRoots:0});
    return families.get(k);
  };
  function visit(r,pack,parent=null){
    if(typeof r.id!=='string'||seen.has(r.id))throw Error('Missing or duplicate source identity: '+r.id);
    seen.add(r.id);documents++;
    const type=r.type??'unknown',level=levelOf(r),band=bucket(type,level);
    const groupKey=JSON.stringify([pack,type,parent?'embedded':'root',band]);
    if(!groups.has(groupKey))groups.set(groupKey,{pack,type,kind:parent?'embedded':'root',band,documents:0,withRules:0,withoutRules:0,malformedLists:0});
    const group=groups.get(groupKey);group.documents++;
    const list=r.system?.rules;
    const counts=new Map();
    if(list!==undefined&&!Array.isArray(list))group.malformedLists++;
    for(const rule of Array.isArray(list)?list:[]){
      const key=typeof rule?.key==='string'&&rule.key.length?rule.key:'(malformed)';
      counts.set(key,(counts.get(key)??0)+1);occurrences++;
    }
    if(counts.size)group.withRules++;else if(list===undefined||Array.isArray(list))group.withoutRules++;
    if(!parent)rootDocuments++;
    for(const [key,count] of counts){
      const f=family(key);f.occurrences+=count;f.documents++;
      if(parent)f.embeddedDocuments++;
      else{
        f.roots++;if(band==='low')f.lowRoots++;
        if(counts.size===1&&key!=='(malformed)'){f.soleFamilyRoots++;if(band==='low')f.lowSoleFamilyRoots++;}
      }
    }
    rows.push({pack,id:r.id,parentId:parent,type,level:Number.isInteger(level)?level:null,band,
      publicationRemaster:r.publication?.remaster??null,ruleFamilies:[...counts.keys()].sort(cmp),
      ruleCount:[...counts.values()].reduce((a,b)=>a+b,0),malformedList:list!==undefined&&!Array.isArray(list)});
    for(const child of r.items??[])visit(child,pack,r.id);
  }
  for(const {pack,record} of records)visit(record,pack);
  const sortedFamilies=[...families.values()].sort(rank);
  return {schemaVersion:1,revision,scope:'archive source opportunity only; no runtime execution or full-content verification',
    totals:{rootDocuments,documents,occurrences},families:sortedFamilies,
    groups:[...groups.values()].sort((a,b)=>cmp(JSON.stringify([a.pack,a.type,a.kind,a.band]),JSON.stringify([b.pack,b.type,b.kind,b.band]))),
    notes:['Distinct root identities are not deduplicated across editions or equivalent printings.',
      'Embedded occurrences are measured separately, not added to distinct root counts.',
      'Sole-family roots only require one observed rule-element family; prose and embedded children may impose additional requirements.',
      'Unknown levels are never counted as low. Missing or empty rules are not proof that a source is automated.'],
    rows:rows.sort((a,b)=>cmp(a.id,b.id))};
}

export function readPriorityIndex(directory){
  const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
  if(manifest.schemaVersion!==1||!Array.isArray(manifest.packs))throw Error('Unsupported archive manifest');
  function* records(){
    for(const pack of manifest.packs){
      let count=0;
      for(const file of pack.source.files){
        if(path.basename(file.file)!==file.file)throw Error('Invalid shard path');
        const bytes=fs.readFileSync(path.join(directory,file.file));
        if(createHash('sha256').update(bytes).digest('hex')!==file.sha256)throw Error('Archive checksum mismatch: '+file.file);
        const lines=bytes.toString('utf8').split('\n').filter(Boolean);
        if(lines.length!==file.records)throw Error('Archive record count mismatch: '+file.file);
        for(const line of lines){count++;yield {pack:pack.pack,record:JSON.parse(line)};}
      }
      if(count!==pack.rootDocuments)throw Error('Pack root count mismatch: '+pack.pack);
    }
  }
  const report=buildPriorityIndex(records(),manifest.revision);
  if(report.totals.rootDocuments!==manifest.totals.rootDocuments||report.totals.documents!==manifest.totals.documents||report.totals.occurrences!==manifest.totals.ruleElements)throw Error('Archive aggregate mismatch');
  for(const f of report.families)if(manifest.ruleKeys[f.key]!==f.occurrences)throw Error('Archive family count mismatch: '+f.key);
  return report;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args.some(a=>a!=='--json')||args.length>1)throw Error('Usage: node scripts/foundry-rules-priority.mjs [--json]');
  const report=readPriorityIndex(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
  if(args[0]==='--json')console.log(JSON.stringify(report));
  else{
    const {rows,...summary}=report;
    console.log(JSON.stringify(summary,null,2));
  }
}
