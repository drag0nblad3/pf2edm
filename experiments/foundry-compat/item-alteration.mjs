// Narrow per-item projection for armor/shield penalties and armor dex cap.
// Never edit inventory, runes, HP, or raw item paths. Recompute from base.
import {compileValue} from './dynamic-value.mjs';
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const policies=Object.freeze({'check-penalty':{types:['armor'],clamp:v=>Math.min(v,0)},'speed-penalty':{types:['armor','shield'],clamp:v=>Math.min(v,0)},'dex-cap':{types:['armor'],clamp:v=>Math.max(v,0)}});
const priorities=Object.freeze({add:120,subtract:120,remove:120,downgrade:130,upgrade:140,override:150});
const fields=new Set(['key','itemType','property','mode','value','predicate','priority','ignored','fromEquipment']);
const reject=code=>({status:'unsupported',code});
export function compileItemAlteration(rule,{bindings=new Map(),options=new Map()}={}){
 if(rule?.key!=='ItemAlteration')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!fields.has(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(!Object.hasOwn(policies,rule.property))return reject('unsupported-property');
 const policy=policies[rule.property];
 if(!policy.types.includes(rule.itemType)||!Object.hasOwn(priorities,rule.mode))return reject('unsupported-type-mode');
 if(rule.fromEquipment!==undefined&&typeof rule.fromEquipment!=='boolean')return reject('invalid-equipment-flag');
 const priority=Object.hasOwn(rule,'priority')?rule.priority:priorities[rule.mode];
 if(!Number.isSafeInteger(priority))return reject('invalid-priority');
 const binding=bindings.get(rule.property);
 if(!binding||typeof binding.slot!=='string'||!binding.slot||!binding.types?.includes(rule.itemType)||!binding.modes?.includes(rule.mode))return reject('unbound-property');
 let value;try{value=compileValue(rule.value);}catch(e){if(!e.code)throw e;return reject('value:'+e.code);}
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 return {status:'candidate',property:rule.property,itemType:rule.itemType,slot:binding.slot,mode:rule.mode,priority,value,predicate:p.predicate,fromEquipment:rule.fromEquipment??null};
}
export function projectItemAlterations(item,contributions,{ownerId,matches,factsFor}){
 if(!item||item.ownerId!==ownerId||typeof ownerId!=='string'||!ownerId||typeof item.id!=='string'||!item.id||!(item.base instanceof Map)||!Array.isArray(contributions)||typeof matches!=='function'||typeof factsFor!=='function')throw Error('Invalid item projection');
 const values=new Map(item.base),trace=[],seen=new Set(),slotPolicies=new Map();
 for(const c of contributions){
  if(c?.status!=='candidate'||typeof c.id!=='string'||!c.id||seen.has(c.id)||!Object.hasOwn(policies,c.property)||!Object.hasOwn(priorities,c.mode)||!Number.isSafeInteger(c.priority))throw Error('Unverified alteration');
  seen.add(c.id);
  if(c.itemType!==item.type)continue;
  if(!policies[c.property].types.includes(item.type)||!Number.isSafeInteger(values.get(c.slot)))throw Error('Missing item base');
  if(slotPolicies.has(c.slot)&&slotPolicies.get(c.slot)!==c.property)throw Error('Conflicting property slot');
  slotPolicies.set(c.slot,c.property);
 }
 for(const c of [...contributions].sort((a,b)=>a.priority-b.priority)){
  if(c.itemType!==item.type)continue;
  const active=matches(c.predicate,c.id,item.id);
  if(typeof active!=='boolean')throw Error('Unknown item predicate');
  if(!active)continue;
  const old=values.get(c.slot),v=c.value.evaluate(factsFor(c.id,item.id));
  const raw=c.mode==='add'?old+v:['subtract','remove'].includes(c.mode)?old-v:c.mode==='upgrade'?Math.max(old,v):c.mode==='downgrade'?Math.min(old,v):v;
  if(!Number.isSafeInteger(raw))throw Error('Invalid item result');
  const next=policies[c.property].clamp(raw);
  values.set(c.slot,next);trace.push({id:c.id,itemId:item.id,slot:c.slot,old,value:next});
 }
 return {values,trace};
}
export {policies,priorities};
