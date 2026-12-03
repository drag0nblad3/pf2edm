// Plain trait changes only. Parameterized or configuration-bearing traits
// need their own native handlers and must never be flattened to a string.
import {compileTagAddition} from './item-tags.mjs';
const plain=s=>typeof s==='string'&&/^[a-z][a-z-]*$/.test(s)&&
 !/^(?:area|versatile|modular|thrown|combination|fatal|deadly|two-hand|reach|range|scatter)(?:-|$)/.test(s);
const reject=code=>({status:'unsupported',code});
export function compilePlainTrait(rule,{allowedTraits=new Set(),types=new Set(),itemIds=new Map(),options=new Map()}={}){
 if(rule?.key!=='ItemAlteration'||rule.property!=='traits')return reject('wrong-property');
 if(rule.ignored===true)return {status:'disabled'};
 if(!['add','subtract','remove'].includes(rule.mode))return reject('unsupported-mode');
 if(!plain(rule.value)||!allowedTraits.has(rule.value))return reject('unbound-plain-trait');
 // Share the exact targeting/predicate grammar with the item tag adapter.
 const c=compileTagAddition({...rule,property:'other-tags',mode:'add'},{types,tags:allowedTraits,itemIds,options});
 if(c.status!=='candidate')return c;
 const {tag,...rest}=c;
 return {...rest,trait:tag,operation:rule.mode==='add'?'add':'remove'};
}
export function projectPlainTraits(item,contributions,{ownerId,matches}){
 if(!item||typeof ownerId!=='string'||!ownerId||item.ownerId!==ownerId||typeof item.id!=='string'||!item.id||
  !Array.isArray(item.baseTraits)||!item.baseTraits.every(t=>typeof t==='string'&&t.length>0)||new Set(item.baseTraits).size!==item.baseTraits.length||
  !Array.isArray(contributions)||typeof matches!=='function')throw Error('Invalid trait projection');
 const traits=new Set(item.baseTraits),seen=new Set(),trace=[];
 for(const c of contributions){
   if(c?.status!=='candidate'||typeof c.id!=='string'||!c.id||seen.has(c.id)||!plain(c.trait)||
     !['add','remove'].includes(c.operation)||!Number.isSafeInteger(c.priority)||
     ((typeof c.itemId==='string')===(typeof c.itemType==='string')))throw Error('Unverified trait contribution');
   seen.add(c.id);
 }
 for(const c of [...contributions].sort((a,b)=>a.priority-b.priority)){
   if(c.itemId!==null?c.itemId!==item.id:c.itemType!==item.type)continue;
   const active=matches(c.predicate,c.id,item.id);
   if(typeof active!=='boolean')throw Error('Unknown trait predicate');
   if(!active)continue;
   const had=traits.has(c.trait);
   if(c.operation==='add')traits.add(c.trait);else traits.delete(c.trait);
   trace.push({id:c.id,itemId:item.id,trait:c.trait,operation:c.operation,changed:c.operation==='add'?!had:had});
 }
 return {traits:[...traits],trace};
}
