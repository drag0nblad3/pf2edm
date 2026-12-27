import inventory from '../../../data/compendium/owned-rule-inventory.json';
import type {RuleContext} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {translatePredicate} from './foundryTranslation.mjs';
import {ownedRecord} from './ownedChoiceGrants';

/** Read-only acquisition choices. A native owner binds known options and
 * actor lists; the rule element chooses the list, never the other way around.
 * No arbitrary actor property access or automatic selection. */
export type ValueChoiceContext={
 readonly options:Readonly<Record<string,boolean>>;
 readonly lists?:Readonly<Record<string,readonly string[]>>;
};
type Selector={readonly flag:string}|{readonly rollOption:string};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const literal=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const sourceFor=(id:string)=>{const r=ownedRecord(id);return r&&r.type==='feat'&&!r.parentId&&['ORC','OGL'].includes(r.publication.license)?r:undefined;};
function choiceRule(id:string,selector:Selector){
 const source=sourceFor(id);if(!source)return;
 const sets=source.system.rules.filter(r=>r.key==='ChoiceSet'&&r.ignored!==true&&('flag' in selector?r.flag===selector.flag:r.rollOption===selector.rollOption));
 if(sets.length!==1||Object.keys(sets[0]).some(k=>!['key','flag','slug','choices','predicate','rollOption','prompt','adjustName','priority','ignored'].includes(k)))return;
 return {source,rule:sets[0]};
}
function truth(raw:unknown,context:ValueChoiceContext):boolean|undefined{
 if(raw===undefined)return true;
 if(Object.entries(context.options).some(([key,value])=>!literal(key)||typeof value!=='boolean'))return;
 const options=new Map(Object.keys(context.options).map(key=>[key,key]));
 const translated=translatePredicate(raw,options);
 if(translated.status!=='candidate'||!isPredicate(translated.predicate))return;
 const ruleContext:RuleContext={actorId:'acquisition',targetIds:[],source:{id:'acquisition',name:'Acquisition',kind:'feat'},actionId:'choose',traits:{},options:Object.keys(context.options).filter(key=>context.options[key]),facts:{}};
 return matchesPredicate(translated.predicate,ruleContext);
}
/** Undefined denotes an unhandled or ambiguous rule, not a permissive list.
 * Empty denotes a known choice with no legal options. The caller remains the
 * authority for ownership, prerequisite checks and saving an explicit choice. */
export function publishedValueChoices(id:string,selector:Selector,context:ValueChoiceContext):readonly string[]|undefined{
 const selected=choiceRule(id,selector);if(!selected)return;
 const {rule}=selected,active=truth(rule.predicate,context);if(active===undefined)return;
 let choices:{value:string;predicate?:unknown}[];
 if(Array.isArray(rule.choices)){
  if(!rule.choices.every(c=>object(c)&&literal(c.value)&&Object.keys(c).every(k=>['value','label','img','predicate'].includes(k))))return;
  choices=rule.choices as typeof choices;
 }else if(literal(rule.choices)&&context.lists&&Object.hasOwn(context.lists,rule.choices)){
  const values=context.lists[rule.choices];if(!Array.isArray(values)||!values.every(literal))return;
  choices=values.map(value=>({value}));
 }else return;
 if(new Set(choices.map(c=>c.value)).size!==choices.length)return;
 const eligible=choices.map(c=>({value:c.value,holds:truth(c.predicate,context)}));
 if(eligible.some(c=>c.holds===undefined))return;
 return active?eligible.filter(c=>c.holds).map(c=>c.value):[];
}


/** Bind only known ordinary skills to the source's acquisition-time rank-zero
 * predicates. Foundry may encode a skill either as a slug or a complete rank
 * path. Reject foreign/ambiguous values rather than interpreting actor paths. */
export function publishedSkillValueChoices<T extends string>(id:string,flag:string,skills:readonly T[],isTrained:(skill:T)=>boolean):readonly T[]|undefined{
 const options:Record<string,boolean>={},values=new Map<string,T>();
 for(const skill of skills){
  if(!/^[a-z][a-z-]*$/.test(skill)||values.has(skill))return;
  options['skill:'+skill+':rank:0']=!isTrained(skill);
  values.set(skill,skill);values.set('system.skills.'+skill+'.rank',skill);
 }
 const selected=publishedValueChoices(id,{flag},{options});
 if(selected===undefined)return;
 const result: T[]=[];
 for(const value of selected){
  const skill=values.get(value);
  if(skill===undefined||result.includes(skill))return;
  result.push(skill);
 }
 return result;
}

type Deity=typeof inventory.deities[number];
const deities=new Map(inventory.deities.map(d=>[d.id,d]));
const deityChoicesCache=new Map<string,readonly string[]|undefined>();
const deityGrantCache=new Map<string,boolean>();
/** The offline inventory gives the legal sanctifications. None alongside a
 * trait means optional; a single trait without None means required. This
 * projects exactly the Foundry options that ChoiceSet predicates read. */
function deityContext(d:Deity,domains:readonly string[]):ValueChoiceContext|undefined{
 const sanctification=d.sanctification;
 if(!sanctification.length||sanctification.some(s=>!['None','Holy','Unholy'].includes(s))||!sanctification.includes('None')&&sanctification.length!==1||d.font.some(f=>f!=='heal'&&f!=='harm'))return;
 const options:Record<string,boolean>={deity:true,'deity:primary:font:heal':d.font.includes('heal'),'deity:primary:font:harm':d.font.includes('harm')};
 for(const trait of ['holy','unholy'] as const){
  const allowed=sanctification.includes(trait==='holy'?'Holy':'Unholy');
  options['deity:primary:sanctification:can:'+trait]=allowed&&sanctification.includes('None');
  options['deity:primary:sanctification:must:'+trait]=allowed&&!sanctification.includes('None');
 }
 // An acquisition prompt is evaluated before a sanctification is selected.
 for(const value of ['none','holy','unholy'])options['sanctification:'+value]=false;
 return {options,lists:{'system.details.deities.domains':domains}};
}
export function publishedDeityValueChoices(id:string,selector:Selector,deityId:string,heldPrimaryDomains?:readonly string[]):readonly string[]|undefined{
 const deity=deities.get(deityId);if(!deity)return;
 const key=JSON.stringify([id,selector,deityId]);
 if(heldPrimaryDomains===undefined&&deityChoicesCache.has(key))return deityChoicesCache.get(key);
 const context=deityContext(deity,heldPrimaryDomains??deity.domains);
 const choices=context&&publishedValueChoices(id,selector,context);
 const immutable=choices&&Object.freeze(choices);
 if(heldPrimaryDomains===undefined)deityChoicesCache.set(key,immutable);
 return immutable;
}
/** The existing offline deity inventory admits only deity/pantheon roots.
 * Their exact categories are not serialized. Prove that the source filter
 * accepts both possible categories, and that its dependent GrantItem consumes
 * this very selection. A changed/narrower filter cannot silently admit one. */
export function publishedDeityGrantEligible(id:string,deityId:string):boolean{
 if(!deities.has(deityId))return false;
 // Eligibility is identical for every admitted inventory deity: the current
 // source filter must cover both possible categories. Cache per source.
 if(deityGrantCache.has(id))return deityGrantCache.get(id)!;
 const result=deityGrantSourceEligible(id);
 deityGrantCache.set(id,result);return result;
}
function deityGrantSourceEligible(id:string):boolean{
 const selected=choiceRule(id,{flag:'deity'});if(!selected)return false;
 const {source,rule}=selected,c=rule.choices;
 if(!object(c)||c.itemType!=='deity'||!Array.isArray(c.filter)||!c.filter.length||Object.keys(c).some(k=>k!=='itemType'&&k!=='filter'))return false;
 const context={options:{deity:false}};
 if(truth(rule.predicate,context)!==true)return false;
 const grants=source.system.rules.filter(r=>r.ignored!==true&&r.key==='GrantItem'&&r.uuid==='{item|flags.system.rulesSelections.deity}');
 if(grants.length!==1||Object.keys(grants[0]).some(k=>!['key','uuid','predicate','allowDuplicate','ignored'].includes(k))||grants[0].allowDuplicate!==false||truth(grants[0].predicate,context)!==true)return false;
 return ['deity','pantheon'].every(category=>truth(c.filter,{options:{'item:type:deity':true,'item:category:deity':category==='deity','item:category:pantheon':category==='pantheon','item:category:covenant':false}})===true);
}
