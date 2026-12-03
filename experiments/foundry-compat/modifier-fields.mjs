// Diagnostic only: neutral explicit defaults from pinned Foundry schemas.
// Never remove meaningful slug, priority, equipment gates, damage metadata,
// bounds, tags or post-roll behavior. No changes to native runtime.
import {translateRule} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {probeFlat,readProfile} from './translator-profile.mjs';

const neutral=Object.freeze({
 slug:null,priority:100,force:false,hideIfDisabled:false,
 critical:null,removeAfterRoll:false,battleForm:false,
 requiresEquipped:null,requiresInvestment:null
});
const nativeFields=new Set(['key','selector','type','value','predicate','ignored','label']);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const inc=(m,k)=>m.set(k,(m.get(k)??0)+1);
const counts=m=>Object.fromEntries([...m].sort(([a],[b])=>cmp(a,b)));
const viable=p=>p.status==='mapping-review'||p.status==='lifecycle-and-mapping-review';
export function normalizeNeutralDefaults(rule){
 if(!rule||rule.key!=='FlatModifier')return {rule,removed:[]};
 const copy={...rule},removed=[];
 for(const [field,value] of Object.entries(neutral)){
   if(Object.hasOwn(copy,field)&&Object.is(copy[field],value)){
     delete copy[field];removed.push(field);
   }
 }
 return {rule:copy,removed:removed.sort(cmp)};
}
export function translateWithDefaults(record,rule,index,context){
 return translateRule(record,normalizeNeutralDefaults(rule).rule,index,context);
}

// Bound diagnostic categories, no prose or raw data included in output.
function fieldShape(v){
 if(v===null)return 'null';
 if(Array.isArray(v))return v.length?'nonempty-array':'empty-array';
 if(typeof v==='boolean')return String(v);
 if(typeof v==='number')return Number.isSafeInteger(v)?'integer':'other-number';
 if(typeof v==='string')return /[{}@]/.test(v)?'dynamic-string':'literal-string';
 return typeof v;
}

export function createFieldAudit(){
 const seen=new Set(),extras=new Map(),patterns=new Map(),shapes=new Map(),removedCounts=new Map(),
 transitions=new Map(),recoveredFields=new Map(),rootIds=new Set(),lowRootIds=new Set();
 let recovered=0,previouslyBlocked=0,regressed=0;
 function translate(record,rule,index,context){
   const id=JSON.stringify([record.id,index]);
   if(!seen.has(id)){
     seen.add(id);
     const fields=Object.keys(rule).filter(k=>!nativeFields.has(k)).sort(cmp);
     if(fields.length)inc(patterns,fields.join('+'));
     for(const f of fields){inc(extras,f);inc(shapes,f+':'+fieldShape(rule[f]));}
     const normalized=normalizeNeutralDefaults(rule);
     normalized.removed.forEach(f=>inc(removedCounts,f));
     const before=probeFlat(record,rule,index,translateRule);
     const after=probeFlat(record,normalized.rule,index,translateRule);
     if(!viable(before)&&before.status!=='disabled')previouslyBlocked++;
     if(viable(before)&&!viable(after))regressed++;
     if(!viable(before)&&viable(after)){
       recovered++;
       normalized.removed.forEach(f=>inc(recoveredFields,f));
       if(!record.parentId){
         rootIds.add(record.id);
         const l=record.system?.level?.value??record.system?.details?.level?.value;
         const cutoff=record.type==='spell'?3:['npc','hazard'].includes(record.type)?6:
          ['feat','effect','equipment','weapon','armor','shield','consumable','ammo'].includes(record.type)?5:null;
         if(cutoff!==null&&Number.isInteger(l)&&l<=cutoff)lowRootIds.add(record.id);
       }
     }
     if(before.status!==after.status||before.code!==after.code)
       inc(transitions,(before.code??before.status)+' -> '+(after.code??after.status));
   }
   return translateWithDefaults(record,rule,index,context);
 }
 function result(){
   return {activeFlatOccurrences:seen.size,previouslyBlocked,recovered,regressed,
     distinctRecoveredRoots:rootIds.size,distinctRecoveredLowRoots:lowRootIds.size,
     extraFieldCounts:counts(extras),extraFieldPatterns:counts(patterns),extraFieldValueShapes:counts(shapes),
     explicitDefaultsRemoved:counts(removedCounts),recoveredFieldCounts:counts(recoveredFields),transitions:counts(transitions)};
 }
 return {translate,result};
}
export function readFieldAudit(directory){
 const a=createFieldAudit();
 const profile=readProfile(directory,a.translate);
 const audit=a.result();
 if(audit.regressed)throw Error('Neutral-default normalization regressed an existing candidate');
 return {schemaVersion:1,revision:profile.revision,scope:'diagnostic only; default normalization is not lifecycle or runtime approval',audit,profile};
}
