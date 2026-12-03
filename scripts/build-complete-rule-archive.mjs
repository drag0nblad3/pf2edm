// Maintainer-only complete mechanical source archive. No Foundry code is executed.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {revision} from './build-pf2e-bestiary.mjs';
import {preserveDocument} from './build-pf2e-rule-sources.mjs';
import {auditGrantReferences} from './foundry-source-references.mjs';
import {translateRule} from './foundry-rule-preflight.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>createHash('sha256').update(x).digest('hex');
const inc=(o,k,n=1)=>{o[k]=(o[k]??0)+n;};
const dict=()=>Object.create(null);
const ordered=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>cmp(a,b)));
const safe=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]+$/.test(x);
const json=x=>JSON.stringify(x)+'\n';
function walk(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>cmp(a.name,b.name)).flatMap(e=>{
  const f=path.join(dir,e.name);
  return e.isDirectory()?walk(f):e.isFile()&&e.name.endsWith('.json')&&!e.name.startsWith('_')?[f]:[];
 });
}
/** The pinned manifest supplies actual collection names (feats-srd,
 * conditionitems, etc.), not guessed UUID names from folder names. */
export function selectMechanicalPacks(manifest,root){
 if(manifest.id!=='pf2e'||!Array.isArray(manifest.packs))throw Error('Invalid PF2e manifest');
 const selected=[],excluded=[],names=new Set(),dirs=new Set();
 for(const p of manifest.packs){
   const dir=p.path?.split('/').at(-1);
   if(!['Actor','Item'].includes(p.type)){excluded.push({name:p.name,type:p.type,reason:'non-mechanical-document-pack'});continue;}
   if(!safe(p.name)||!safe(dir)||dirs.has(dir)||names.has(p.name)||!fs.statSync(path.join(root,dir)).isDirectory())throw Error('Invalid or ambiguous pack: '+p.name);
   names.add(p.name);dirs.add(dir);selected.push({pack:dir,collection:'pf2e.'+p.name,type:p.type});
 }
 return {selected:selected.sort((a,b)=>cmp(a.pack,b.pack)),excluded};
}
function writeShards(output,prefix,records,limit=4*1024*1024){
 const files=[];let lines=[],size=0,count=0;
 const flush=()=>{
   if(!lines.length)return;
   const name=prefix+'-'+String(files.length+1).padStart(3,'0')+'.jsonl',bytes=lines.join('');
   fs.writeFileSync(path.join(output,name),bytes);
   files.push({file:name,sha256:hash(bytes),bytes:Buffer.byteLength(bytes),records:lines.length});
   lines=[];size=0;
 };
 for(const record of records){
   const line=json(record),n=Buffer.byteLength(line);
   if(n>limit)throw Error('Single source document exceeds shard limit: '+record.id);
   if(size+n>limit)flush();
   lines.push(line);size+=n;count++;
 }
 flush();return {count,files};
}
function classify(record,rule,index){
 if(!rule||typeof rule.key!=='string')return 'malformed';
 if(rule.ignored===true)return 'disabled';
 // Distinguish a possible translator candidate from verified live execution.
 const result=translateRule(record,rule,index,{
   selectors:new Map([['initiative','initiative'],['land-speed','land-speed']])
 });
 if(result.status==='candidate')return 'translation-candidate';
 return 'untranslated';
}
export function buildCompleteArchive(root,manifest,output,sourceRevision){
 if(sourceRevision!==revision)throw Error('Unpinned upstream checkout');
 if(fs.existsSync(output)&&fs.readdirSync(output).length)throw Error('Archive output must be empty');
 fs.mkdirSync(output,{recursive:true});
 const {selected,excluded}=selectMechanicalPacks(manifest,root);
 const all=[],packSummaries=[],allIds=new Set(),totalKeys=dict(),totalStatuses=dict(),levels=dict(),types=dict();
 const collectionMap=Object.fromEntries(selected.map(p=>[p.pack,p.collection]));
 let roots=0,documents=0,rules=0,skipped=0;
 for(const p of selected){
   const records=[],diagnostics=[],keys=dict(),statuses=dict(),packLevels=dict(),packTypes=dict();
   const files=walk(path.join(root,p.pack));
   if(!files.length)throw Error('Empty mechanical pack: '+p.pack);
   for(const file of files){
     const d=JSON.parse(fs.readFileSync(file,'utf8'));
     // Directory metadata is not a document; record why it was excluded.
     if(!d.type||!d.system){diagnostics.push({code:'not-mechanical-document',pack:p.pack,file:path.relative(root,file).split(path.sep).join('/')});continue;}
     const r=preserveDocument(d,p.pack,path.relative(root,file).split(path.sep).join('/'),diagnostics);
     if(r)records.push(r);
   }
   records.sort((a,b)=>cmp(a.id,b.id));
   let packDocs=0,packRules=0;
   function visit(r){
     if(allIds.has(r.id))throw Error('Duplicate source identity '+r.id);
     allIds.add(r.id);packDocs++;
     const type=r.type??'unknown',rawLevel=r.system.level?.value??r.system.details?.level?.value;
     const level=Number.isInteger(rawLevel)?String(rawLevel):'unlevelled';
     inc(types,type);inc(packTypes,type);inc(levels,level);inc(packLevels,level);
     const list=r.system.rules;
     if(list!==undefined&&!Array.isArray(list))diagnostics.push({code:'invalid-rule-list',id:r.id});
     if(Array.isArray(list))list.forEach((rule,i)=>{
       packRules++;const key=typeof rule?.key==='string'?rule.key:'(malformed)',status=classify(r,rule,i);
       inc(keys,key);inc(totalKeys,key);inc(statuses,status);inc(totalStatuses,status);
     });
     for(const child of r.items??[])visit(child);
   }
   records.forEach(visit);all.push(...records);
   const source=writeShards(output,p.pack,records),rejects=writeShards(output,p.pack+'-excluded',diagnostics);
   packSummaries.push({...p,inputFiles:files.length,rootDocuments:records.length,documents:packDocs,ruleElements:packRules,exclusions:diagnostics.length,types:ordered(packTypes),levels:ordered(packLevels),ruleKeys:ordered(keys),statuses:ordered(statuses),source,rejects});
   roots+=records.length;documents+=packDocs;rules+=packRules;skipped+=diagnostics.length;
 }
 const references=auditGrantReferences({packs:selected.map(p=>p.pack),records:all},collectionMap);
 const grants=writeShards(output,'grant-references',references.occurrences);
 const summary={schemaVersion:1,upstream:'foundryvtt/pf2e',revision:sourceRevision,scope:'all Actor and Item packs in pinned PF2e manifest; open licensed documents only',
   totals:{packs:selected.length,rootDocuments:roots,documents,ruleElements:rules,exclusions:skipped},types:ordered(types),levels:ordered(levels),ruleKeys:ordered(totalKeys),statuses:ordered(totalStatuses),
   grants:{counts:references.counts,reasons:references.reasons,...grants},excludedPacks:excluded,packs:packSummaries,
   notes:['Raw preservation does not imply runtime automation. Translation candidates need reviewed context/lifecycle bindings.','Excluded records are listed with diagnostics. Embedded items use parent source identity.','No image assets, macro code execution, journals or roll-table packs.']};
 fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(summary,null,2)+'\n');
 console.log(JSON.stringify({totals:summary.totals,statuses:summary.statuses,grantCounts:references.counts,keys:summary.ruleKeys},null,2));
 return summary;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [checkout,out]=process.argv.slice(2);
 if(!checkout||!out)throw Error('Usage: node scripts/build-complete-rule-archive.mjs <upstream checkout> <empty output>');
 const actual=execFileSync('git',['-C',checkout,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const manifest=JSON.parse(fs.readFileSync(path.join(checkout,'system.pf2e.json'),'utf8'));
 buildCompleteArchive(path.join(checkout,'packs/pf2e'),manifest,out,actual);
}
