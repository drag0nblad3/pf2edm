// A reviewed RollTwice binds one explicit native check selector. The caller
// owns activation, fortune/misfortune conflicts, resource use and expiry.
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const reject=code=>({status:'unsupported',code});
export function compileRollTwice(rule,{selectors=new Map(),options=new Map()}={}){
 if(rule?.key!=='RollTwice')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!['key','selector','keep','predicate','ignored'].includes(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(typeof rule.selector!=='string'||!['higher','lower'].includes(rule.keep))return reject('unsupported-selector-keep');
 const selector=selectors.get(rule.selector);
 if(typeof selector!=='string'||!selector)return reject('unbound-selector');
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 return {status:'candidate',selector,keep:rule.keep,predicate:p.predicate};
}
