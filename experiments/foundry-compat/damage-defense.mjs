// Narrow IWR compiler: ordinary damage-type defenses only. Never convert
// condition/trait immunity, exceptions, custom definitions, or overrides
// into a simple damage-type defense.
import {compileValue} from './dynamic-value.mjs';
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void']);
const families=new Map([['Immunity','immunity'],['Weakness','weakness'],['Resistance','resistance']]);
const reject=code=>({status:'unsupported',code});
/** @param {Record<string,any>} rule
 * @param {{types?:Set<string>,options?:Map<string,string>}} [bindings]
 */
export function compileDamageDefense(rule,{types=new Set(),options=new Map()}={}){
 const kind=families.get(rule?.key);
 if(!kind)return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 const allowed=['key','type','predicate','ignored','mode',...(kind==='immunity'?[]:['value'])];
 if(Object.keys(rule).some(k=>!allowed.includes(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(rule.mode!==undefined&&rule.mode!=='add')return reject('unsupported-mode');
 const selected=Array.isArray(rule.type)?rule.type:[rule.type];
 if(!selected.length||selected.length>15||new Set(selected).size!==selected.length||selected.some(t=>typeof t!=='string'||!damageTypes.has(t)||!types.has(t)))return reject('unbound-damage-type');
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 let value=null;
 if(kind!=='immunity'){
  try{value=compileValue(rule.value);}catch(error){return reject('value:'+error.code);}
 }
 return {status:'candidate',kind,types:[...selected],value,predicate:p.predicate};
}
/** No mutation or application of damage. Each literal type has its own
 * occurrence identity. Caller owns observed activation and fact provenance. */
export function materializeDamageDefense(candidate,{id,ownerId,facts,applicable}){
 if(candidate?.status!=='candidate'||!families.has(candidate.kind[0].toUpperCase()+candidate.kind.slice(1))||typeof id!=='string'||!id||typeof ownerId!=='string'||!ownerId||typeof applicable!=='boolean'||!(facts instanceof Map)||!Array.isArray(candidate.types)||!candidate.types.length||new Set(candidate.types).size!==candidate.types.length||candidate.types.some(t=>!damageTypes.has(t)))throw Error('Unverified damage defense');
 if(!applicable)return [];
 const value=candidate.kind==='immunity'?null:candidate.value.evaluate(facts);
 if(value!==null&&(!Number.isSafeInteger(value)||value<0))throw Error('Invalid defense value');
 if(value===0)return [];
 return candidate.types.map(type=>({id:JSON.stringify([ownerId,id,type]),kind:candidate.kind,type,...(value===null?{}:{value})}));
}
