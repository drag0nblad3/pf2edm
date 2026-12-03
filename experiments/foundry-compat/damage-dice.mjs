// Experimental damage-dice contribution, not a roll or damage resolver.
// Preserve critical policy, category and scope instead of flattening to damage.
import {compileValue} from './dynamic-value.mjs';
import {compileDieSize} from './die-size.mjs';
import {translatePredicate} from '../../src/lib/rules/imports/foundryTranslation.mjs';
const allowed=new Set(['key','selector','diceNumber','dieSize','damageType','category','critical','predicate','ignored']);
const types=new Set(['acid','bleed','poison','bludgeoning','piercing','slashing','cold','electricity','fire','force','mental','sonic','spirit','vitality','void']);
const sizes=new Set(['d4','d6','d8','d10','d12']);
const literal=s=>typeof s==='string'&&/^[a-z][a-z0-9:_-]*$/.test(s);
const reject=code=>({status:'unsupported',code});
/**
 * @param {Record<string, any>} rule
 * @param {{selectors?: Map<string,string>, selectedSelector?: string, options?: Map<string,string>}} [bindings]
 */
export function compileDamageDice(rule,{selectors=new Map(),selectedSelector,options=new Map()}={}){
 if(rule?.key!=='DamageDice')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!allowed.has(k)))return reject('extra-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 const domains=Array.isArray(rule.selector)?rule.selector:[rule.selector];
 if(!domains.length||domains.length>32||!domains.every(literal)||new Set(domains).size!==domains.length)return reject('selector-shape');
 if(!literal(selectedSelector)||!domains.some(s=>selectors.get(s)===selectedSelector))return reject('unbound-selector');
 let die;
 try{die=compileDieSize(rule.dieSize);}catch(e){if(!e.code)throw e;return reject('unsupported-die-size');}
 if(rule.damageType!=null&&!types.has(rule.damageType))return reject('unsupported-damage-type');
 if(rule.category!=null&&!['precision','persistent','splash'].includes(rule.category))return reject('unsupported-category');
 if(rule.critical!=null&&typeof rule.critical!=='boolean')return reject('invalid-critical');
 if(rule.damageType==='bleed'&&rule.category!=null&&rule.category!=='persistent')return reject('bleed-category-conflict');
 let count;
 try{count=compileValue(rule.diceNumber??0);}catch(e){if(!e.code)throw e;return reject('value:'+e.code);}
 if(typeof rule.diceNumber==='number'&&(!Number.isSafeInteger(rule.diceNumber)||rule.diceNumber<0||rule.diceNumber>64))return reject('invalid-count');
 const p=translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],options);
 if(p.status!=='candidate')return reject('predicate:'+p.code);
 return {status:'candidate',selector:selectedSelector,count,dieSize:rule.dieSize??null,die,damageType:rule.damageType??null,
  category:rule.category??(rule.damageType==='bleed'?'persistent':'ordinary'),critical:rule.critical??null,predicate:p.predicate};
}
// Base identity/type is selected by the authoritative damage caller, not guessed.
// No roll, mitigation, or critical scaling happens here.
export function materializeDamageDice(c,{id,sourceId,facts,base,applicable}){
 if(c?.status!=='candidate'||typeof id!=='string'||!id||typeof sourceId!=='string'||!sourceId||typeof applicable!=='boolean')throw Error('Unverified dice occurrence');
 if(!applicable)return null;
 const count=c.count.evaluate(facts);
 if(!Number.isSafeInteger(count)||count<0||count>64)throw Error('Invalid dice count');
 if(count===0)return null;
 const explicitDie=c.die.evaluate(facts);
 const type=c.damageType??base?.type,dieSize=explicitDie??base?.dieSize;
 if(!types.has(type)||!sizes.has(dieSize))throw Error('Missing authoritative damage base');
 if(c.damageType!=null&&explicitDie==null&&base?.type!==type&&base?.fallbackAuthorized!==true)throw Error('Unreviewed base die fallback');
 const category=type==='bleed'?'persistent':c.category;
 if(type==='bleed'&&c.category!=='ordinary'&&c.category!=='persistent')throw Error('Invalid bleed category');
 return {id,sourceId,selector:c.selector,count,sides:Number(dieSize.slice(1)),type,category,
  criticalPolicy:c.critical===true?'critical-only':c.critical===false?'never-double':'normal'};
}
