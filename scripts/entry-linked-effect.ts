// A consumable whose linked Foundry effect only changes numbers. The effect's
// own rules supply the grants; the item's text must state every one of them,
// and nothing else that the effect leaves out.
import type {Json} from '../src/lib/rules/core/contracts';
import {canonicalWornOption,wornCheckSelectors} from '../src/lib/rules/imports/wornRules';
import {passiveSentences} from './entry-worn-grammar.mjs';

type Rule=Record<string,unknown>;
export interface LinkedSource {readonly name:string;readonly system:Readonly<Record<string,any>>} // eslint-disable-line @typescript-eslint/no-explicit-any
export interface LinkedEffect {readonly seconds:number;readonly rules:readonly Rule[]}
export type LinkedReading={readonly effect:LinkedEffect;readonly unplayed?:readonly string[]}|{readonly refused:string};

const units:Readonly<Record<string,number>>={rounds:6,minutes:60,hours:3600,days:86400};
const slug=(name:string)=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/** Whether a predicate about the item's own variant holds; undefined when it
 * asks about anything else. */
export function variantHolds(p:unknown,chosen:string,flag:string):boolean|undefined{
 if(typeof p==='string')return p.startsWith(flag+':')?p===chosen:undefined;
 if(Array.isArray(p)){const all=p.map(x=>variantHolds(x,chosen,flag));return all.includes(false)?false:all.includes(undefined)?undefined:true;}
 if(!p||typeof p!=='object')return;
 if('or' in p&&Array.isArray(p.or)){const all=p.or.map(x=>variantHolds(x,chosen,flag));return all.includes(true)?true:all.includes(undefined)?undefined:false;}
 if('not' in p){const v=variantHolds(p.not,chosen,flag);return v===undefined?undefined:!v;}
}
export const mentions=(p:unknown,flag:string)=>flag!==''&&JSON.stringify(p??[]).includes('"'+flag+':');
export const canonical=(raw:unknown):unknown=>typeof raw==='string'?canonicalWornOption(raw):Array.isArray(raw)?raw.map(canonical):raw&&typeof raw==='object'?Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,canonical(v)])):raw;

/** "+1 to all saves, which increases to +2 against emotion effects": the raised
 * bonus is a second one of the same type, and the higher of the two counts. */
export function separateRaises<T extends LinkedSource>(effect:T):T{
 const all=(effect.system.rules??[]) as Rule[],raised=(r:Rule)=>{
  const [base,...more]=all.filter(x=>x.key==='FlatModifier'&&x.slug!==undefined&&x.slug===r.slug);
  return r.key==='AdjustModifier'&&r.mode==='add'&&r.predicate!==undefined&&base&&!more.length&&base.predicate===undefined&&['status','circumstance','item'].includes(String(base.type))&&typeof base.value==='number'&&typeof r.value==='number'&&base.value>0&&r.value>0
   ?{...base,slug:base.slug+'-raised',value:base.value+r.value,predicate:r.predicate}:r;
 };
 const rules=all.map(raised);
 return rules.some((r,i)=>r!==all[i])?{...effect,system:{...effect.system,rules}}:effect;
}

/** The effect as this item applies it: a choice between the item's own
 * strengths is settled by its name, and upgrades by the strength. */
export function variantRules(item:LinkedSource,effect:LinkedSource):readonly Rule[]|{refused:string}{
 const all=(effect.system.rules??[]) as Rule[],choices=all.filter(r=>r.key==='ChoiceSet');
 if(choices.length>1)return {refused:'several choices'};
 const [choice]=choices,listed=Array.isArray(choice?.choices)?choice.choices as {value?:unknown}[]:undefined;
 if(choice&&(typeof choice.rollOption!=='string'||!listed?.some(c=>String(c?.value).split('.').pop()===item.name)))return {refused:'a choice the player makes'};
 const flag=choice?String(choice.rollOption):'',chosen=flag+':'+slug(item.name),rules:Rule[]=[];
 const active=all.flatMap(r=>{
  if(r.key==='ChoiceSet')return [];
  if(!mentions(r.predicate,flag))return [r];
  const parts=[r.predicate].flat(),mine=parts.filter(p=>mentions(p,flag)).map(p=>variantHolds(p,chosen,flag)),rest=parts.filter(p=>!mentions(p,flag));
  return mine.includes(undefined)?[{...r,key:'unreadable variant'}]:mine.includes(false)?[]:[{...r,predicate:rest.length?rest:undefined}];
 });
 for(const {slug:own,...rule} of active){
  if(rule.key==='AdjustModifier')continue;
  const upgrades=active.filter(r=>r.key==='AdjustModifier'&&r.slug!==undefined&&r.slug===own);
  if(upgrades.some(u=>u.mode!=='upgrade'||typeof u.value!=='number'||u.predicate!==undefined&&JSON.stringify(u.predicate)!==JSON.stringify(rule.predicate)))return {refused:'conditional upgrade'};
  const base=rule.value==='@item.badge.value'?effect.system.badge?.value:rule.value;
  rules.push({...rule,...(base===undefined?{}:{value:typeof base==='number'?upgrades.reduce((n,u)=>Math.max(n,u.value as number),base):base}),...(rule.predicate===undefined?{}:{predicate:canonical(rule.predicate)})});
 }
 if(active.some(a=>a.key==='AdjustModifier'&&!active.some(r=>r.key!=='AdjustModifier'&&r.slug===a.slug)))return {refused:'upgrade of nothing'};
 return rules;
}
/** A number the text must state, in the words of its kind of rule. Every
 * pattern consumes what it read, so words left over are words nobody read. */
type Clause={text:string;/** Amounts already read, which one printed bonus may give to several statistics. */given?:string[]};
const escape=(x:string)=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const words=(x:string)=>x.split('-').map(escape).join('[ -]');
/** "petrified" is also printed as "petrification", "poison" as "poisons". */
const stem=(x:string)=>x==='electricity'?'electric(?:ity|al)':words(x.replace(/(?:ied|ed|y|e)$/,''))+'[a-z]*';
const statistics:Readonly<Record<string,string>>={'saving-throw':'(?:all )?(?:saving throws?|saves?)','skill-check':'(?:all )?skill checks?','land-speed':'(?:land )?speeds?','all-speeds':'(?:all )?(?:your )?speeds?',ac:'ac','attack-roll':'attack rolls?',damage:'damage(?: rolls?)?'};
const saveNames=['fortitude','reflex','will'];
const statistic=(selector:string)=>new RegExp('\\b'+(statistics[selector]??words(selector.replace(/-dc$/,'').replace(/^will$/,'willpower'))+(selector.endsWith('-dc')?' dcs?':saveNames.includes(selector)?' (?:saving throws?|saves?)':''))+'\\b');
/** What a predicate asks for, as alternatives the text prints. A shape this
 * does not know refuses the item. */
function circumstances(p:unknown):readonly string[]|undefined{
 if(p===undefined)return [];
 if(typeof p==='string'){
  const m=/^(?:item:trait|origin:trait|target:trait|inflicts|action):([a-z-]+)$/.exec(p);
  return m?[m[1]]:undefined;
 }
 const list=Array.isArray(p)?p:p&&typeof p==='object'&&'or' in p&&Object.keys(p).length===1&&Array.isArray(p.or)?p.or:undefined,all=list?.map(circumstances);
 return all&&!all.includes(undefined)?all.flat() as string[]:undefined;
}
/** A Speed in feet, the land Speed, or feet with the land Speed as limit or minimum. */
export function baseSpeed({value,predicate}:Rule):{feet:number|'land-speed';atMost?:'land-speed';atLeast?:'land-speed'}|undefined{
 const land='@actor.system.movement.speeds.land.value',most=/^min\((\d+),(.+)\)$/.exec(String(value).replace(/^min\((@[^,]+), ?(\d+)\)$/,'min($2,$1)')),least=/^max\((\d+),(.+)\)$/.exec(String(value));
 if(predicate!==undefined)return;
 if(least)return least[2]===land?{feet:Number(least[1]),atLeast:'land-speed'}:undefined;
 return typeof value==='number'?{feet:value}:value===land?{feet:'land-speed'}:most?.[2]===land?{feet:Number(most[1]),atMost:'land-speed'}:undefined;
}
/** Temporary Hit Points on use and again on each of the user's turns. */
const everyTurn=({events,predicate}:Rule)=>predicate===undefined&&JSON.stringify(events)==='{"onCreate":true,"onTurnStart":true}';
/** Takes the words of one rule out of the clauses, or fails. */
export function take(rule:Rule,clauses:Clause[]):boolean{
 const {key,value,type}=rule;
 const cut=(patterns:readonly RegExp[],given?:string):boolean=>{
  const clause=clauses.find(c=>patterns.every(p=>p.test(c.text)));
  if(!clause)return false;
  for(const p of patterns)clause.text=clause.text.replace(p,' ');
  if(given)clause.given=[...clause.given??[],given];
  return true;
 };
 if(typeof value!=='number'&&key!=='Sense'&&key!=='BaseSpeed'&&key!=='RollOption'&&key!=='AdjustDegreeOfSuccess')return false;
 if(key==='FlatModifier'){
  const when=circumstances(rule.predicate);
  if(!when||value===0)return false;
  const amount=new RegExp('(?<![\\w+-])'+escape((value as number)>0?'+'+value:String(value))+'(?:[ -]foot| feet)? '+(type===undefined||type==='untyped'?'':type+' ')+(Number(value)>0?'bonus':'penalty')+'(?: (?:to|on|against))?\\b');
  if(type===undefined&&rule.selector==='all-speeds'&&(value as number)<0&&!when.length&&cut([new RegExp('\\byour speeds are reduced by '+-(value as number)+' feet(?: \\(minimum 5 feet\\))?')]))return true;
  const about=[...[rule.selector].flat().map(s=>statistic(String(s))),...when.map(w=>new RegExp('\\b'+stem(w)))],shared=value+' '+(type??'untyped');
  if(cut([amount,...about],shared))return true;
  // "A +1 status bonus to attack rolls, Fortitude saves, and Will saves against mental effects."
  const same=clauses.find(c=>c.given?.includes(shared)&&about.every(p=>p.test(c.text)));
  if(same)for(const p of about)same.text=same.text.replace(p,' ');
  return !!same;
 }
 if(key==='Resistance'||key==='Weakness'){
  if(rule.predicate!==undefined)return false;
  const word=key.toLowerCase(),types=[type].flat().map(String);
  if(rule.exceptions!==undefined){
   const except=[rule.exceptions].flat();
   if(except.length!==1||typeof except[0]!=='string'||types.length!==1)return false;
   return cut([new RegExp('\\b'+word+' '+value+' to '+(types[0]==='all-damage'?'all': '(?:all )?'+words(types[0]))+' damage,? \\(?except '+words(except[0])+'\\)?')]);
  }
  return cut([new RegExp('\\b'+word+' '+value+'(?: (?:to|against))?\\b'),...types.map(t=>new RegExp('\\b'+(t==='electricity'?stem(t):words(t))+'(?: damage)?\\b'))])||
   types.length===1&&cut([new RegExp('\\b'+words(types[0])+' '+word+' '+value+'\\b')]);
 }
 if(key==='RollOption'&&rule.option==='self:condition:off-guard:ignore:flanking')return rule.predicate===undefined&&cut([/\b(?:you|the subject) can't be flanked(?: for the spell's duration)?\b/]);
 if(key==='AdjustDegreeOfSuccess'&&rule.selector==='perception'&&JSON.stringify(rule.predicate)==='["action:seek"]'&&(rule.adjustment as {success?:string}|undefined)?.success==='one-degree-better')return cut([/\b(?:in addition, )?when (?:you|the subject) succeeds? when seeking, (?:you|it) critically succeeds? instead\b/]);
 if(key==='DexterityModifierCap')return rule.predicate===undefined&&rule.selector===undefined&&cut([new RegExp('\\bmaximum dexterity modifier of \\+'+value+'\\b')]);
 if(key==='FastHealing')return rule.predicate===undefined&&rule.type===undefined&&cut([new RegExp('\\bfast healing '+value+'\\b')]);
 if(key==='Sense'&&rule.range!==undefined)return rule.predicate===undefined&&rule.acuity==='imprecise'&&typeof rule.range==='number'&&
  cut([new RegExp('\\b'+words(String(rule.selector))+' (?:as an imprecise sense with a range of '+rule.range+' feet|'+rule.range+' feet \\(imprecise\\))')]);
 if(key==='Sense')return rule.predicate===undefined&&rule.range===undefined&&rule.acuity===undefined&&['darkvision','low-light-vision'].includes(String(rule.selector))&&cut([new RegExp('\\b'+words(String(rule.selector))+'\\b')]);
 if(key==='BaseSpeed'){
  const speed=baseSpeed(rule);
  return !!speed&&cut([new RegExp('\\b'+(rule.selector==='fly'?'(?:you can soar through the air, gaining an? )?':'')+rule.selector+' speed '+(speed.feet==='land-speed'?'equal to your (?:land )?speed':speed.atLeast?'(?:of '+speed.feet+' feet or your speed|equal to your speed or '+speed.feet+' feet|equal to either your land speed or '+speed.feet+' feet), whichever is (?:greater|faster)':'of '+speed.feet+' feet'+(speed.atMost?' or your speed, whichever is lower':''))+'(?!,? or\\b)')]);
 }
 if(key==='TempHP'&&rule.events===undefined)return rule.predicate===undefined&&cut([new RegExp('(?<!\\d)'+value+' temporary hit points(?!,? when\\b)')]);
 if(key==='TempHP')return everyTurn(rule)&&cut([new RegExp('\\b'+value+' temporary hit points when you [a-z ]+, and again at the start of each of your turns\\b')]);
 return false;
}
/** Words that state something the game would have to do. Once every rule and the
 * length are taken out, a sentence that still has one says more than the effect. */
const mechanical=/\d|@|\[\[|\b(?:you can|you aren't|you're|step|stride|terrain|off-guard|bonus|penalty|damage|resistan|weakness|immun|speed|condition|dcs?|attempt|reroll|actions?|reactions?|activat|lose|regain|restor|recover|hit points?|strikes?|attack|target|spells?|ranks?|invisib|conceal|hidden|undetected|senses?\b|vision|darkvision|sicken|frighten|stupef|slow|quicken|fatigue|clumsy|enfeebl|drained|doomed|dying|wounded|prone|grabbed|immobil|dazzl|blind|deafen|fascinat|confus|controll|paraly|petrif|stunned|unconscious|asleep|sleep|counteract|must|can't|cannot|instead|secondary|addicti|temporary|breathe?|light|reach|allies|ally|enem|adjacent|except|unless|until|only|if|once|first|each|every|whenever|fly|climb|swim|leap|fail|succe|critical|save|saves|saving|fortitude|reflex|willpower|perception|initiative|acrobatics|arcana|athletics|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery|precious|weapon|armor|day|daily)/;
/** A sentence that only describes the item: it speaks to nobody, states no
 * amount and names no result. */
const addressed=/\d|@|\[\[|\b(?:you\w*|creatures?|drinker|imbiber|user|wearer|target|effects?|ends?|lasts?|duration|benefits?|bonus|penalty|must|can't|cannot|become|becomes|gains?|takes?|grants?|imposes|suppress|remains?|until|unless|except|while|when|if|after|only)\b/;
export const describes=(sentence:string)=>!addressed.test(sentence.toLowerCase());
/** Whether the words state something the game would have to do. */
export const saysMechanics=(text:string)=>mechanical.test(text.toLowerCase());
const units2=(seconds:number)=>Object.entries(units).filter(([,n])=>seconds%n===0).flatMap(([u,n])=>{const k=seconds/n;return [k+' '+(k===1?u.slice(0,-1):u),...(k===1?['the next '+u.slice(0,-1)]:[])];}).join('|');
/** The save, not the verb. */
const willSave=/\bwill(?= (?:sav(?:es?|ing)|dcs?)\b|,? (?:and|or) (?:fortitude|reflex)\b)/g;
/** An activation of its own, printed after the benefit. It is the player's
 * option, so leaving it out takes nothing for free; it stays listed. */
const separate=/\b(?:Secondary Effect\b|Activate\b|Activate—)/;
/** What the words leave open: rules they do not state, and clauses that state
 * something no rule covers. */
export function unstated(rules:readonly Rule[],seconds:number,main:string):{timed:boolean;rules:Rule[];clauses:string[]}{
 const time=new RegExp('\\b(?:up to )?(?:'+units2(seconds)+')\\b'),clauses:Clause[]=[];
 let timed=false;
 for(const line of passiveSentences(main)){
  if(describes(line))continue;
  const rest=line.replace(willSave,'willpower').replace(time,()=>{timed=true;return ' ';});
  // Each bonus or penalty starts a clause of its own.
  const starts=[...rest.matchAll(/(?<![\w+-])[+-]\d+(?:[ -]foot| feet)? (?:(?:item|status|circumstance) )?(?:bonus|penalty)/g)].map(m=>m.index);
  [0,...starts.slice(1)].forEach((from,i)=>clauses.push({text:rest.slice(from,starts[i+1])}));
 }
 // "Climb Speed" before "checks to Climb", which is only part of it.
 const unread=[...rules].sort((a,b)=>Number(a.key==='FlatModifier')-Number(b.key==='FlatModifier')).filter(r=>!take(r,clauses));
 return {timed,rules:unread,clauses:clauses.map(c=>c.text.replace(/\buntil you make your next daily preparations, whichever comes first\b/,'').replace(/; this applies to your daily save against a disease's progression/,'').replace(/\s+/g,' ').trim()).filter(c=>mechanical.test(c))};
}
export function readLinkedEffect(item:LinkedSource,effect:LinkedSource,text:string):LinkedReading{
 const rules=variantRules(item,effect);
 if('refused' in rules)return rules;
 const {duration}=effect.system,seconds=Number(duration?.value)*(units[duration?.unit]??NaN);
 if(!Number.isSafeInteger(seconds)||seconds<=0||duration.sustained)return {refused:'duration'};
 if(!rules.length)return {refused:'no rules'};
 const at=text.search(separate),open=unstated(rules,seconds,at<0?text:text.slice(0,at));
 if(!open.timed)return {refused:'length not stated'};
 // The effect items know no topics, so a bonus for one kind of lie would help every lie.
 if(/\blie to convince others that\b/i.test(text))return {refused:'a bonus for one topic only'};
 if(open.rules.length)return {refused:'not stated: '+JSON.stringify(open.rules[0])};
 if(open.clauses.length)return {refused:'unread: '+(mechanical.exec(open.clauses[0])?.[0])+' in '+open.clauses[0]};
 return {effect:{seconds,rules},...(at<0?{}:{unplayed:[text.slice(at)]})};
}

export type LinkedGrant=Readonly<Record<string,Json>>;
const skills=wornCheckSelectors.filter(s=>!s.startsWith('perception'));
/** One rule as the grants the live dose owner reads, or undefined. */
function grantsOf(rule:Rule):LinkedGrant[]|undefined{
 const {key,value,type}=rule,number=Number(value);
 if(rule.exceptions!==undefined)return;
 if(key==='Resistance'||key==='Weakness')return [type].flat().map(damageType=>({kind:key.toLowerCase(),damageType:String(damageType),value:number}));
 if(key==='FastHealing')return [{kind:'fast-healing',value:number}];
 if(key==='Sense')return rule.selector==='darkvision'?[{kind:'sense',sense:'darkvision'}]:undefined;
 if(key==='BaseSpeed'){
  const speed=baseSpeed(rule);
  return speed&&!speed.atLeast&&['climb','swim','fly'].includes(String(rule.selector))?[{kind:'speed',movement:String(rule.selector),...speed}]:undefined;
 }
 if(key==='TempHP'&&rule.events===undefined)return [{kind:'temporary-hp',value:number}];
 if(key==='TempHP')return !everyTurn(rule)?undefined:[{kind:'temporary-hp-each-turn',value:number}];
 if(key!=='FlatModifier')return;
 const selectors=[rule.selector].flat().map(String),when=rule.predicate===undefined?[]:options(rule.predicate);
 if(!when||selectors.length>1&&when.length)return;
 const having=(prefix:string)=>when.filter(o=>o.startsWith(prefix)).map(o=>o.slice(prefix.length)),grants=selectors.map((selector):LinkedGrant[]|undefined=>{
  if(selector==='saving-throw'||saveNames.includes(selector)){
   if(type!=='item')return;
   const base={kind:'save-modifier',save:selector==='saving-throw'?'all':selector,type,value:number},traits=having('item:trait:'),inflicts=having('inflicts:'),origins=having('origin:trait:');
   if(traits.length+inflicts.length+origins.length!==when.length)return;
   return [...(traits.length||!when.length?[{...base,traits}]:[]),...inflicts.map(c=>({...base,traits:[],inflicts:c})),...origins.map(origin=>({...base,traits:[],origin}))];
  }
  if(skills.includes(selector)){
   const actions=having('action:');
   return type==='item'&&actions.length===when.length?[{kind:'skill-modifier',type,value:number,skill:selector,...(actions.length?{actions}:{})}]:undefined;
  }
  if(when.length)return;
  if(selector==='perception'&&type==='item')return [{kind:'perception-modifier',type,value:number}];
  return selector==='land-speed'&&type==='status'?[{kind:'speed-modifier',type,value:number}]:undefined;
 });
 return grants.includes(undefined)?undefined:grants.flat() as LinkedGrant[];
}
/** The options of a predicate that any one of them satisfies. */
function options(p:unknown):string[]|undefined{
 if(typeof p==='string')return [p];
 if(Array.isArray(p))return p.length===1?options(p[0]):p.length?undefined:[];
 return p&&typeof p==='object'&&'or' in p&&Object.keys(p).length===1&&Array.isArray(p.or)&&p.or.every(x=>typeof x==='string')?p.or as string[]:undefined;
}
/** What using the item grants and for how long, when its effect and its text
 * agree in full and the live owner knows every kind of grant. */
export function linkedGrants(item:LinkedSource,effect:LinkedSource,said:string):{seconds:number;grants:readonly LinkedGrant[]}|{refused:string}{
 // The archive's effect leaves breathing to the reader; the text says it in full.
 const text=said.replace(/, and you can breathe underwater(?=\.)/i,''),breathes=text!==said;
 const read=readLinkedEffect(item,effect,text);
 if('refused' in read)return read;
 const grants=read.effect.rules.map(grantsOf),odd=grants.indexOf(undefined);
 return odd<0?{seconds:read.effect.seconds,grants:[...grants.flat() as LinkedGrant[],...(breathes?[{kind:'spell-effect',spell:'water-breathing',rank:2} as unknown as LinkedGrant]:[])]}:{refused:'no live grant: '+JSON.stringify(read.effect.rules[odd])};
}
