// Census of the literal RollOption subset; all bindings are hypothetical.
import {readProfile,hypotheticalOptions} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {compileRollOption} from './roll-options.mjs';
import {numericDomains} from './extension-audit.mjs';
import {lowerNumericPredicate} from './numeric-predicate.mjs';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const inc=(m,k)=>m[k]=(m[k]??0)+1;
const key=s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]+$/.test(s)?s:'(dynamic or invalid)';
const top=(m,n=25)=>Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n));
export function probeRollOption(rule){
 const d=rule.domain??'all',p=hypotheticalOptions(rule.predicate);
 const bindings=new Map([[rule.option,rule.option]]);
 if(Array.isArray(rule.suboptions))for(const sub of rule.suboptions)if(typeof sub?.value==='string')bindings.set(rule.option+':'+sub.value,rule.option+':'+sub.value);
 const compile=r=>compileRollOption(r,{domains:new Map([[d,d]]),options:bindings,predicateOptions:p,allowDisplayMetadata:true});
 const initial=compile(rule);let result=initial;
 if(initial.code==='predicate:unsupported-comparison'){
   const n=numericDomains(rule.predicate);
   if(n.found&&lowerNumericPredicate(rule.predicate,{options:p,domains:n.domains}).status==='candidate')result=compile({...rule,predicate:[]});
 }
 return {initial,result};
}
export function createRollOptionCensus(){
 const stats={occurrences:0,candidates:0,numericRecovered:0,toggles:0,constantCandidates:0,toggleCandidates:0,suboptionCandidates:0,displayMetadataCandidates:0,
   fields:Object.create(null),domains:Object.create(null),blockers:Object.create(null),options:Object.create(null),phase:Object.create(null)};
 const roots=new Set(),lowRoots=new Set();
 function observe(r){
   for(const rule of (Array.isArray(r.system?.rules)?r.system.rules:[])){
     if(rule?.key!=='RollOption')continue;
     stats.occurrences++;if(rule.toggleable===true)stats.toggles++;
     for(const f of Object.keys(rule))inc(stats.fields,f);
     inc(stats.domains,key(rule.domain??'all'));inc(stats.phase,key(rule.phase??'applyAEs'));
     const p=probeRollOption(rule);
     if(p.result.status!=='candidate'){inc(stats.blockers,p.result.code??p.result.status);continue;}
     stats.candidates++;if(p.initial.status!=='candidate')stats.numericRecovered++;
     if(p.result.toggleable)stats.toggleCandidates++;else stats.constantCandidates++;
     if(p.result.suboptions.length)stats.suboptionCandidates++;
     if(Object.keys(p.result.display).length)stats.displayMetadataCandidates++;
     inc(stats.options,key(rule.option));
     if(!r.parentId){
       roots.add(r.id);
       const l=r.system?.level?.value??r.system?.details?.level?.value;
       const limit=r.type==='spell'?3:['npc','hazard'].includes(r.type)?6:['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(r.type)?5:null;
       if(limit!==null&&Number.isInteger(l)&&l<=limit)lowRoots.add(r.id);
     }
   }
   for(const c of r.items??[])observe(c);
 }
 return {observe,result:()=>({...stats,rootDocuments:roots.size,lowRootDocuments:lowRoots.size})};
}
export function readRollOptionCensus(directory){
 const c=createRollOptionCensus(),base=readProfile(directory,translateRule,c.observe),stats=c.result();
 if(stats.occurrences!==base.familyOccurrences.RollOption||stats.candidates+Object.values(stats.blockers).reduce((a,b)=>a+b,0)!==stats.occurrences)throw Error('RollOption count mismatch');
 return {schemaVersion:1,revision:base.revision,scope:'hypothetical literal options, not activated gameplay rules',stats};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/roll-option-audit.mjs <archive-dir> <new-report.json>');
 const report=readRollOptionCensus(args[0]);writeFileSync(args[1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,stats:{...report.stats,options:top(report.stats.options),domains:top(report.stats.domains)}},null,2));
}
