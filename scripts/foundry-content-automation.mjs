// Maintainer tool: offline, source-hashed, no Foundry code or expressions executed.
import {collectSuppressionSource} from './foundry-suppression-handoff.mjs';
import {collectProgressionSource} from './foundry-progression-review.mjs';
import {collectAdditionalSourceReferences} from './foundry-source-relationships.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {translateRule,translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const json=value=>JSON.stringify(value);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const literal=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const saves=['saving-throw','fortitude','reflex','will'];
const saveTraits=['emotion','fear','plant','poison','wood','air','electricity','inhaled'];
const wornTraits=['fear','emotion','mental','light','visual','detection','revelation','scrying','illusion'];
const actions=['climb','tumble-through','escape','aid'];
const optionsFor=xs=>new Map(xs.map(x=>[x,x]));
const traitOptions=xs=>optionsFor(xs.flatMap(x=>[x,'item:trait:'+x]));
const initiativeOptions=optionsFor(['perception','stealth','check:statistic:base:perception','check:statistic:base:stealth']);
const actionOptions=optionsFor(actions.map(a=>'action:'+a));
const validSelectors=r=>{
 const s=Array.isArray(r.selector)?r.selector:[r.selector];
 return s.length>0&&s.every(literal)&&new Set(s).size===s.length?s:[];
};
const fields=(r,allowed)=>Object.keys(r).every(k=>allowed.includes(k));
function positive(p){return literal(p)||object(p)&&Object.keys(p).length===1&&['and','or'].some(k=>Array.isArray(p[k])&&p[k].length>0&&p[k].every(positive));}
function positiveBound(p,options){return Array.isArray(p)&&p.every(positive)&&translatePredicate(p,options).status==='candidate';}
const levelOf=r=>Number.isSafeInteger(r.system?.level?.value)?r.system.level.value:Number.isSafeInteger(r.system?.details?.level?.value)?r.system.details.level.value:null;
const sourceProjection=r=>({id:r.id,name:r.name,type:r.type,file:r.file,parentId:r.parentId,publication:r.publication,system:{actionType:r.system.actionType,rules:r.system.rules}});
const digest=(r,index)=>hash(json([r.id,r.file,r.name,r.publication,r.type,r.parentId,r.system.actionType??null,r.system.usage??null,r.system.traits??null,r.system.description??null,r.system.rules,index]));
function readFile(root,f){
 if(!object(f)||typeof f.file!=='string'||path.basename(f.file)!==f.file||!f.file.endsWith('.jsonl')||!Number.isSafeInteger(f.records)||f.records<0)throw Error('Invalid archive file metadata');
 const bytes=fs.readFileSync(path.join(root,f.file));
 if(hash(bytes)!==f.sha256||bytes.length!==f.bytes)throw Error('Archive hash/size mismatch: '+f.file);
 const lines=bytes.toString('utf8').trim().split('\n').filter(Boolean);
 if(lines.length!==f.records)throw Error('Archive record count mismatch: '+f.file);
 return lines.map(JSON.parse);
}
export function loadArchive(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 if(manifest.upstream!=='foundryvtt/pf2e'||manifest.schemaVersion!==1||! /^[0-9a-f]{40}$/.test(manifest.revision)||!Array.isArray(manifest.packs))throw Error('Invalid pinned archive');
 const sourceRelationships=new Map(),progressionSources=new Map(),suppressionSources=new Map();
 const docs=new Map(),collections=new Map(),roots=[],rules=[],nameIndex=new Map(),spellSources=[],spellEffectSources=[],documentFingerprints=new Map();
 const visit=(r,p,parent=null,inheritedLevel=null)=>{
  if(!object(r)||!literal(r.id)||!literal(r.sourceId)||typeof r.name!=='string'||r.pack!==p.pack||r.parentId!==parent||!object(r.system)||!['ORC','OGL'].includes(r.license)||docs.has(r.id))throw Error('Invalid/duplicate archived document: '+r?.id);
  if(r.id!==(parent?parent+'/item:'+r.sourceId:p.pack+':'+r.sourceId))throw Error('Source identity mismatch: '+r.id);
  const level=levelOf(r),priorityLevel=parent?inheritedLevel:level;
  const meta={id:r.id,sourceId:r.sourceId,name:r.name,pack:r.pack,type:r.type,publication:r.publication,parentId:parent,level,priorityLevel,file:r.file};
  docs.set(r.id,meta);
  documentFingerprints.set(r.id,hash(json(r)));
  const suppression=collectSuppressionSource(r);
  if(suppression)suppressionSources.set(r.id,suppression);
  const progression=collectProgressionSource(r);
  if(progression)progressionSources.set(r.id,progression);
  const relationships=collectAdditionalSourceReferences(r);
  if(relationships.length)sourceRelationships.set(r.id,relationships);
  if(!parent){roots.push(meta);const key=json([p.pack,r.name]);const matches=nameIndex.get(key)??[];matches.push(meta);nameIndex.set(key,matches);}
  if(!parent&&p.pack==='spells'&&r.type==='spell')spellSources.push(r);
  if(!parent&&p.pack==='spell-effects'&&r.type==='effect')spellEffectSources.push(r);
  if(r.system.rules!==undefined&&!Array.isArray(r.system.rules))throw Error('Malformed rule list '+r.id);
  if(r.system.rules?.length||!parent&&object(r.system.items)&&['class','ancestry','heritage','background'].includes(r.type))rules.push({record:r,meta});
  for(const child of r.items??[])visit(child,p,r.id,priorityLevel);
 };
 let rootCount=0;
 for(const p of manifest.packs){
  if(!literal(p.pack)||!literal(p.collection)||collections.has(p.collection)||!Array.isArray(p.source?.files))throw Error('Invalid archive pack');
  collections.set(p.collection,p.pack);
  let count=0;
  for(const f of p.source.files)for(const r of readFile(root,f)){visit(r,p);count++;}
  if(count!==p.source.count||count!==p.rootDocuments)throw Error('Pack root count mismatch: '+p.pack);
  rootCount+=count;
 }
 const ruleCount=rules.reduce((n,x)=>n+(x.record.system.rules?.length??0),0);
 if(rootCount!==manifest.totals.rootDocuments||docs.size!==manifest.totals.documents||ruleCount!==manifest.totals.ruleElements||collections.size!==manifest.totals.packs)throw Error('Archive census mismatch');
 return {manifest,docs,collections,roots,rules,nameIndex,spellSources,spellEffectSources,documentFingerprints,sourceRelationships,progressionSources,suppressionSources,integrityVerified:true};
}

/** Exact UUIDs resolve by collection + source ID. Name references are only
 * review candidates, even when unique; ambiguous and dynamic never resolve. */
export function resolveReference(reference,archive){
 if(!literal(reference))return {status:'blocked',reason:'dynamic-reference'};
 const match=/^Compendium\.(pf2e\.[^.]+)\.Item\.(.+)$/.exec(reference);
 if(!match)return {status:'blocked',reason:'unsupported-reference-format'};
 const pack=archive.collections.get(match[1]);
 if(!pack)return {status:'blocked',reason:'unknown-collection'};
 const exact=archive.docs.get(pack+':'+match[2]);
 if(exact&&!exact.parentId)return {status:'exact-source',targetId:exact.id};
 const possible=archive.nameIndex.get(json([pack,match[2]]))??[];
 return possible.length===1?{status:'name-review',targetId:possible[0].id}:
  {status:'blocked',reason:possible.length?'ambiguous-reference':'target-not-in-snapshot',...(possible.length?{candidateIds:possible.map(x=>x.id).sort(cmp)}:{})};
}
function classify(record,rule,index){
 if(!object(rule)||!literal(rule.key))return {status:'blocked',reason:'malformed-rule'};
 if(rule.ignored===true)return {status:'disabled',reason:'source-ignored'};
 if(rule.ignored!==undefined&&rule.ignored!==false)return {status:'blocked',reason:'invalid-ignored-flag'};
 const passive=record.type==='feat'&&!record.parentId&&record.pack==='feats'&&record.system.actionType?.value==='passive';
 const worn=record.type==='equipment'&&!record.parentId&&record.pack==='equipment'&&typeof record.system.usage?.value==='string'&&record.system.usage.value.startsWith('worn')&&Array.isArray(record.system.traits?.value);
 if(rule.key==='GrantItem')return {status:'reference-review',reason:'grant-lifecycle'};
 if(rule.key==='FlatModifier'){
  if(!Number.isSafeInteger(rule.value)||!rule.value)return {status:'blocked',reason:'dynamic-or-noninteger-modifier'};
  const selectors=validSelectors(rule),predicate=Object.hasOwn(rule,'predicate')?rule.predicate:[];
  if(!selectors.length)return {status:'blocked',reason:'invalid-selector'};
  if(worn){
   if(rule.type==='item'&&typeof rule.selector==='string'&&[...skills,'perception'].includes(rule.selector)&&Array.isArray(predicate)&&predicate.length===0&&fields(rule,['key','selector','type','value','predicate','ignored']))return {status:'candidate',binding:'worn-skill',selectors};
   if(['item','status','circumstance'].includes(rule.type)&&selectors.some(s=>saves.includes(s))&&selectors.every(s=>[...saves,'ac','perception','will-dc'].includes(s))&&fields(rule,['key','selector','type','value','predicate','ignored','slug'])&&positiveBound(predicate,traitOptions(wornTraits)))return {status:'candidate',binding:'worn-save',selectors:selectors.filter(s=>saves.includes(s))};
   return {status:'blocked',reason:'worn-context-or-fields'};
  }
  if(!passive)return {status:'blocked',reason:'source-lifecycle'};
  // These match the existing runtime context domains; the output is a
  // review proposal, never an assertion of runtime activation or RAW fidelity.
  const bindings=[];
  const tryBinding=(name,aliases,options,allowDisplayLabel,requirePositive=false)=>{
   if(!selectors.some(s=>aliases.includes(s))||requirePositive&&!positiveBound(predicate,options))return;
   const selector=aliases[0],translated=translateRule(record,rule,index,{selectors:new Map(aliases.map(s=>[s,selector])),selectedSelector:selector,options,allowDisplayLabel});
   if(translated.status==='candidate')bindings.push(name);
  };
  tryBinding('feat-initiative',['initiative'],initiativeOptions,false);
  tryBinding('feat-save',saves,traitOptions(saveTraits),true,true);
  // A generic check bonus without an action predicate could already be
  // included in the sheet. Require a nonempty positive action predicate.
  if(Array.isArray(predicate)&&predicate.length)tryBinding('feat-action-check',['check','skill-check','attack','attack-roll',...skills],actionOptions,true,true);
  if(bindings.length)return {status:'candidate',binding:bindings[0],bindings,selectors};
  return {status:'blocked',reason:'unbound-modifier-context'};
 }
 if(rule.key==='AdjustDegreeOfSuccess'&&passive){
  const selectors=validSelectors(rule),predicate=Object.hasOwn(rule,'predicate')?rule.predicate:[];
  const valid=fields(rule,['key','selector','adjustment','predicate','type','ignored'])&&object(rule.adjustment)&&Object.keys(rule.adjustment).length>0&&Object.entries(rule.adjustment).every(([k,v])=>['criticalFailure','failure','success','criticalSuccess'].includes(k)&&v==='one-degree-better');
  if(valid&&selectors.some(s=>saves.includes(s))&&[undefined,'save','saves'].includes(rule.type)&&positiveBound(predicate,traitOptions(saveTraits)))return {status:'candidate',binding:'feat-save-degree',selectors};
  if(valid&&selectors.some(s=>['check','attack','attack-roll','skill-check',...skills].includes(s))&&['skill','attack',undefined].includes(rule.type)&&Array.isArray(predicate)&&predicate.length&&positiveBound(predicate,optionsFor(['action:aid','action:escape'])))return {status:'candidate',binding:'feat-action-degree',selectors};
  return {status:'blocked',reason:'unbound-degree-context'};
 }
 return {status:'blocked',reason:'unhandled-rule-key'};
}
export function catalogSources(runtimeRoot,revision){
 const sources=new Set(),occurrences=new Set();
 for(const file of fs.readdirSync(runtimeRoot).filter(f=>/^runtime-.*\.json$/.test(f)).sort(cmp)){
  const data=JSON.parse(fs.readFileSync(path.join(runtimeRoot,file),'utf8'));
  if(data.revision!==revision)continue;
  for(const r of Array.isArray(data.records)?data.records:[]){
   if(typeof r.id==='string')sources.add(r.id);
  }
  for(const n of Array.isArray(data.nodes)?data.nodes:[])if(typeof n.id==='string')sources.add(n.id);
 }
 // Passive rules of compiled entries are named by their source occurrence.
 const compiled=path.join(runtimeRoot,'compiled-entries.json');
 if(fs.existsSync(compiled))for(const e of JSON.parse(fs.readFileSync(compiled,'utf8'))){
  sources.add(e.sourceId);
  for(const r of e.rules)occurrences.add(r.id.replace(/(\/rule:\d+):.*$/,'$1'));
 }
 return {sources,occurrences};
}
export function buildAutomationReport(archive,catalogs={sources:new Set(),occurrences:new Set()},{maxLevel=5,maxCreatureLevel=7,maxRank=3}={}){
 const rows=[],grants=[],proposals=[],blocked=new Map(),summary={occurrences:0,lowPriorityOccurrences:0,candidate:0,blocked:0,disabled:0,'reference-review':0,alreadyProjected:0,lowPriorityCandidates:0};
 const isLow=meta=>{
  if(meta.priorityLevel===null)return ['class','ancestry','heritage','background'].includes(meta.type);
  return meta.priorityLevel<=(meta.parentId||['npc','hazard'].includes(meta.type)?maxCreatureLevel:meta.type==='spell'?maxRank:maxLevel);
 };
 const addGrant=(meta,id,reference,level)=>{
  const resolved=resolveReference(reference,archive);
  grants.push({id,sourceId:meta.id,reference:typeof reference==='string'?reference:null,level,...resolved});
 };
 for(const {record:r,meta} of archive.rules){
  const low=isLow(meta),projection=sourceProjection(r);
  for(const [index,rule] of (r.system.rules??[]).entries()){
   const id=r.id+'/rule:'+index,key=typeof rule?.key==='string'?rule.key:'<malformed>';
   const result=classify(r,rule,index);
   const projected=catalogs.occurrences.has(id);
   const row={id,sourceId:r.id,name:r.name,pack:r.pack,type:r.type,level:meta.priorityLevel,low,key,index,sourceFile:r.file,...result,catalogSourcePresent:catalogs.sources.has(r.id),catalogOccurrencePresent:projected};
   rows.push(row);summary.occurrences++;summary[result.status]++;if(low)summary.lowPriorityOccurrences++;if(projected)summary.alreadyProjected++;
   if(result.status==='candidate'&&!projected){
    if(low)summary.lowPriorityCandidates++;
    proposals.push({...row,fingerprint:digest(r,index),publication:r.publication,rawRule:rule,
      ...(r.type==='feat'?{proposedCatalogRecord:projection}:{}),
      reviewRequired:['RAW prose and sibling mechanics','exact owner and edition','activation and base-stat provenance','positive and negative runtime regression']});
   }
   if(result.status==='blocked'&&low){
    const k=key+':'+result.reason;const count=blocked.get(k)??{key,reason:result.reason,occurrences:0,sources:new Set()};
    count.occurrences++;count.sources.add(r.id);blocked.set(k,count);
   }
   if(key==='GrantItem'&&result.status!=='disabled')addGrant(meta,id,rule.uuid,meta.priorityLevel);
  }
  if(!r.parentId&&object(r.system.items)&&['class','ancestry','heritage','background'].includes(r.type)){
   for(const [id,item] of Object.entries(r.system.items).sort(([a],[b])=>cmp(a,b))){
    if(!object(item))continue;
    addGrant(meta,r.id+'/progression:'+id,item.uuid,Number.isSafeInteger(item.level)?item.level:null);
   }
  }
 }
 const sort=(a,b)=>Number(b.low)-Number(a.low)||(a.level??Infinity)-(b.level??Infinity)||cmp(a.id,b.id);
 rows.sort(sort);proposals.sort(sort);grants.sort((a,b)=>(a.level??Infinity)-(b.level??Infinity)||cmp(a.id,b.id));
 const grantCounts={};for(const g of grants)grantCounts[g.status]=(grantCounts[g.status]??0)+1;
 const priorities=[...blocked.values()].map(x=>({key:x.key,reason:x.reason,occurrences:x.occurrences,sources:x.sources.size})).sort((a,b)=>b.sources-a.sources||b.occurrences-a.occurrences||cmp(a.key+':'+a.reason,b.key+':'+b.reason));
 return {schemaVersion:1,revision:archive.manifest.revision,scope:'translation proposals, not verified automation coverage',thresholds:{maxLevel,maxCreatureLevel,maxRank},summary:{...summary,grantCounts},priorities,proposals,grants,rows};
}

/** Generate an isolated, exact-source draft catalog from explicit approvals.
 * Never overwrite a live catalog. Fingerprints bind the reviewed source and
 * its sibling rules; selected occurrences remain separate from raw records. */
export function emitReviewedDraft(report,approvals){
 if(!object(approvals)||approvals.revision!==report.revision||!Array.isArray(approvals.rules)||!approvals.rules.length)throw Error('Approval revision or rule list invalid');
 const byId=new Map(report.proposals.map(r=>[r.id,r])),seen=new Set(),records=new Map(),bindings=[];
 for(const approval of approvals.rules){
  const candidate=byId.get(approval?.id);
  if(!candidate||seen.has(approval.id)||candidate.fingerprint!==approval.fingerprint||!literal(approval.binding)||!(candidate.bindings??[candidate.binding]).includes(approval.binding))throw Error('Unknown, stale or duplicate approval: '+approval?.id);
  seen.add(approval.id);
  if(candidate.proposedCatalogRecord)records.set(candidate.sourceId,candidate.proposedCatalogRecord);
  bindings.push({id:candidate.id,sourceId:candidate.sourceId,index:candidate.index,binding:approval.binding,fingerprint:candidate.fingerprint,rawRule:candidate.rawRule});
 }
 return {schemaVersion:1,upstream:'foundryvtt/pf2e',revision:report.revision,status:'reviewed-draft-not-runtime-enabled',records:[...records.values()].sort((a,b)=>cmp(a.id,b.id)),bindings:bindings.sort((a,b)=>cmp(a.id,b.id))};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),opts={};
 for(let i=0;i<args.length;i++){
  const key=args[i];if(!['--out','--approvals','--draft-out'].includes(key)||Object.hasOwn(opts,key)||!args[i+1]||args[i+1].startsWith('--'))throw Error('Usage: node scripts/foundry-content-automation.mjs [--out report.json] [--approvals approvals.json --draft-out draft.json]');
  opts[key]=args[++i];
 }
 if(Boolean(opts['--approvals'])!==Boolean(opts['--draft-out']))throw Error('Both approval and draft paths are required');
 const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
 const archive=loadArchive(path.join(root,'data/pf2e-source'));
 const report=buildAutomationReport(archive,catalogSources(path.join(root,'src/data/compendium'),archive.manifest.revision));
 // Only write fresh files; cannot clobber tracked runtime content or source.
 const write=(file,data)=>{
  const target=path.resolve(file);
  if(target===root||target.startsWith(path.join(root,'src')+path.sep)||target.startsWith(path.join(root,'data')+path.sep))throw Error('Refusing output inside runtime/source archive');
  fs.writeFileSync(target,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
 };
 if(opts['--out'])write(opts['--out'],report);
 if(opts['--approvals'])write(opts['--draft-out'],emitReviewedDraft(report,JSON.parse(fs.readFileSync(opts['--approvals'],'utf8'))));
 console.log(JSON.stringify({revision:report.revision,scope:report.scope,thresholds:report.thresholds,summary:report.summary,topBlockers:report.priorities.slice(0,15)},null,2));
}
