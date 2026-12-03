// Experimental add-only item tag projection. Other-tags are not mechanical
// traits and do not imply a trait's behavior. Removal is deliberately blocked
// until absent-element and ownership semantics have been reviewed.
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const fields=new Set(['key','itemType','itemId','property','mode','value','predicate','priority','ignored','fromEquipment']);
const literal=s=>typeof s==='string'&&/^[a-z][a-z0-9-]*$/.test(s);
const reject=code=>({status:'unsupported',code});
export function compileTagAddition(rule,{types=new Set(),tags=new Set(),options=new Map(),itemIds=new Map()}={}){
 if(rule?.key!=='ItemAlteration'||rule.property!=='other-tags')return reject('wrong-property');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!fields.has(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(rule.mode!=='add')return reject('unsupported-mode');
 if(!literal(rule.value)||!tags.has(rule.value))return reject('unbound-tag');
 if(rule.fromEquipment!==undefined&&typeof rule.fromEquipment!=='boolean')return reject('invalid-equipment-flag');
 const priority=Object.hasOwn(rule,'priority')?rule.priority:120;
 if(!Number.isSafeInteger(priority))return reject('invalid-priority');
 let itemId=null,itemType=null;
 if(Object.hasOwn(rule,'itemId')){
   // Exact binding from source reference to current owner's item instance.
   // Only the literal reference or exact self-ID injection is supported.
   if(typeof rule.itemId!=='string'||!(/^[A-Za-z0-9_-]+$/.test(rule.itemId)||rule.itemId==='{item|id}'))return reject('unsupported-item-id');
   itemId=itemIds.get(rule.itemId);
   if(typeof itemId!=='string'||!itemId)return reject('unbound-item-id');
   // Both forms have different matching behavior in upstream call sites.
   if(Object.hasOwn(rule,'itemType'))return reject('ambiguous-target');
 }else{
   if(typeof rule.itemType!=='string'||!types.has(rule.itemType))return reject('unbound-item-type');
   itemType=rule.itemType;
 }
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 return {status:'candidate',itemId,itemType,tag:rule.value,priority,predicate:p.predicate};
}
export function projectTags(item,contributions,{ownerId,matches}){
 if(!item||typeof ownerId!=='string'||!ownerId||item.ownerId!==ownerId||typeof item.id!=='string'||!item.id||!Array.isArray(item.baseTags)||!item.baseTags.every(literal)||new Set(item.baseTags).size!==item.baseTags.length||!Array.isArray(contributions)||typeof matches!=='function')throw Error('Invalid tag projection');
 const tags=new Set(item.baseTags),trace=[],seen=new Set();
 for(const c of contributions){
   if(c?.status!=='candidate'||typeof c.id!=='string'||!c.id||seen.has(c.id)||!literal(c.tag)||!Number.isSafeInteger(c.priority)||((typeof c.itemId==='string')===(typeof c.itemType==='string')))throw Error('Unverified tag contribution');
   seen.add(c.id);
 }
 for(const c of [...contributions].sort((a,b)=>a.priority-b.priority)){
   if(c.itemId!==null?item.id!==c.itemId:item.type!==c.itemType)continue;
   const active=matches(c.predicate,c.id,item.id);
   if(typeof active!=='boolean')throw Error('Unknown item predicate');
   if(!active)continue;
   const added=!tags.has(c.tag);tags.add(c.tag);
   trace.push({id:c.id,itemId:item.id,tag:c.tag,added});
 }
 return {tags:[...tags],trace};
}
