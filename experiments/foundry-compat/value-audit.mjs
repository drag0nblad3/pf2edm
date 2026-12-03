// Diagnostic projection only; never substitute the placeholder into gameplay.
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {probeExtensions} from './extension-audit.mjs';
import {readProfile} from './translator-profile.mjs';
import {compileValue} from './dynamic-value.mjs';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const viable=p=>['mapping-review','lifecycle-and-mapping-review'].includes(p.status);
const inc=(m,k)=>m.set(k,(m.get(k)??0)+1);
const sorted=m=>Object.fromEntries([...m].sort(([a],[b])=>a<b?-1:a>b?1:0));
const damageFields=['damageType','damageCategory','critical'];
export function probeValue(record,rule,index){
 const base=probeExtensions(record,rule,index).both;
 let valueShape=base,compiled=null,error=null;
 if(!Number.isSafeInteger(rule.value)){
   try{
     compiled=compileValue(rule.value);
     valueShape=probeExtensions(record,{...rule,value:0},index).both;
   }catch(e){if(!e.code)throw e;error=e.code;}
 }
 return {base,valueShape,compiled,error};
}
export function createValueAudit(){
 const seen=new Set(),refs=new Map(),errors=new Map(),remaining=new Map(),damagePatterns=new Map(),damageTypes=new Map(),damageCategories=new Map(),roots=new Set(),lowRoots=new Set();
 const counts={occurrences:0,baselineCandidates:0,nonliteralValues:0,compiledValues:0,recovered:0,regressions:0,damageMetadataOccurrences:0};
 function translate(record,rule,index,context){
   const id=JSON.stringify([record.id,index]);
   if(!seen.has(id)){
     seen.add(id);counts.occurrences++;
     const p=probeValue(record,rule,index),b=viable(p.base),v=viable(p.valueShape);
     if(b)counts.baselineCandidates++;
     if(!Number.isSafeInteger(rule.value)){
       counts.nonliteralValues++;
       if(p.compiled){counts.compiledValues++;p.compiled.references.forEach(k=>inc(refs,k));}
       else inc(errors,p.error??'unknown');
     }
     if(b&&!v)counts.regressions++;
     if(!b&&v){
       counts.recovered++;
       if(!record.parentId){
         roots.add(record.id);
         const l=record.system?.level?.value??record.system?.details?.level?.value;
         const cutoff=record.type==='spell'?3:['npc','hazard'].includes(record.type)?6:['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(record.type)?5:null;
         if(cutoff!==null&&Number.isInteger(l)&&l<=cutoff)lowRoots.add(record.id);
       }
     }
     if(!v&&p.valueShape.status!=='disabled')inc(remaining,p.valueShape.code??'unknown');
     const fields=damageFields.filter(k=>Object.hasOwn(rule,k));
     if(fields.length){
       counts.damageMetadataOccurrences++;inc(damagePatterns,fields.join('+'));
       if(fields.includes('damageType'))inc(damageTypes,typeof rule.damageType==='string'&&/^[a-z-]+$/.test(rule.damageType)?rule.damageType:'(dynamic or unsupported)');
       if(fields.includes('damageCategory'))inc(damageCategories,typeof rule.damageCategory==='string'&&/^[a-z-]+$/.test(rule.damageCategory)?rule.damageCategory:'(dynamic or unsupported)');
     }
   }
   return translateRule(record,rule,index,context);
 }
 return {translate,result:()=>({...counts,recoveredRootDocuments:roots.size,recoveredLowRootDocuments:lowRoots.size,
  factReferences:sorted(refs),formulaErrors:sorted(errors),remainingBlockers:sorted(remaining),damageFieldPatterns:sorted(damagePatterns),damageTypes:sorted(damageTypes),damageCategories:sorted(damageCategories)})};
}
export function readValueAudit(directory){
 const a=createValueAudit(),base=readProfile(directory,a.translate),audit=a.result();
 if(audit.regressions||audit.occurrences+(base.statuses.disabled??0)!==base.totals.flat)throw Error('Value census mismatch');
 return {schemaVersion:1,revision:base.revision,scope:'shape only; no proof of fact availability, integral output or damage execution',audit};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/value-audit.mjs <archive-dir> <new-report.json>');
 const r=readValueAudit(args[0]);
 writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 const top=m=>Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,20));
 console.log(JSON.stringify({...r,audit:{...r.audit,factReferences:top(r.audit.factReferences)}},null,2));
}
