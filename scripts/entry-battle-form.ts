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
export interface FormRank {readonly rank:number;readonly ac:number;readonly temporaryHp:number;readonly size:string;readonly speeds:Readonly<Record<string,number>>;readonly skills:Readonly<Record<string,number>>;readonly fixedSkills?:readonly string[];readonly strikes:readonly FormStrike[];readonly resistances?:readonly FormDefense[];readonly weaknesses?:readonly FormDefense[]}
export interface BattleForm {readonly key:string;readonly name:string;readonly traits:readonly string[];readonly hands:boolean;readonly senses:Readonly<Record<string,number>>;readonly ranks:readonly FormRank[]}

const sizes:Readonly<Record<string,string>>={tiny:'Tiny',sm:'Small',med:'Medium',lg:'Large',large:'Large',huge:'Huge',grg:'Gargantuan',gargantuan:'Gargantuan'};
const words=(slug:string)=>slug.replace(/-/g,' '),title=(s:string)=>words(s).replace(/\b\w/g,c=>c.toUpperCase());
const slugOf=(label:string)=>label.split('.').at(-1)!.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase();
const merge=(a:any,b:any):any=>a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)?Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,k in b?merge(a[k],b[k]):a[k]])):b;
/** Whether a rule's predicate holds for the chosen form; undefined when it asks something else. */
function holds(test:any,options:ReadonlySet<string>,prefix:string):boolean|undefined{
 if(test===undefined)return true;
 if(typeof test==='string')return test.startsWith(prefix+':')?options.has(test):undefined;
 const all=(list:any[],stop:boolean)=>{const each=list.map(t=>holds(t,options,prefix));return each.includes(stop)?stop:each.includes(undefined)?undefined:!stop;};
 if(Array.isArray(test))return all(test,false);
 if(test.or)return all(test.or,true);
 if(test.not!==undefined){const v=holds(test.not,options,prefix);return v===undefined?v:!v;}
 return undefined;
}
function amount(value:unknown,rank:number):number|undefined{
 if(typeof value==='number')return value;
 const read=resolveFoundryFormula(String(value),{'item:level':rank,'item:rank':rank});
 return read.ok?read.value:undefined;
}
const reachOf=(traits:readonly string[])=>{for(const t of traits){if(t==='reach')return 10;const m=/^reach-(\d+)$/.exec(t);if(m)return Number(m[1]);}return 5;};

interface Choice {readonly key:string;readonly name:string;readonly rules:readonly Rule[];readonly prefix:string}
/** The forms the player chooses from: a ChoiceSet, one effect for each form, or one form. */
function choicesOf(effects:readonly LinkedSource[]):readonly Choice[]|undefined{
 if(effects.length>1)return effects.map(e=>{const name=/\(([^)]+)\)$/.exec(e.name)?.[1]??e.name;return {key:slugOf(name),name,rules:e.system.rules,prefix:'-'};});
 const rules:readonly Rule[]=effects[0].system.rules,set=rules.find(r=>r.key==='ChoiceSet');
 if(!set){const name=effects[0].name.replace(/^Spell Effect: /,'');return [{key:slugOf(name).replace(/ /g,'-'),name,rules,prefix:'-'}];}
 if(!Array.isArray(set.choices)||!set.rollOption)return;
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
 const options=new Set([choice.prefix+':'+choice.key]),mine:Rule[]=[];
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
 const defense=(list:readonly Rule[]):FormDefense[]|undefined=>{const all=list.flatMap(r=>[r.type].flat().map((type:string)=>({type,value:amount(r.value,rank)!,...(r.exceptions?{exceptions:r.exceptions}:{})})));return all.some(d=>d.value===undefined)?undefined:all;};
 const resists=defense(resistances),weak=defense(o.weaknesses??[]);
 if(!resists||!weak)return 'defenses';
 const skills=Object.entries<any>(o.skills??{}),fixed=skills.filter(([,s])=>s.ownIfHigher===false).map(([k])=>k);
 return {form:{key:choice.key,name:choice.name,traits:o.traits??[],hands,senses:Object.fromEntries(Object.entries<any>(o.senses??{}).map(([k,v])=>[k==='lowLightVision'?'low-light-vision':k,v?.range??0]))},
  at:{rank,ac,temporaryHp:o.tempHP??0,size:sizes[o.size??'med'],speeds,skills:Object.fromEntries(skills.map(([k,s])=>[k,s.modifier])),...(fixed.length?{fixedSkills:fixed}:{}),strikes,...(resists.length?{resistances:resists}:{}),...(weak.length?{weaknesses:weak}:{})}};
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
