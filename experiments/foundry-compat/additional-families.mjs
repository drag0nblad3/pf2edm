// Diagnostic family shapes only, no lifecycle or predicate authority.
import {readProfile,hypotheticalOptions} from './translator-profile.mjs';
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {compilePlainTrait} from './item-traits.mjs';
import {compileTagAddition} from './item-tags.mjs';
import {compileDamageDice} from './damage-dice.mjs';
import {compileItemAlteration,policies,priorities} from './item-alteration.mjs';
import {compileSelectedSkill,selectedSkillPath} from './selected-skill.mjs';
import {phases} from './derived-state.mjs';
import {numericDomains} from './extension-audit.mjs';
import {lowerNumericPredicate} from './numeric-predicate.mjs';
import {writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const inc=(m,k)=>m[k]=(m[k]??0)+1;
const key=s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]+$/.test(s)?s:'(dynamic or invalid)';
const bucket=()=>({occurrences:0,candidates:0,numericRecovered:0,candidateDomains:Object.create(null),rootDocuments:0,lowRootDocuments:0,blockers:Object.create(null),fields:Object.create(null),domains:Object.create(null),categories:Object.create(null)});
export function probeFamily(rule){
 const options=hypotheticalOptions(rule.predicate);
 let compile;
 if(rule.key==='DamageDice'){
   const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
   const mapped=new Map(selectors.filter(s=>typeof s==='string').map(s=>[s,s]));
   compile=r=>compileDamageDice(r,{selectors:mapped,selectedSelector:selectors[0],options});
 }else if(rule.key==='ItemAlteration'){
   const bindings=new Map(Object.entries(policies).map(([p,v])=>[p,{slot:p,types:v.types,modes:Object.keys(priorities)}]));
   compile=r=>r.property==='other-tags'?compileTagAddition(r,{types:new Set([r.itemType]),tags:new Set([r.value]),itemIds:new Map([[r.itemId,'hypothetical-item-instance']]),options}):r.property==='traits'?compilePlainTrait(r,{types:new Set([r.itemType]),allowedTraits:new Set([r.value]),itemIds:new Map([[r.itemId,'hypothetical-item-instance']]),options}):compileItemAlteration(r,{bindings,options});
 }else if(rule.key==='ActiveEffectLike'&&rule.path===selectedSkillPath){
   const bindings=new Map([['system.skills.nature.rank',{slot:'nature',kind:'rank',phases:[...phases],modes:['override','upgrade','downgrade']}]]);
   compile=r=>compileSelectedSkill(r,bindings,options,{ownerId:'hypothetical',sourceInstanceId:'hypothetical',choice:{ownerId:'hypothetical',sourceInstanceId:'hypothetical',flag:'skill',confirmed:true,value:'nature'},allowedSkills:new Set(['nature'])});
 }else return null;
 const initial=compile(rule);let result=initial;
 if(initial.code==='predicate:unsupported-comparison'){
   const d=numericDomains(rule.predicate);
   if(d.found&&lowerNumericPredicate(rule.predicate,{options,domains:d.domains}).status==='candidate')
     result=compile({...rule,predicate:[]});
 }
 return {initial,result};
}
export function createFamilyCensus(){
 const families={DamageDice:bucket(),ItemAlteration:bucket(),SelectedSkill:bucket()};
 const roots=new Map(Object.keys(families).map(k=>[k,new Set()])),lowRoots=new Map(Object.keys(families).map(k=>[k,new Set()]));
 function observe(r){
  for(const rule of (Array.isArray(r.system?.rules)?r.system.rules:[])){
   const family=rule?.key==='ActiveEffectLike'&&rule.path===selectedSkillPath?'SelectedSkill':rule?.key;
   if(!Object.hasOwn(families,family))continue;
   const f=families[family];f.occurrences++;
   const p=probeFamily(rule);
   if(p.result.status==='candidate'){
     f.candidates++;
     if(family==='ItemAlteration')inc(f.candidateDomains,key(rule.property));
     if(p.initial.status!=='candidate')f.numericRecovered++;
     if(!r.parentId){
       roots.get(family).add(r.id);
       const l=r.system?.level?.value??r.system?.details?.level?.value;
       const limit=r.type==='spell'?3:['npc','hazard'].includes(r.type)?6:['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(r.type)?5:null;
       if(limit!==null&&Number.isInteger(l)&&l<=limit)lowRoots.get(family).add(r.id);
     }
   }else inc(f.blockers,p.result.code??p.result.status);
   for(const k of Object.keys(rule))inc(f.fields,k);
   if(family==='DamageDice'){
     for(const s of Array.isArray(rule.selector)?rule.selector:[rule.selector])inc(f.domains,key(s));
     inc(f.categories,key(rule.category??'ordinary'));
   }else if(family==='ItemAlteration'){
     inc(f.domains,key(rule.property));inc(f.categories,key(rule.mode));
   }
  }
  for(const c of r.items??[])observe(c);
 }
 return {observe,result:()=>{for(const k of Object.keys(families)){families[k].rootDocuments=roots.get(k).size;families[k].lowRootDocuments=lowRoots.get(k).size;}return families;}};
}
export function readFamilyCensus(directory){
 const c=createFamilyCensus(),base=readProfile(directory,translateRule,c.observe),families=c.result();
 for(const k of ['DamageDice','ItemAlteration'])if(families[k].occurrences!==base.familyOccurrences[k])throw Error('Family count mismatch: '+k);
 for(const f of Object.values(families))if(f.occurrences!==f.candidates+Object.values(f.blockers).reduce((a,b)=>a+b,0))throw Error('Family classification mismatch');
 return {schemaVersion:1,revision:base.revision,scope:'hypothetical shape and reviewed binding requirements, not gameplay automation',families};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/additional-families.mjs <archive-dir> <new-report.json>');
 const r=readFamilyCensus(args[0]);writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 const top=m=>Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,20));
 console.log(JSON.stringify({...r,families:Object.fromEntries(Object.entries(r.families).map(([k,v])=>[k,{...v,domains:top(v.domains)}]))},null,2));
}
