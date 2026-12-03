// Explicit standalone natural attacks only. The native caller supplies
// authoritative proficiency, ability modifiers and any reviewed unarmed runes.
const reject=code=>({status:'unsupported',code});
const allowedTraits=new Set(['agile','finesse','unarmed']);
const damageTypes=new Set(['bludgeoning','piercing','slashing']);
/** @param {Record<string,any>} rule
 * @param {{labels?:Map<string,string>,slugs?:Set<string>,baseTypes?:Set<string>}} [bindings]
 */
export function compileNaturalStrike(rule,{labels=new Map(),slugs=new Set(),baseTypes=new Set()}={}){
 if(rule?.key!=='Strike')return reject('wrong-family');
 if(rule.ignored===true)return {status:'disabled'};
 if(Object.keys(rule).some(k=>!['key','category','group','baseType','damage','traits','label','slug','img','range','ignored'].includes(k)))return reject('unreviewed-field');
 if(rule.ignored!==undefined&&rule.ignored!==false)return reject('invalid-ignored');
 if(rule.category!=='unarmed'||rule.group!=='brawling'||(rule.range!==undefined&&rule.range!==null))return reject('unsupported-attack');
 if(rule.baseType!==undefined&&!baseTypes.has(rule.baseType))return reject('unbound-base-type');
 if(rule.slug!==undefined&&(!slugs.has(rule.slug)||typeof rule.slug!=='string'))return reject('unbound-slug');
 const name=labels.get(rule.label);
 if(typeof name!=='string'||!name.trim()||name.length>80)return reject('unbound-label');
 if(rule.img!==undefined&&(typeof rule.img!=='string'||! /^(?:systems\/pf2e\/icons\/|icons\/)[a-zA-Z0-9_./-]+\.webp$/.test(rule.img)||rule.img.includes('..')))return reject('unsupported-image-metadata');
 const d=rule.damage?.base;
 if(!d||Object.keys(rule.damage).some(k=>k!=='base')||Object.keys(d).some(k=>!['damageType','dice','die','modifier'].includes(k))||!damageTypes.has(d.damageType)||d.dice!==1||!['d4','d6','d8'].includes(d.die)||(d.modifier!==undefined&&d.modifier!==0))return reject('unsupported-damage-base');
 if(!Array.isArray(rule.traits)||new Set(rule.traits).size!==rule.traits.length||rule.traits.some(t=>!allowedTraits.has(t)))return reject('unsupported-traits');
 return {status:'candidate',name,group:'brawling',damageType:d.damageType,damageDie:Number(d.die.slice(1)),damageDice:1,traits:[...new Set([...rule.traits,'unarmed'])]};
}
/** New attacks are not physical inventory. No automatic rune progression. */
export function materializeNaturalStrike(candidate,scope){
 if(candidate?.status!=='candidate'||!scope||typeof scope.id!=='string'||!scope.id||!Number.isSafeInteger(scope.level)||scope.level<1||scope.level>20||![0,2,4,6,8].includes(scope.rank)||![scope.str,scope.dex,scope.specialization].every(Number.isSafeInteger)||scope.specialization<0||typeof scope.thief!=='boolean')throw Error('Unverified Strike statistic base');
 const finesse=candidate.traits.includes('finesse'),useDex=finesse&&scope.dex>scope.str;
 return {id:scope.id,name:candidate.name,group:'brawling',attackBonus:(useDex?scope.dex:scope.str)+(scope.rank?scope.level+scope.rank:0),attackAttribute:useDex?'dex':'str',potency:0,striking:0,handsRequired:0,attackHands:0,damageDice:1,damageDie:candidate.damageDie,damageType:candidate.damageType,damageBonus:(scope.thief&&finesse?scope.dex:scope.str)+scope.specialization,propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:candidate.traits.map(t=>t[0].toUpperCase()+t.slice(1))};
}
