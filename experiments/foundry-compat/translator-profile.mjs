// Read-only experiment: what would the CURRENT translator accept if literal
// option/selector mappings were available? Never install these mappings.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const inc=(map,key)=>map.set(key,(map.get(key)??0)+1);
const obj=m=>Object.fromEntries([...m].sort(([a],[b])=>cmp(a,b)));
const literal=s=>typeof s==='string'&&s.length>0&&s.trim()===s&&!/[{}@]/.test(s);
const low=(r)=> {
 const l=r.system?.level?.value??r.system?.details?.level?.value;
 const cutoff=r.type==='spell'?3:['npc','hazard'].includes(r.type)?6:
 ['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(r.type)?5:null;
 return cutoff!==null&&Number.isInteger(l)&&l<=cutoff;
};

// Discover literal inputs only. The existing translator validates all syntax.
// These identity maps are intentionally HYPOTHETICAL, never verified context.
export function hypotheticalOptions(raw){
 const options=new Map();
 let nodes=0;
 function walk(s,depth=0){
   if(++nodes>512||depth>32)return;
   if(literal(s)){options.set(s,s);return;}
   if(Array.isArray(s)){s.forEach(x=>walk(x,depth+1));return;}
   if(!s||typeof s!=='object')return;
   for(const [key,value] of Object.entries(s)){
     if(key==='eq'){
       if(Array.isArray(value)&&literal(value[0])&&typeof value[1]==='number'&&Number.isFinite(value[1])){
         const option=value[0]+':'+value[1];options.set(option,option);
       }
     }else if(['not','and','or','nor','nand','xor','iff','if','then'].includes(key))walk(value,depth+1);
   }
 }
 walk(raw);
 return options;
}

export function probeFlat(record,rule,index,translate=translateRule){
 if(rule?.key!=='FlatModifier')throw Error('Expected FlatModifier');
 const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
 const map=new Map(selectors.filter(literal).map(s=>[s,s]));
 const context={selectors:map,options:hypotheticalOptions(rule.predicate),allowDisplayLabel:true,
   ...(selectors.length>1&&map.size?{selectedSelector:map.keys().next().value}:{})};
 // Probe the exact translator first with the real source lifecycle. Then isolate
 // syntax by substituting a passive standalone feat for otherwise blocked owners.
 const real=translate(record,rule,index,context);
 const shape=real.code==='unverified-source-lifecycle'?
   translate({...record,type:'feat',parentId:null,system:{...record.system,actionType:{value:'passive'}}},rule,index,context):real;
 if(shape.status==='disabled')return {status:'disabled',code:shape.code};
 if(shape.status!=='candidate')return {status:'shape-blocked',code:shape.code??'unknown'};
 if(!Number.isSafeInteger(shape.modifier?.value))return {status:'shape-blocked',code:'native-integer-required'};
 return {status:real.status==='candidate'?'mapping-review':'lifecycle-and-mapping-review',
   selectors:[...map.keys()].sort(cmp),options:[...context.options.keys()].sort(cmp)};
}

export function profile(records,revision,translate=translateRule,observeRoot=()=>{}){
 if(!/^[0-9a-f]{40}$/.test(revision))throw Error('Unpinned archive');
 const totals={roots:0,documents:0,occurrences:0,flat:0,lowRoots:0};
 const statuses=new Map(),blockers=new Map(),selectors=new Map(),options=new Map(),families=new Map(),groups=new Map(),seen=new Set();
 const singleGaps=new Map();
 const candidate=s=>s==='mapping-review'||s==='lifecycle-and-mapping-review';
 function visit(r,pack,parent=null){
   if(typeof r.id!=='string'||seen.has(r.id))throw Error('Duplicate or invalid document '+r.id);
   if((r.parentId??null)!==parent)throw Error('Parent mismatch '+r.id);
   seen.add(r.id);totals.documents++;
   if(!parent){totals.roots++;if(low(r))totals.lowRoots++;}
   const rules=r.system?.rules;
   const gap=new Set();
   let flats=0, viable=0, nonDisabled=0;
   if(rules!==undefined&&!Array.isArray(rules))gap.add('malformed-rule-list');
   for(const [i,rule] of (Array.isArray(rules)?rules:[]).entries()){
     totals.occurrences++;
     const key=typeof rule?.key==='string'&&rule.key?rule.key:'(malformed)';
     inc(families,key);
     if(rule?.ignored===true&&key!=='(malformed)'){
       if(key==='FlatModifier'){totals.flat++;inc(statuses,'disabled');}
       continue;
     }
     nonDisabled++;
     if(key!=='FlatModifier'){gap.add('family:'+key);continue;}
     totals.flat++;flats++;
     const p=probeFlat(r,rule,i,translate);inc(statuses,p.status);
     if(candidate(p.status)){
       viable++;p.selectors.forEach(s=>inc(selectors,s));p.options.forEach(s=>inc(options,s));
       if(p.status==='lifecycle-and-mapping-review')gap.add('source-lifecycle');
       gap.add('authoritative-mappings');
     }else {inc(blockers,p.code??'unknown');gap.add('flat:'+p.code);}
   }
   // Child mechanics count towards the root's dependency set, even when they
   // have no local rule elements; never count child copies as extra roots.
   const embedded=r.items??[];
   if(!Array.isArray(embedded))throw Error('Invalid items '+r.id);
   let subtreeOccurrences=nonDisabled;
   for(const child of embedded){
     const result=visit(child,pack,r.id);
     result.gap.forEach(x=>gap.add(x));subtreeOccurrences+=result.subtreeOccurrences;
   }
   if(!parent){
     const groupKey=JSON.stringify([pack,r.type??'unknown',low(r)?'low':'other-or-unknown']);
     let group=groups.get(groupKey);
     if(!group){group={pack,type:r.type??'unknown',band:low(r)?'low':'other-or-unknown',roots:0,rootsWithLocalFlat:0,rootsWithLocalViableFlat:0,rootsWithNoObservedRules:0,rootsWithOnlyMappingGap:0};groups.set(groupKey,group);}
     group.roots++;
     if(flats)group.rootsWithLocalFlat++;
     if(viable)group.rootsWithLocalViableFlat++;
     if(!subtreeOccurrences&&!gap.size)group.rootsWithNoObservedRules++;
     if(gap.size===1&&gap.has('authoritative-mappings'))group.rootsWithOnlyMappingGap++;
     if(low(r)&&gap.size===1)inc(singleGaps,[...gap][0]);
   }
   return {gap,subtreeOccurrences};
 }
 for(const {pack,record} of records){visit(record,pack);observeRoot(record,pack);}
 return {schemaVersion:1,revision,scope:'hypothetical translator-shape profile; not runtime or RAW coverage',totals,
  statuses:obj(statuses),flatBlockers:obj(blockers),candidateSelectorOccurrences:obj(selectors),
  candidateOptionOccurrences:obj(options),singleObservedGapLowRoots:obj(singleGaps),familyOccurrences:obj(families),
  groups:[...groups.values()].sort((a,b)=>cmp(JSON.stringify([a.pack,a.type,a.band]),JSON.stringify([b.pack,b.type,b.band])))};
}

export function readProfile(directory,translate=translateRule,observeRoot=()=>{}){
 const m=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
 if(m.schemaVersion!==1||m.upstream!=='foundryvtt/pf2e'||!Array.isArray(m.packs))throw Error('Invalid archive manifest');
 const seenPacks=new Set(),seenShards=new Set();
 function* records(){
   for(const p of m.packs){
     if(seenPacks.has(p.pack))throw Error('Duplicate pack '+p.pack);seenPacks.add(p.pack);
     let count=0;
     for(const f of p.source.files){
       if(path.basename(f.file)!==f.file||seenShards.has(f.file))throw Error('Invalid shard '+f.file);seenShards.add(f.file);
       const b=fs.readFileSync(path.join(directory,f.file));
       if(b.length!==f.bytes||createHash('sha256').update(b).digest('hex')!==f.sha256)throw Error('Invalid shard checksum '+f.file);
       const lines=b.toString('utf8').split('\n').filter(Boolean);
       if(lines.length!==f.records)throw Error('Shard count mismatch '+f.file);
       for(const line of lines){count++;yield {pack:p.pack,record:JSON.parse(line)};}
     }
     if(count!==p.rootDocuments)throw Error('Pack count mismatch '+p.pack);
   }
 }
 const result=profile(records(),m.revision,translate,observeRoot);
 if(seenPacks.size!==m.totals.packs||result.totals.roots!==m.totals.rootDocuments||
 result.totals.documents!==m.totals.documents||result.totals.occurrences!==m.totals.ruleElements||
 Object.keys(result.familyOccurrences).length!==Object.keys(m.ruleKeys).length||
 Object.entries(result.familyOccurrences).some(([k,v])=>m.ruleKeys[k]!==v))throw Error('Archive aggregate mismatch');
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/translator-profile.mjs <archive-dir> <new-report.json>');
 const report=readProfile(args[0]);
 fs.writeFileSync(args[1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 const top=m=>Object.entries(m).sort((a,b)=>b[1]-a[1]||cmp(a[0],b[0])).slice(0,15);
 console.log(JSON.stringify({revision:report.revision,scope:report.scope,totals:report.totals,statuses:report.statuses,
   blockers:report.flatBlockers,topSelectors:top(report.candidateSelectorOccurrences),topOptions:top(report.candidateOptionOccurrences),
   singleObservedGapLowRoots:report.singleObservedGapLowRoots},null,2));
}
