// Experimental derived numeric contributions. No arbitrary actor path writes.
// Each path/phase/mode must be explicitly authorized by a trusted binding.
// Recompute from a fresh base; never reverse operations by subtracting.
import {compileValue} from './dynamic-value.mjs';
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const priorities=Object.freeze({multiply:10,add:20,subtract:20,downgrade:30,upgrade:40,override:50});
const phases=new Set(['applyAEs','beforeDerived','afterDerived','beforeRoll']);
const fields=new Set(['key','path','mode','phase','priority','value','predicate','ignored']);
const literalPath=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/.test(s)&&!s.split('.').some(k=>['__proto__','constructor','prototype'].includes(k));
const reject=code=>({status:'unsupported',code});
export function compileDerived(rule,bindings,options=new Map()){
 if(rule?.key!=='ActiveEffectLike')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!fields.has(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(!literalPath(rule.path))return reject('dynamic-path');
 if(!Object.hasOwn(priorities,rule.mode))return reject('unsupported-mode');
 const phase=Object.hasOwn(rule,'phase')?rule.phase:'applyAEs';
 const priority=Object.hasOwn(rule,'priority')?rule.priority:priorities[rule.mode];
 if(!phases.has(phase)||!Number.isSafeInteger(priority))return reject('invalid-phase-priority');
 const binding=bindings.get(rule.path);
 if(!binding||typeof binding.slot!=='string'||!binding.slot||!binding.phases?.includes(phase)||!binding.modes?.includes(rule.mode))
   return reject('unbound-path');
 const kind=binding.kind??'integer';
 if(!['integer','boolean','rank','flank-threshold'].includes(kind))return reject('unsupported-slot-kind');
 if(kind==='boolean'&&(rule.mode!=='override'||typeof rule.value!=='boolean'))return reject('invalid-boolean-change');
 if(kind==='flank-threshold'&&rule.mode!=='override')return reject('invalid-flank-mode');
 if(kind==='rank'&&!['upgrade','downgrade','override'].includes(rule.mode))return reject('invalid-rank-mode');
 if(kind==='rank'&&typeof rule.value==='number'&&(!Number.isInteger(rule.value)||rule.value<0||rule.value>4))return reject('invalid-rank-value');
 let value;
 try{value=(kind==='boolean'||kind==='flank-threshold'&&typeof rule.value==='boolean')?{references:[],evaluate:()=>rule.value}:compileValue(rule.value);}catch(e){if(!e.code)throw e;return reject('value:'+e.code);}
 const pred=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(pred.status!=='candidate')return reject('predicate:'+pred.code);
 return {status:'candidate',slot:binding.slot,kind,phase,priority,mode:rule.mode,value,predicate:pred.predicate};
}
export function resolveDerived(base,contributions,{phase,factsFor,matches}){
 if(!(base instanceof Map)||!phases.has(phase)||!Array.isArray(contributions)||typeof matches!=='function'||typeof factsFor!=='function')
   throw Error('Invalid derived state input');
 const result=new Map(base),seen=new Set(),slotKinds=new Map(),trace=[];
 for(const [slot,value] of result)if(typeof slot!=='string'||!(Number.isSafeInteger(value)||typeof value==='boolean'))throw Error('Invalid base slot');
 for(const c of contributions){
   if(c?.status!=='candidate'||typeof c.id!=='string'||!c.id||seen.has(c.id)||c.phase!==phase||
     !result.has(c.slot)||!Object.hasOwn(priorities,c.mode)||!Number.isSafeInteger(c.priority))
     throw Error('Unverified contribution');
   const kind=c.kind??'integer',baseValue=result.get(c.slot);
   if(kind==='boolean'?typeof baseValue!=='boolean'||c.mode!=='override':kind==='flank-threshold'? !(typeof baseValue==='boolean'||Number.isSafeInteger(baseValue))||c.mode!=='override':kind==='rank'? ![0,2,4,6,8].includes(baseValue)||!['upgrade','downgrade','override'].includes(c.mode):kind!=='integer'||!Number.isSafeInteger(baseValue))throw Error('Slot type mismatch');
   if(slotKinds.has(c.slot)&&slotKinds.get(c.slot)!==kind)throw Error('Conflicting slot kinds');
   slotKinds.set(c.slot,kind);
   seen.add(c.id);
 }
 // Stable ties preserve caller's reviewed assembly order.
 for(const c of [...contributions].sort((a,b)=>a.priority-b.priority)){
   const applicable=matches(c.predicate,c.id);
   if(typeof applicable!=='boolean')throw Error('Unknown predicate state');
   if(!applicable)continue;
   const old=result.get(c.slot),raw=c.value.evaluate(factsFor(c.id));
   const kind=c.kind??'integer';
   if(kind==='boolean'?typeof raw!=='boolean':kind==='flank-threshold'?!(typeof raw==='boolean'||Number.isSafeInteger(raw)):!Number.isSafeInteger(raw))throw Error('Invalid contribution value');
   if(kind==='rank'&&(raw<0||raw>4))throw Error('Invalid Foundry rank');
   const v=kind==='rank'?raw*2:raw;
   const next=c.mode==='multiply'?Math.trunc(old*v):c.mode==='add'?old+v:
     c.mode==='subtract'?old-v:c.mode==='upgrade'?Math.max(old,v):c.mode==='downgrade'?Math.min(old,v):v;
   if(kind==='boolean'?typeof next!=='boolean':kind==='flank-threshold'?!(typeof next==='boolean'||Number.isSafeInteger(next)):!Number.isSafeInteger(next))throw Error('Invalid derived result');
   result.set(c.slot,next);trace.push({id:c.id,slot:c.slot,old,value:next});
 }
 return {values:result,trace};
}
export {priorities,phases,literalPath};

// This tests only the explicit flank threshold; actual geometry and off-guard
// immunity must be verified independently by the native combat resolver.
export function flankThresholdAllows(value,originLevel){
 if(typeof value==='boolean')return value;
 if(!Number.isSafeInteger(value)||!Number.isSafeInteger(originLevel))throw Error('Unknown flank threshold or origin level');
 return originLevel>value;
}
