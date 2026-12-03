// Diagnostic slot bindings, not production permission or base provenance.
import {compileDerived,phases,priorities} from './derived-state.mjs';
import {readProfile,hypotheticalOptions} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {lowerNumericPredicate} from './numeric-predicate.mjs';
import {numericDomains} from './extension-audit.mjs';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const boolPaths=new Set(['system.attributes.hp.negativeHealing','system.attributes.flanking.flankable']);
const skills=new Set(['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
const rankPath=p=>typeof p==='string'&&(/^system\.skills\.([a-z]+)\.rank$/.test(p)&&skills.has(p.split('.')[2]));
const inc=(m,k)=>m.set(k,(m.get(k)??0)+1);
const sorted=m=>Object.fromEntries([...m].sort(([a],[b])=>a<b?-1:a>b?1:0));
const bound=(p,kind)=>new Map([[p,{slot:p,kind,phases:[...phases],modes:Object.keys(priorities)}]]);
export function probeTypedDerived(rule){
 const options=hypotheticalOptions(rule.predicate),p=rule.path;
 const baseline=compileDerived(rule,bound(p,'integer'),options);
 const kind=p==='system.attributes.flanking.offGuardable'?'flank-threshold':boolPaths.has(p)?'boolean':rankPath(p)?'rank':'integer';
 const typed=compileDerived(rule,bound(p,kind),options);
 let combined=typed;
 if(typed.code==='predicate:unsupported-comparison'){
   const d=numericDomains(rule.predicate);
   if(d.found&&lowerNumericPredicate(rule.predicate,{options,domains:d.domains}).status==='candidate')
     combined=compileDerived({...rule,predicate:[]},bound(p,kind),options);
 }
 return {baseline,typed,combined,kind};
}
export function auditTypedDerived(directory){
 const stats={occurrences:0,baseline:0,typed:0,combined:0,booleanCandidates:0,rankCandidates:0,flankThresholdCandidates:0,added:0,reclassifiedBlocked:0};
 const paths=new Map(),bools=new Map(),ranks=new Map(),remaining=new Map(),valueKinds=new Map(),addedRoots=new Set(),lowRoots=new Set();
 function visit(r){
   for(const rule of (Array.isArray(r.system?.rules)?r.system.rules:[])){
     if(rule?.key!=='ActiveEffectLike')continue;
     stats.occurrences++;
     const p=probeTypedDerived(rule),b=p.baseline.status==='candidate',t=p.typed.status==='candidate',c=p.combined.status==='candidate';
     if(b)stats.baseline++;if(t)stats.typed++;if(c)stats.combined++;
     if(c&&p.kind==='boolean'){stats.booleanCandidates++;inc(bools,rule.path);}
     if(c&&p.kind==='rank'){stats.rankCandidates++;inc(ranks,rule.path);}
     if(c&&p.kind==='flank-threshold')stats.flankThresholdCandidates++;
     if(c&&!b){
       stats.added++;inc(paths,rule.path);
       if(!r.parentId){
         addedRoots.add(r.id);
         const level=r.system?.level?.value??r.system?.details?.level?.value;
         const cutoff=r.type==='spell'?3:['npc','hazard'].includes(r.type)?6:['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(r.type)?5:null;
         if(cutoff!==null&&Number.isInteger(level)&&level<=cutoff)lowRoots.add(r.id);
       }
     }
     if(b&&!c)stats.reclassifiedBlocked++;
     if(!c){inc(remaining,p.combined.code??p.combined.status);inc(valueKinds,rule.value===null?'null':Array.isArray(rule.value)?'array':typeof rule.value);}
   }
   for(const child of r.items??[])visit(child);
 }
 const base=readProfile(directory,translateRule,visit);
 if(stats.occurrences!==base.familyOccurrences.ActiveEffectLike||stats.combined!==stats.baseline+stats.added-stats.reclassifiedBlocked)throw Error('Derived census mismatch');
 return {schemaVersion:1,revision:base.revision,scope:'hypothetical typed slot and predicate shape only; no activation or state binding proof',...stats,
  addedRootDocuments:addedRoots.size,addedLowRootDocuments:lowRoots.size,booleanPaths:sorted(bools),rankPaths:sorted(ranks),additionalPaths:sorted(paths),remaining:sorted(remaining),remainingValueKinds:sorted(valueKinds)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/typed-derived-audit.mjs <archive-dir> <new-report.json>');
 const r=auditTypedDerived(args[0]);writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(r,null,2));
}
