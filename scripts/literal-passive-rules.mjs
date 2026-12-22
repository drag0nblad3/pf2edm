// Passive Rule Elements without predicates, normalized to the
// statistic names the shared RuleRegistry handlers read. Any other field,
// predicate, selector or value is left to the caller as unresolved.
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const selectors={'saving-throw':['fortitude','reflex','will'],fortitude:['fortitude'],reflex:['reflex'],will:['will'],ac:['ac'],perception:['perception'],initiative:['initiative'],'attack-roll':['attack'],'skill-check':skills,'land-speed':['land-speed'],'all-speeds':['all-speeds'],...Object.fromEntries(skills.map(s=>[s,[s]]))};
const only=(rule,keys)=>Object.keys(rule).every(k=>keys.includes(k));
const types=new Set(['status','circumstance','item','untyped']);

const literal=v=>Number.isSafeInteger(v)&&v!==0;
/** @param {(value:unknown)=>boolean} [accepts] which values compile; literal integers by default.
 * @param {readonly string[]} [extra] further statistics the caller's live owner reads. */
export function literalModifier(rule,accepts=literal,extra=[]){
 if(rule?.key!=='FlatModifier'||!only(rule,['key','selector','type','value','slug']))return;
 const type=rule.type??'untyped',list=[rule.selector].flat();
 if(!types.has(type)||!accepts(rule.value))return;
 if(rule.slug!==undefined&&(typeof rule.slug!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(rule.slug)))return;
 if(!list.length||!list.every(s=>Object.hasOwn(selectors,s)||extra.includes(s)))return;
 return {selectors:[...new Set(list.flatMap(s=>selectors[s]??[s]))],type,value:rule.value,...(rule.slug===undefined?{}:{slug:rule.slug})};
}
export function literalDefense(rule,accepts=literal){
 if(!['Resistance','Weakness'].includes(rule?.key)||!only(rule,['key','type','value']))return;
 const list=[rule.type].flat();
 if(!accepts(rule.value)||typeof rule.value==='number'&&rule.value<1||!list.length||!list.every(t=>typeof t==='string'))return;
 return {types:[...new Set(list)],value:rule.value};
}
/** Registry-shaped `{type,data}` parts of one rule, or undefined. */
export function passiveParts(rule,accepts=literal,extra=[]){
 const m=literalModifier(rule,accepts,extra);
 if(m)return m.selectors.map(selector=>({key:selector,type:'FlatModifier',data:{selector,type:m.type,value:m.value,...(m.slug?{slug:m.slug}:{})}}));
 const d=literalDefense(rule,accepts);
 return d?.types.map(type=>({key:type,type:rule.key,data:{type,value:d.value}}));
}
