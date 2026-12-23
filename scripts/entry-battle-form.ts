// A spell that turns its caster into a battle form. Foundry's linked effect holds
// every form's statistics as BattleForm rules; this file settles them for each
// form and rank, then holds the result to the spell's own printed text. A form
// whose numbers the text does not bear out is refused with the difference.
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import type {LinkedSource} from './entry-linked-effect';

type Rule=Readonly<Record<string,any>>;
export interface FormDamage {readonly formula:string;readonly type:string;readonly category?:'persistent'|'precision';/** Only on a critical hit. */readonly critical?:true}
export interface FormStrike {readonly name:string;readonly ability:'str'|'dex';readonly attack:number;readonly dice:number;readonly die:number;readonly bonus:number;readonly type:string;readonly traits:readonly string[];readonly reachFt?:number;readonly rangeFt?:number;readonly rangeMaxFt?:number;readonly group:string;readonly category:string;readonly extra?:readonly FormDamage[];readonly material?:string}
export interface FormDefense {readonly type:string;readonly value:number;readonly exceptions?:readonly string[]}
export interface FormRank {readonly rank:number;readonly ac:number;readonly temporaryHp:number;readonly size:string;readonly speeds:Readonly<Record<string,number>>;readonly skills:Readonly<Record<string,number>>;readonly fixedSkills?:readonly string[];readonly strikes:readonly FormStrike[];readonly resistances?:readonly FormDefense[];readonly weaknesses?:readonly FormDefense[];readonly breath?:FormBreath}
/** An area the form can breathe on, against the caster's own spell DC. */
export interface FormBreath {readonly name:string;readonly actions:number;readonly shape:string;readonly feet:number;readonly dice:string;readonly type:string;readonly save:string;readonly traits:readonly string[];/** Rounds until the next one. */readonly recharge:string}
export interface BattleForm {/** Extra resistances when the spell was cast from the form's own tradition. */readonly matched?:{readonly tradition:string;readonly resistances:readonly FormDefense[]};readonly key:string;readonly name:string;readonly traits:readonly string[];readonly hands:boolean;readonly senses:Readonly<Record<string,number>>;readonly ranks:readonly FormRank[]}

const sizes:Readonly<Record<string,string>>={tiny:'Tiny',sm:'Small',med:'Medium',lg:'Large',large:'Large',huge:'Huge',grg:'Gargantuan',gargantuan:'Gargantuan'};
const words=(slug:string)=>slug.replace(/-/g,' '),title=(s:string)=>words(s).replace(/\b\w/g,c=>c.toUpperCase());
const slugOf=(label:string)=>label.split('.').at(-1)!.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase();
const merge=(a:any,b:any):any=>a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)?Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,k in b?merge(a[k],b[k]):a[k]])):b;
/** Whether a rule's predicate holds for the chosen form; undefined when it asks something else. */
function holds(test:any,options:ReadonlySet<string>,prefix:string):boolean|undefined{
 if(test===undefined)return true;
 if(typeof test==='string')return options.has(test)||(prefix.split(' ').some(p=>test.startsWith(p+':'))?false:undefined);
 const all=(list:any[],stop:boolean)=>{const each=list.map(t=>holds(t,options,prefix));return each.includes(stop)?stop:each.includes(undefined)?undefined:!stop;};
 if(Array.isArray(test))return all(test,false);
 if(test.or)return all(test.or,true);
 if(test.not!==undefined){const v=holds(test.not,options,prefix);return v===undefined?v:!v;}
 return undefined;
}
function amount(value:unknown,rank:number):number|undefined{
 if(typeof value==='number')return value;
 // "match(when(gte(@item.level, 8), 20))": the first line that holds, or nothing.
 const lines=/^match\((.*)\)$/.exec(String(value));
 if(lines){
  for(const m of lines[1].matchAll(/when\((gte|btwn)\(@item\.level, (\d+)(?:, (\d+))?\), (\d+)\)/g))if(rank>=Number(m[2])&&(m[1]==='gte'||rank<=Number(m[3])))return Number(m[4]);
  return lines[1].replace(/when\((?:gte\(@item\.level, \d+\)|btwn\(@item\.level, \d+, \d+\)), \d+\)(?:, )?/g,'')?undefined:0;
 }
 const read=resolveFoundryFormula(String(value),{'item:level':rank,'item:rank':rank});
 return read.ok?read.value:undefined;
}
const reachOf=(traits:readonly string[])=>{for(const t of traits){if(t==='reach')return 10;const m=/^reach-(\d+)$/.exec(t);if(m)return Number(m[1]);}return 5;};

interface Choice {readonly key:string;readonly name:string;readonly rules:readonly Rule[];/** What its predicates may ask about, by prefix. */readonly prefix:string;readonly options?:readonly string[];readonly picked?:Rule}
/** A choice that is a whole record: its fields are written into the rules that read them. */
function recordChoice(set:Rule,value:Rule,rules:readonly Rule[]):Choice|undefined{
 const [kind,key]=Object.entries(value).find(([k])=>k===set.rollOption||/Type$/.test(k)&&k!=='damageType'&&k!=='saveType')??[];
 if(!kind||typeof key!=='string')return;
 const at=(path:string)=>path.split('.').reduce<any>((v,k)=>v?.[k],value),from='flags\\.system\\.rulesSelections\\.'+set.flag+'\\.([A-Za-z.]+)';
 const fill=(v:any):any=>{
  if(typeof v==='string'){const whole=new RegExp('^@item\\.'+from+'$').exec(v);return whole?at(whole[1]):v.replace(new RegExp('\\{item\\|'+from+'\\}','g'),(_,p)=>String(at(p)));}
  return Array.isArray(v)?v.map(fill):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,fill(x)]).filter(([,x])=>x!==null)):v;
 };
 const mine=rules.filter(r=>r!==set).map(fill) as Rule[],options=mine.flatMap(r=>r.key==='RollOption'?[String(r.option)]:[]);
 return {key,name:title(key),rules:mine,prefix:options.map(o=>o.slice(0,o.lastIndexOf(':'))).join(' '),options,picked:value};
}
/** The forms the player chooses from: a ChoiceSet, one effect for each form, or one form. */
function choicesOf(effects:readonly LinkedSource[]):readonly Choice[]|undefined{
 if(effects.length>1)return effects.map(e=>{const name=/\(([^)]+)\)$/.exec(e.name)?.[1]??e.name;return {key:slugOf(name),name,rules:e.system.rules,prefix:'-'};});
 const rules:readonly Rule[]=effects[0].system.rules,set=rules.find(r=>r.key==='ChoiceSet');
 if(!set){const name=effects[0].name.replace(/^Spell Effect: /,'');return [{key:slugOf(name).replace(/ /g,'-'),name,rules,prefix:'-'}];}
 if(!Array.isArray(set.choices))return;
 if(set.choices.every((c:{value:unknown})=>c.value&&typeof c.value==='object')){const all=set.choices.map((c:{value:Rule})=>recordChoice(set,c.value,rules));return all.includes(undefined)?undefined:all as Choice[];}
 if(!set.rollOption)return;
 return [...new Set<string>(set.choices.map((c:{value:string})=>c.value))].map(value=>({key:value,name:title(value),rules:rules.filter(r=>r!==set),prefix:set.rollOption}));
}
function strikeOf(slug:string,s:any,rank:number,own:readonly Rule[]):FormStrike|string{
 const names=new Set([slug,s.baseType,s.label&&slugOf(s.label)].filter(Boolean)),extra:FormDamage[]=[];
 let material:string|undefined;
 for(const r of own){
  if(r.key==='AdjustStrike'){if(r.property==='materials')material=r.value;continue;}
  if(![r.selector].flat().some((x:string)=>x==='strike-damage'||x.startsWith('{item|')&&x.endsWith('-damage')||names.has(x.replace(/-damage$/,''))))continue;
  const n=amount(r.key==='FlatModifier'?r.value:r.diceNumber,rank);
  if(n===undefined||!r.damageType&&!r.category)return 'damage '+JSON.stringify(r);
  // Bleed is always persistent.
  extra.push({formula:r.key==='FlatModifier'?String(n):n+r.dieSize,type:r.damageType??s.damage.damageType,...(r.category||r.damageType==='bleed'?{category:r.category??'persistent'}:{}),...(r.critical?{critical:true as const}:{})});
 }
 const traits:string[]=(s.traits??[]).filter((t:string)=>!/^reach/.test(t)),d=s.damage,range=s.range;
 return {name:title(s.label?slugOf(s.label):slug.replace(/^(?:sun|moon)-/,'')),ability:s.ability??(range?'dex':'str'),attack:s.modifier,dice:d.dice,die:Number(String(d.die??'d0').slice(1)),bonus:d.modifier??0,type:d.damageType??'bludgeoning',
  traits,...(range?range.increment?{rangeFt:range.increment}:{rangeFt:range.max,rangeMaxFt:range.max}:{reachFt:reachOf(s.traits??[])}),group:s.group??'brawling',category:s.category??'unarmed',...(extra.length?{extra}:{}),...(material?{material}:{})};
}
function settle(choice:Choice,rank:number):{form:Omit<BattleForm,'ranks'>;at:FormRank}|string{
 const options=new Set(choice.options??[choice.prefix+':'+choice.key]),mine:Rule[]=[],casting='parent:spellcasting:tradition:';
 // A rule this reader has no use for is left out. Its sentence stays unread in the
 // text, so the form is refused until a review lists that sentence as not played.
 for(const r of choice.rules)if(holds(r.predicate,options,choice.prefix))mine.push(r);
 let o:any={},hands=false;
 for(const r of mine)if(r.key==='BattleForm'){
  o=merge(o,r.overrides??{});hands||=r.hasHands===true||r.overrides?.hasHands===true;
  for(const b of r.brackets??[])if(rank>=b.start&&rank<=(b.end??10))o=merge(o,b.value);
 }
 const ac=amount(String(o.armorClass?.modifier).replace(/ \+ @actor\.level$/,''),rank);
 if(ac===undefined)return 'AC';
 const strikes:FormStrike[]=[],riders=mine.filter(r=>r.key==='DamageDice'||r.key==='AdjustStrike'||r.key==='FlatModifier'&&r.damageType);
 for(const [slug,s] of Object.entries<any>(o.strikes??{})){if(!holds(s.predicate,options,choice.prefix))continue;const read=strikeOf(slug,s,rank,riders);if(typeof read==='string')return read;strikes.push(read);}
 const speeds:Record<string,number>=Object.fromEntries(Object.entries<any>(o.speeds??{}).map(([k,v])=>[k,Number(v)]));
 const resistances:Rule[]=[...(o.resistances??[])];
 for(const r of mine){
  if(r.key==='FlatModifier'&&!r.damageType){const to=/^(\w+)-speed$/.exec(String(r.selector))?.[1],by=amount(r.value,rank)??0;if(to&&r.type==='status')speeds[to]=(speeds[to]??0)+by;}
  else if(r.key==='Resistance')resistances.push(r);
 }
 // What a spell from the form's own tradition adds.
 const own=choice.picked?.tradition,extra=own?choice.rules.filter(r=>r.key==='Resistance'&&!mine.includes(r)&&holds(r.predicate,new Set([...options,casting+own]),choice.prefix+' '+casting.slice(0,-1))):[];
 const defense=(list:readonly Rule[]):FormDefense[]|undefined=>{const all=list.flatMap(r=>[r.type].flat().map((type:string)=>({type:type==='spells'?'magical':type,value:amount(r.value,rank)!,...(r.exceptions?{exceptions:r.exceptions}:{})})));return all.some(d=>d.value===undefined)?undefined:all;};
 const resists=defense(resistances),weak=defense(o.weaknesses??[]),matched=defense(extra);
 if(!resists||!weak||!matched)return 'defenses';
 const skills=Object.entries<any>(o.skills??{}),fixed=skills.filter(([,s])=>s.ownIfHigher===false).map(([k])=>k);
 return {form:{key:choice.key,name:choice.name,traits:o.traits??[],hands,...(matched.length?{matched:{tradition:own,resistances:matched}}:{}),senses:Object.fromEntries(Object.entries<any>(o.senses??{}).map(([k,v])=>[k==='lowLightVision'?'low-light-vision':k,v?.range??0]))},
  at:{rank,ac,temporaryHp:o.tempHP??0,size:sizes[o.size??'med'],speeds,skills:Object.fromEntries(skills.map(([k,s])=>[k,s.modifier])),...(fixed.length?{fixedSkills:fixed}:{}),strikes,...(resists.length?{resistances:resists}:{}),...(weak.length?{weaknesses:weak}:{}),
   ...(choice.picked?.breathShape&&choice.rules.some(r=>r.key==='GrantItem')?{breath:{name:'',actions:0,feet:0,dice:'',recharge:'',traits:[],shape:choice.picked.breathShape,type:choice.picked.damageType,save:choice.picked.saveType}}:{})}};
}
/** Every form the effect settles, before the text is asked. */
export function settledForms(spell:LinkedSource,effects:readonly LinkedSource[]):{forms:BattleForm[];refused:string[]}{
 const base=Number(spell.system.level?.value),forms:BattleForm[]=[],refused:string[]=[];
 for(const c of choicesOf(effects)??[]){
  const all=Array.from({length:11-base},(_,i)=>settle(c,base+i)),bad=all.find(x=>typeof x==='string');
  if(bad){refused.push(c.name+': '+bad);continue;}
  const done=all as Exclude<typeof all[number],string>[];
  forms.push({...done[0].form,ranks:done.map(d=>d.at)});
 }
 return {forms,refused};
}
