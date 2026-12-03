// An observed, active effect can contribute to one explicitly bound native
// statistic. This never activates, expires or grants an effect.
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
import {compileValue} from './dynamic-value.mjs';
const reject=code=>({status:'unsupported',code});
/** @param {Record<string,any>} rule
 * @param {{selector?:string,selectors?:Map<string,string>,options?:Map<string,string>,slug?:string}} [binding]
 */
export function compileActiveModifier(rule,{selector,selectors=new Map(),options=new Map(),slug}={}){
 if(rule?.key!=='FlatModifier')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!['key','type','selector','value','predicate','ignored','slug'].includes(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(rule.type!=='status'||rule.slug!==slug)return reject('unreviewed-type-or-slug');
 const domains=Array.isArray(rule.selector)?rule.selector:[rule.selector];
 if(!domains.length||domains.length>16||new Set(domains).size!==domains.length||domains.some(s=>typeof s!=='string'||!s)||typeof selector!=='string'||!domains.some(s=>selectors.get(s)===selector))return reject('unbound-selector');
 const translated=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(translated.status!=='candidate')return reject('predicate:'+translated.code);
 let value;
 try{value=compileValue(rule.value);}catch(e){return reject('value:'+e.code);}
 return {status:'candidate',selector,type:'status',predicate:translated.predicate,value};
}
