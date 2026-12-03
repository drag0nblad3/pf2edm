// Offline shape opportunity probe. Hypothetical complete empty domains are
// only for checking syntax; their truth values MUST NOT enter runtime.
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {probeFlat,readProfile,hypotheticalOptions} from './translator-profile.mjs';
import {lowerNumericPredicate} from './numeric-predicate.mjs';
import {isLiteralSlug} from './slug-assembly.mjs';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ops=new Set(['gt','gte','lt','lte']);
const candidate=p=>p.status==='mapping-review'||p.status==='lifecycle-and-mapping-review';
const inc=(m,k)=>m.set(k,(m.get(k)??0)+1);
const sorted=m=>Object.fromEntries([...m].sort(([a],[b])=>a<b?-1:a>b?1:0));
export function numericDomains(raw){
 const domains=new Map(),operators=new Set();let found=false,nodes=0;
 function walk(x,d=0){
   if(++nodes>512||d>32||!x||typeof x!=='object')return;
   if(Array.isArray(x)){x.forEach(v=>walk(v,d+1));return;}
   for(const [k,v] of Object.entries(x)){
     if(ops.has(k)){
       found=true;operators.add(k);
       if(Array.isArray(v))for(const a of v)
         if(typeof a==='string'&&/^[a-z][a-z0-9:_-]*$/.test(a)&&Number.isNaN(Number(a)))domains.set(a,[]);
     }else if(['and','or','not','nor','nand','xor','iff','if','then'].includes(k))walk(v,d+1);
   }
 }
 walk(raw);return {domains,operators,found};
}

export function probeExtensions(record,rule,index){
 const before=probeFlat(record,rule,index);
 const hasSlug=Object.hasOwn(rule,'slug'),slugOK=isLiteralSlug(rule.slug);
 const {domains,operators,found}=numericDomains(rule.predicate);
 // Never remove an unsupported slug. For supported shapes retain it as
 // metadata; the projection is only a call into the native translator.
 const projected=hasSlug&&slugOK?Object.fromEntries(Object.entries(rule).filter(([k])=>k!=='slug')):rule;
 const slugOnly=hasSlug&&slugOK?probeFlat(record,projected,index):before;
 let numericOnly=before,both=slugOnly,numericError=null;
 if(found){
   const lower=lowerNumericPredicate(rule.predicate,{domains,options:hypotheticalOptions(rule.predicate)});
   if(lower.status==='candidate'){
     // Native predicate syntax already validated by lowering. Replace only for
     // this diagnostic shape probe, never use the result as an executable rule.
     numericOnly=probeFlat(record,{...rule,predicate:[]},index);
     both=probeFlat(record,{...projected,predicate:[]},index);
   }else numericError=lower.code??'unknown';
 }
 return {before,slugOnly,numericOnly,both,hasSlug,slugOK,domains:[...domains.keys()],operators:[...operators],found,numericError};
}
export function createExtensionAudit(){
 const seen=new Set(),stats={occurrences:0,explicitSlug:0,literalSlug:0,numericPredicate:0,baselineCandidates:0,slugRecovered:0,numericRecovered:0,combinedRecovered:0,requiresBoth:0,regressions:0};
 const domains=new Map(),operators=new Map(),numericErrors=new Map(),remaining=new Map(),roots=new Set(),lowRoots=new Set();
 function translate(record,rule,index,context){
   const id=JSON.stringify([record.id,index]);
   if(!seen.has(id)){
     seen.add(id);stats.occurrences++;
     const p=probeExtensions(record,rule,index);
     if(p.hasSlug)stats.explicitSlug++;
     if(p.slugOK)stats.literalSlug++;
     if(p.found)stats.numericPredicate++;
     const base=candidate(p.before),s=candidate(p.slugOnly),n=candidate(p.numericOnly),b=candidate(p.both);
     if(base)stats.baselineCandidates++;
     if(base&&!b)stats.regressions++;
     if(!base&&s)stats.slugRecovered++;
     if(!base&&n)stats.numericRecovered++;
     if(!base&&b){
       stats.combinedRecovered++;
       if(!s&&!n)stats.requiresBoth++;
       if(!record.parentId){
         roots.add(record.id);
         const level=record.system?.level?.value??record.system?.details?.level?.value;
         const cutoff=record.type==='spell'?3:['npc','hazard'].includes(record.type)?6:
           ['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(record.type)?5:null;
         if(cutoff!==null&&Number.isInteger(level)&&level<=cutoff)lowRoots.add(record.id);
       }
     }
     if(p.found){
       p.domains.forEach(k=>inc(domains,k));p.operators.forEach(k=>inc(operators,k));
       if(p.numericError)inc(numericErrors,p.numericError);
     }
     if(!b&&p.both.status!=='disabled')inc(remaining,p.both.code??'unknown');
   }
   // Deliberately return the UNMODIFIED native output to archive validation.
   return translateRule(record,rule,index,context);
 }
 return {translate,result:()=>({...stats,recoveredRootDocuments:roots.size,recoveredLowRootDocuments:lowRoots.size,
  numericDomains:sorted(domains),numericOperators:sorted(operators),numericErrors:sorted(numericErrors),remainingBlockers:sorted(remaining)})};
}
export function readExtensionAudit(directory){
 const a=createExtensionAudit(),base=readProfile(directory,a.translate),audit=a.result();
 if(audit.regressions||audit.occurrences+ (base.statuses.disabled??0)!==base.totals.flat||
    audit.baselineCandidates!==(base.statuses['mapping-review']??0)+(base.statuses['lifecycle-and-mapping-review']??0))
   throw Error('Extension census mismatch');
 return {schemaVersion:1,revision:base.revision,scope:'hypothetical shape opportunities only; not source activation, context authority or RAW coverage',audit};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/extension-audit.mjs <archive-dir> <new-report.json>');
 const r=readExtensionAudit(args[0]);
 writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(r,null,2));
}
