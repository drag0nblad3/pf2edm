// A spell whose linked Foundry effect gives its target a timed benefit. The
// shared linked-effect reader settles and checks the rules; this file only adds
// what is particular to spells: the rank they are cast at, their Heightened
// lines and the length printed in their own Duration line.
import type {Json} from '../src/lib/rules/core/contracts';
import {literalModifier} from './literal-passive-rules.mjs';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import {separateRaises,baseSpeed,canonical,mentions,unstated,variantHolds,variantRules,type LinkedSource} from './entry-linked-effect';

/** Who receives it. `count` is how many creatures the caster may pick, or
 * 'actions' for one for each action spent. 'allies' is everyone on the caster's
 * side in an emanation; `withSelf` says whether the caster is among them. */
interface Recipient {readonly target:'self'|'creature'|'allies';readonly only?:'living'|'undead'|'eidolon';readonly count?:number|'actions';readonly withSelf?:boolean}
/** Who may receive it, as the Target line prints it. */
const recipients:Readonly<Record<string,Recipient>>={
 '':{target:'self'},'1 metal weapon you are wielding':{target:'self'},'1 creature':{target:'creature'},'1 willing creature':{target:'creature'},'1 allied creature':{target:'creature'},'you or 1 ally':{target:'creature'},
 '1 living creature':{target:'creature',only:'living'},'1 living creature touched':{target:'creature',only:'living'},'1 willing living creature':{target:'creature',only:'living'},
 'your eidolon':{target:'creature',only:'eidolon'},
 '1 willing undead creature':{target:'creature',only:'undead'},
};
const numbers=['one','two','three','four','five','six','seven','eight','nine','ten'];
const counted=(s:string)=>numbers.indexOf(s.toLowerCase())+1||Number(s);
const several=/^up to (\d+|[a-z]+) (?:willing )?(?:(living|undead) )?creatures$/i;
/** The recipients of a spell: its Target line, or the allies in its emanation. */
function recipientOf({target,area,range}:LinkedSource['system'],text:string):Recipient&{readonly rangeFt:number}|undefined{
 const line=String(target?.value??'').trim(),far=String(range?.value??'').trim(),feet=far==='touch'?5:Number(/^(\d+) feet$/.exec(far)?.[1]);
 if(area){
  // The words say who in the area gains it; a creature is named once for each.
  const who=/^(?:.*?[.!] )*?(you and (?:all|any|your) )?(?:all |your )*allies in the area\b/i.exec(text);
  return !line&&!far&&area.type==='emanation'&&Number.isSafeInteger(area.value)&&who?{target:'allies',withSelf:!!who[1],rangeFt:area.value}:undefined;
 }
 const many=several.exec(line),one=recipients[line],only=many?.[2]?.toLowerCase() as 'living'|'undead'|undefined,
  found:Recipient|undefined=many&&counted(many[1])>1?{target:'creature',count:counted(many[1]),...(only?{only}:{})}:line==='1 to 3 willing creatures'?{target:'creature',count:'actions'}:one;
 return !found||(found.target==='self'?far!=='':!Number.isSafeInteger(feet))?undefined:{...found,rangeFt:found.target==='self'?0:feet};
}
/** The shared reader speaks to the user of an item. A spell's recipient is
 * that user here, so text about the caster's own gain cannot be read. */
function toRecipient(text:string):string|undefined{
 // Several recipients each gain it; an ally in the area is one of them.
 const each=text.replace(/\b(?:you and )?(?:all |any |your )*allies in the area\b/gi,'the target').replace(/\beach (?:affected creature|(?:of the )?targets?)\b|\b(?:the )?targets(?: each)?\b(?!['’])/gi,'the target').replace(/\btheir (?=(?:land )?speeds?\b)/gi,'your ');
 if(/\byou (?:also )?(?:gain|recover|regain|take|lose)\b/i.test(each))return;
 return each.replace(/\b(?:the|this) (?:targeted |touched )?(?:target|creature)(?:'s|’s)\b/gi,'your').replace(/\b(?:the|this) (?:targeted |touched )?(?:target|creature)\b/gi,'you').replace(/\bits (?=(?:land )?speed\b)/gi,'your ');
}
const seconds:Readonly<Record<string,number>>={round:6,minute:60,hour:3600,preparation:86400};
/** Whose proficiency the recipient's Armor Class uses while the spell lasts. Foundry's effect leaves it out. */
const unarmoredWhileWarded=/\bWhile wearing [a-z ]+, you use your unarmored proficiency to calculate your AC\.\s*/;
/** Words for a value a Heightened line raises, as the main text prints it. */
const printed:readonly [RegExp,string][]=[
 [/^status bonus$|^bonus$/,'\\+(\\d+)(?=(?:-foot)? (?:status|circumstance|item) bonus)'],
 [/^(?:each )?resistances?$/,'(?<=\\bresistance )(\\d+)'],
 [/^weakness(?:es)?$/,'(?<=\\bweakness )(\\d+)'],
 [/^temporary hit points$/i,'(\\d+)(?= temporary hit points)'],
 [/^fast healing$/,'(?<=\\bfast healing )(\\d+)'],
 [/^damage$/,'(\\d+)(?=d\\d+ [a-z]+ damage)'],
];
interface Step {readonly every?:number;readonly at?:number;readonly reach?:Partial<Reach>;readonly changes:readonly {readonly pattern?:string;readonly by?:number;readonly to:number}[]}
const touching=/^the spell's range is touch and it targets 1 willing creature\.\s*/;
const targeting=/^you can target up to (\d+|[a-z]+) (?:willing )?creatures(?: with the same gift)?\.\s*/;
const allyEmanation=/^you can choose to have the benefits also affect all your allies in an? @template\[emanation\|distance:(\d+)\] around the target\.?$/;
const escaped=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** One bonus or resistance among several, named by what it is to. */
const oneOfSeveral=(name:string)=>{const bonus=/^status bonus to (.+)$/.exec(name)?.[1];if(bonus)return '\\+(\\d+)(?=(?:-foot)? status bonus to '+escaped(bonus)+')';const to=/^resistance to (.+)$/.exec(name)?.[1];return to&&'(?<=\\bresistance )(\\d+)(?= to '+escaped(to)+')';};
function changesOf(line:string):Step['changes']|undefined{
 const out:Step['changes'][number][]=[];
 let verb='';
 for(const part of line.replace(/\.$/,'').split(/,? and (?=the )|\. (?=the )/)){
  // "The X increases by 5, and the Y by 2."
  const clause=verb&&/^the .+ (?:to|by) \+?\d+$/.test(part)&&!/ increases? | is /.test(part)?part.replace(/ (to|by) (\+?\d+)$/,' '+verb+' $1 $2'):part;
  verb=/ (increases?) (?:to|by) /.exec(clause)?.[1]??'';
  // Foundry's own effect for this length runs 24 hours.
  if(clause==='the duration is until the next time you make your daily preparations'){out.push({to:seconds.preparation});continue;}
  const length=/^the (?:spell's )?duration (?:increases to|is) (\d+) (round|minute|hour)s?$/.exec(clause);
  if(length){out.push({to:Number(length[1])*seconds[length[2]]});continue;}
  const plainer=clause.replace(/^increase (the .+) by (\d+)$/,'$1 increases by $2');
  const raised=/^(?:the )?(.+?) (?:(increases?) (?:(to|by) )|is )\+?(\d+)(?:-foot|-point|d\d+(?: damage)?)?$/.exec(plainer),pattern=raised&&(oneOfSeveral(raised[1])??printed.find(([name])=>name.test(raised[1]))?.[1]);
  if(!raised||!pattern)return;
  out.push(raised[3]==='by'?{pattern,by:Number(raised[4]),to:0}:{pattern,to:Number(raised[4])});
 }
 return out;
}
/** Who a rank reaches when a Heightened line changes that. */
interface Reach {readonly target:'creature';readonly rangeFt:number;readonly count?:number;readonly emanationFt?:number}
type Rule=Readonly<Record<string,unknown>>;
/** One rule at one rank: as Foundry writes it, and in the words the text reader uses. */
interface Settled {readonly raw:Rule;readonly rule:Rule;/** Foundry's own formula, which stays the same at every rank. */readonly said:string}
export interface SpellRank {readonly rank:number;readonly seconds:number;readonly rules:readonly Settled[];readonly choices?:readonly {readonly key:string;readonly label:string;readonly rules:readonly Settled[]}[];readonly reach?:Reach}

/** Whether a statement about the rank of the cast holds; undefined for any other. */
function rankHolds(p:unknown,rank:number):boolean|undefined{
 if(!p||typeof p!=='object'||Object.keys(p).length!==1)return;
 const [op,args]=Object.entries(p)[0] as [string,unknown[]];
 // A focus spell is cast at half its caster's level, so a level says the rank.
 if(Array.isArray(args)&&args[0]==='self:level'&&op==='gte'&&typeof args[1]==='number'&&args[1]%2===1)return rank>=(args[1]+1)/2;
 if(!Array.isArray(args)||!['parent:level','{item|level}'].includes(String(args[0]))||typeof args[1]!=='number')return;
 return op==='gte'?rank>=args[1]:op==='lt'?rank<args[1]:op==='lte'?rank<=args[1]:op==='gt'?rank>args[1]:undefined;
}
interface Option {readonly key:string;readonly label:string;readonly value:unknown;readonly when:readonly unknown[]}
interface Choice {readonly flag:string;readonly option:string;readonly options:readonly Option[]}
const spaced=(s:string)=>{const t=s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/-/g,' ');return t.charAt(0).toUpperCase()+t.slice(1);};
/** The one thing the caster picks, or why its options cannot be offered. */
function choiceOf(rules:readonly Rule[]):Choice|undefined|{refused:string}{
 const sets=rules.filter(r=>r.key==='ChoiceSet');
 if(!sets.length)return;
 const [set]=sets,listed=set.choices;
 if(sets.length>1)return {refused:'several choices'};
 if(!Array.isArray(listed)||listed.length<2||set.predicate!==undefined)return {refused:'a choice the player makes'};
 return {flag:String(set.flag??''),option:String(set.rollOption??''),options:listed.map(({label,value,predicate})=>{
  const name=String(label).split('.').pop()!.replace(/^(?:Trait|Skill)(?=[A-Z])/,''),key=typeof value==='string'?value:name.toLowerCase();
  return {key,label:spaced(typeof value==='string'?value:name),value,when:predicate===undefined?[]:[predicate].flat()};
 })};
}
const selection=/\{item\|flags\.system\.rulesSelections\.([A-Za-z0-9]+)(?:\.([A-Za-z0-9]+))?\}/g;
/** A rule with the caster's pick and the rank filled in, or undefined when it does not apply. */
function settle({slug,img:_img,...raw}:Rule,rank:number,choice:Choice|undefined,option:Option|undefined):Rule|undefined{
 const fill=(v:unknown):unknown=>typeof v==='string'?v.replace(selection,(all,flag,part)=>{
  const value=option&&flag===choice!.flag?part?(option.value as Record<string,unknown>)[part]:option.value:undefined;
  return typeof value==='string'?value:all;
 }):Array.isArray(v)?v.map(fill):v;
 const out:Record<string,unknown>={...(raw.key==='Strike'&&slug!==undefined?{slug}:{})};
 for(const [k,v] of Object.entries(raw)){
  if(k==='predicate'){
   const parts=[v].flat(),known=parts.map(p=>rankHolds(p,rank)??(choice?.option&&option&&mentions(p,choice.option)?variantHolds(p,choice.option+':'+option.key,choice.option):undefined));
   if(known.includes(false))return;
   const rest=parts.filter((_,i)=>known[i]===undefined);
   if(rest.length)out.predicate=rest;
   continue;
  }
  const filled=fill(v),number=['value','diceNumber','range'].includes(k)&&typeof filled==='string'&&!filled.includes('@actor')?resolveFoundryFormula(filled,{'item:level':rank}):undefined;
  out[k==='adjusment'&&raw.key==='AdjustDegreeOfSuccess'?'adjustment':k]=number?.ok?number.value:filled;
  // A formula that comes to nothing at this rank is a benefit not gained yet.
  if(number?.ok&&number.value===0)return;
 }
 return out;
}
/** The type the words give a bonus, or a new Strike's damage, that Foundry types otherwise. */
function printedType(rule:Rule,said:string,length:number):{name:string;change:Rule}|undefined{
 if(rule.key==='FlatModifier')for(const type of ['status','circumstance','item'])
  if(type!==rule.type&&!unstated([{...rule,type}],length,said).rules.length)return {name:type,change:{type}};
 const base=rule.key==='Strike'?(rule.damage as {base?:{dice?:number;die?:string;damageType?:string}}|undefined)?.base:undefined;
 if(!base)return;
 const names=[...said.matchAll(new RegExp('\\b'+base.dice+base.die+' (bludgeoning|piercing|slashing) damage','g'))].map(m=>m[1]);
 return names.length===1&&names[0]!==base.damageType?{name:names[0],change:{damage:{base:{...base,damageType:names[0]}}}}:undefined;
}
const saying=({slug:_slug,img:_img,label:_label,...rule}:Rule)=>JSON.stringify(rule);
/** What the spell grants at every rank the text settles, and what a reviewer
 * must accept by name: rules the words do not state in a form this file reads,
 * words no rule covers, and Heightened lines nobody could read. */
export function readSpellEffect(spell:LinkedSource,effect:LinkedSource,text:string,accepted:readonly string[]=[]):{ranks:readonly SpellRank[];unarmored:boolean;unplayed:readonly string[];differs:readonly string[]}|{refused:string}{
 const plainText=text.replace(/\bArmor Class\b/g,'AC'),unarmored=unarmoredWhileWarded.test(plainText);
 const [main,...lines]=plainText.replace(unarmoredWhileWarded,'').split(/(?=Heightened \()/).map(t=>t.trim()),lowest=Number(spell.system.level?.value),steps:Step[]=[],unplayed:string[]=[];
 const base=Math.max(1,lowest),self=recipientOf(spell.system,main)?.target==='self',told=self?main:toRecipient(main);
 if(told===undefined)return {refused:'the caster gains something'};
 // A round that ends at the start of the caster's next turn is one round, and
 // Foundry runs a benefit that lasts until daily preparations for a day.
 const own=/^(\d+) (round|minute|hour|preparation)s?$/.exec(String(spell.system.duration?.value).replace(/^until the start of your next turn$/,'1 round').replace(/^until your next daily preparations$/,'1 preparation'));
 if(!own)return {refused:'duration'};
 const differs=new Set<string>();
 let last=10;
 for(const line of lines){
  const m=/^Heightened \((?:\+(\d+)|(\d+)(?:st|nd|rd|th))\) (.+)$/.exec(line),raises=m?.[3].toLowerCase()??'',eman=m?.[2]?allyEmanation.exec(raises):null,rest=eman?'':raises.replace(touching,'').replace(targeting,'');
  const count=counted(targeting.exec(raises)?.[1]??''),reach:Partial<Reach>|undefined=eman?{emanationFt:Number(eman[1])}:rest===raises||!m?.[2]?undefined:count?{count}:{target:'creature',rangeFt:5},changes=m&&(reach&&!rest?[]:changesOf(reach?rest:raises));
  if(m&&changes)steps.push({...(m[1]?{every:Number(m[1])}:{at:Number(m[2])}),changes,...(reach?{reach}:{})});
  else if(m&&accepted.includes(line)){
   if(/\btarget up to\b/.test(raises)&&!reach)return {refused:'targets in '+line};
   // The rules hold its numbers; a new length is only in the words.
   const length=/\bthe (?:spell's )?duration (?:increases to|is) (\d+) (round|minute|hour)s?\b/.exec(raises);
   if(!length&&/\bduration\b/.test(raises))return {refused:'duration in '+line};
   differs.add(line);
   if(length||reach)steps.push({at:Number(m[2]),changes:length?[{to:Number(length[1])*seconds[length[2]]}]:[],...(reach?{reach}:{})});
  }else{last=Math.min(last,m?m[2]?Number(m[2])-1:base+Number(m[1])-1:base-1);unplayed.push(line);}
 }
 const all=(effect.system.rules??[]) as Rule[],choice=choiceOf(all);
 if(choice&&'refused' in choice)return choice;
 // Upgrades of a named bonus are merged into it first.
 const merged=choice?undefined:variantRules(spell,effect);
 if(merged&&'refused' in merged)return merged;
 const kept=all.filter(r=>r.key!=='ChoiceSet'&&r.key!=='AdjustModifier');
 if(choice&&kept.length+1!==all.length)return {refused:'upgrade within a choice'};
 const ranks:SpellRank[]=[];
 for(let rank=base;rank<=last;rank++){
  let words=told,length=Number(own[1])*seconds[own[2]];
  const gained=steps.flatMap(s=>s.reach&&rank>=s.at!?[s.reach]:[]),printed=recipientOf(spell.system,main),reach:Reach|undefined=gained.length?{target:'creature',rangeFt:printed?.rangeFt??0,...Object.assign({},...gained)}:undefined;
  for(const step of steps)for(const {pattern,by,to} of step.changes){
   if(step.at!==undefined&&rank<step.at)continue;
   const more=(by??0)*Math.floor((rank-base)/(step.every??1));
   if(!pattern)length=to;
   else{
    const at=new RegExp(pattern,'gi');
    if(!at.test(words))return {refused:'heightens what it does not grant'};
    words=words.replace(new RegExp(pattern,'gi'),(all,n)=>all.replace(n,String(by===undefined?to:Number(n)+more)));
   }
  }
  const at=(from:readonly Rule[],option?:Option)=>from.flatMap((r,i):Settled[]=>{
   const raw=settle(merged?{...kept[i],...(r.value===undefined?{}:{value:r.value})}:r,rank,choice,option),rule=raw&&(merged?settle(r,rank,undefined,undefined):{...raw,...(raw.predicate===undefined?{}:{predicate:canonical(raw.predicate)})});
   return raw&&rule?[{raw,rule:Object.fromEntries(Object.entries(rule).filter(([,v])=>v!==undefined)),said:saying(all.length===from.length&&!merged?all[i]:kept[i])}]:[];
  });
  const open=choice?.options.filter(o=>o.when.every(p=>rankHolds(p,rank)===true||rankHolds(p,rank)===undefined));
  if(open?.some(o=>o.when.some(p=>rankHolds(p,rank)===undefined)))return {refused:'a choice only some casters have'};
  const mine=(r:Rule)=>!!choice&&JSON.stringify(r).match(selection)===null&&!mentions(r.predicate,choice.option);
  const shared=at((choice?kept.filter(mine):merged!)),choices=open?.map(o=>({key:o.key,label:o.label,rules:at(kept.filter(r=>!mine(r)),o)}));
  const settledRules=[...shared,...(choices??[]).flatMap(c=>c.rules)],minutes=length%3600===0?length/3600+' hours':length%60===0?length/60+' minutes':length/6+' rounds';
  const said=words.replace(/,? as long as you sustain the spell/i,'')+' This lasts for '+minutes.replace(/^1 (\w+)s$/,'1 $1')+'.',read=()=>unstated(settledRules.map(r=>r.rule),length,said),retyped=new Set<string>();
  let left=read();
  // The words win where they name another type of bonus or damage.
  for(const r of left.rules){
   const from=settledRules.find(s=>s.rule===r)!,fix=printedType(r,said,length);
   if(!fix)continue;
   for(const rules of [shared,...(choices??[]).map(c=>c.rules),settledRules])rules.forEach((s,i)=>{if(s===from)rules[i]={raw:{...s.raw,...fix.change},rule:{...s.rule,...fix.change},said:s.said};});
   differs.add('printed as '+fix.name+': '+from.said);retyped.add(from.said);
  }
  if(retyped.size)left=read();
  for(const r of left.rules){const s=settledRules.find(s=>s.rule===r)!;if(!retyped.has(s.said))differs.add(s.said);}
  if(rank===base)for(const c of left.clauses)differs.add('says: '+c);
  ranks.push({rank,seconds:length,rules:shared,...(choices?{choices}:{}),...(reach?{reach}:{})});
 }
 return ranks.length?{ranks,unarmored,unplayed,differs:[...differs]}:{refused:'no rank settled'};
}

/** Words of a whole benefit that its linked effect leaves out: it wears away as its
 * target is struck, or gives a body that is hard to see. */
function besideRules(text:string):{text:string;wears?:SpellGrant;dismissible?:true;dismissOnDamage?:string;doubleLeapText?:string;grants:readonly SpellGrant[];unplayed:readonly string[]}{
 let wears:SpellGrant|undefined,dismissible:true|undefined,dismissOnDamage:string|undefined,doubleLeapText:string|undefined;const grants:SpellGrant[]=[],unplayed:string[]=[];
 const left=text.replace(/ ?Each time the target is hit by an? ([a-z]+), ([a-z]+), or ([a-z]+) attack, [a-z ]+['’]s duration decreases by (\d+) minutes?\./,(_,...m:string[])=>{wears={on:'hit',damageTypes:m.slice(0,3),seconds:Number(m[3])*60};return '';})
  .replace(/ ?Each time the target takes damage to which (?:the spell|[a-z ]+) grants resistance(?: or weakness)?, reduce the duration(?: of the spell)? by (\d+) minutes?\./,(_,n:string)=>{wears={on:'damage',seconds:Number(n)*60};return '';})
  .replace(/The target becomes Concealed, has no scent, and can['’]t bleed\. They gain/,()=>{grants.push({kind:'concealed'},{kind:'damage-defense',defense:'immunity',damageType:'bleed',value:1});unplayed.push('The target has no scent.');return 'The target gains';})
  .replace(/, has no scent, and can['’]t bleed\./,()=>{grants.push({kind:'damage-defense',defense:'immunity',damageType:'bleed',value:1});unplayed.push('The target has no scent.');return '.';})
  .replace(/ ?You can['’]t drop your weapon\./,()=>{grants.push({kind:'cannot-drop-weapon'});return '';})
  .replace(/ ?Your hunted prey can['’]t be undetected by you as long as it['’]s within your scent range\./,()=>{grants.push({kind:'hunts-by-scent'});return '';})
  .replace(/ ?You can Dismiss (?:the|this) spell\./,()=>{dismissible=true;return '';})
  .replace(/ ?After the target takes ([a-z]+) damage, it can Dismiss the spell as a free action triggered by taking the damage; doing so doesn['’]t reduce the \1 damage the target was dealt\./,(_,t:string)=>{dismissOnDamage=t;return '';})
  .replace(/ ?Your wings cast bright light in an? (\d+)-foot radius\./,(_,r:string)=>{grants.push({kind:'bright-light',radiusFt:Number(r)});return '';})
  .replace(/Wings of pure light/,'Wings')
  .replace(/ ?When this spell['’]s duration would end, if you['’]re still flying, you float to the ground, as Gentle Landing\./,()=>{grants.push({kind:'gentle-landing-on-end'});return '';})
  .replace(/ and double the distance you Leap\b/,(_m,offset:number)=>{doubleLeapText=text.slice(0,offset);return '';})
  .replace(/\bThe resistances and weaknesses (increase by \d+)\./,'The resistances $1, and the weaknesses $1.');
 return {text:left,...(wears?{wears}:{}),...(dismissible?{dismissible}:{}),...(dismissOnDamage?{dismissOnDamage}:{}),...(doubleLeapText!==undefined?{doubleLeapText}:{}),grants,unplayed};
}
/** Marks a running spell whose benefit the engine plays itself. */
export const SPELL_PRESENCE='SpellPresence';
export type SpellGrant={readonly [key:string]:Json};
const saves=['fortitude','reflex','will'];
/** One rule as grants the live spell-effect owner knows, or undefined.
 * `fromEquipment: false` says an item bonus is no worn armor's own, which holds for any spell. */
export function grantsOf({predicate,fromEquipment,...rule}:Readonly<Record<string,unknown>>):SpellGrant[]|undefined{
 const {key,value,type,exceptions}=rule;
 if(fromEquipment!==undefined&&fromEquipment!==false)return;
 if(rule.selector==='cha-based')return grantsOf({...rule,predicate,selector:['deception','diplomacy','intimidation','performance']});
 if(key==='Sense')return predicate===undefined&&rule.range===undefined&&rule.acuity===undefined&&rule.selector==='darkvision'?[{kind:'sense',sense:'darkvision'}]:undefined;
 if(key==='BaseSpeed'){
  const speed=baseSpeed({value,predicate});
  return speed&&(!speed.atMost||typeof speed.feet==='number')&&['climb','swim','fly'].includes(String(rule.selector))?[{kind:'speed',movement:String(rule.selector),...speed}]:undefined;
 }
 if(typeof value!=='number')return;
 if(key==='DexterityModifierCap')return predicate===undefined&&rule.selector===undefined&&value>=0?[{kind:'dexterity-cap',value}]:undefined;
 if(key==='Resistance'||key==='Weakness')return predicate===undefined?[type].flat().map(damageType=>({kind:'damage-defense',defense:key.toLowerCase(),damageType:String(damageType),value,...(exceptions===undefined?{}:String(damageType)==='all-damage'?{exceptTypes:exceptions as Json}:{exceptMaterials:exceptions as Json})})):undefined;
 if(key==='FastHealing')return predicate===undefined&&type===undefined?[{kind:'fast-healing',value}]:undefined;
 if(key!=='FlatModifier'||!['status','circumstance','item'].includes(String(type)))return;
 const selectors:readonly string[]|undefined=literalModifier(rule,undefined,['attack'])?.selectors;
 // An item bonus competes with the gear the live statistic can take apart: worn armor and its runes.
 if(!selectors||type==='item'&&(predicate!==undefined||value<0||!selectors.every(s=>s==='ac'||saves.includes(s))))return;
 if(predicate===undefined)return [{kind:'modifier',selectors:[...selectors],type:String(type),value}];
 const list=Array.isArray(predicate)&&predicate.length===1?predicate[0] as unknown:predicate,options=[list&&typeof list==='object'&&'or' in list?list.or:list].flat();
 const traits=options.map(o=>/^item:trait:([a-z-]+)$/.exec(String(o))?.[1]);
 return traits.includes(undefined)||!selectors.every(s=>saves.includes(s))?undefined:[{kind:'modifier',selectors:[...selectors],type:String(type),value,traits:traits as string[]}];
}
/** Statistics whose conditional bonuses the owned check reader adds. */
const checks=[...saves,...saves.map(s=>s+'-dc'),'saving-throw','perception','acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','lore-skill-check','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
/** Whether every fact a predicate asks for is one those readers can know. */
const knowable=(p:unknown):boolean=>typeof p==='string'?/^(?:action|item:trait|inflicts|parent:origin:trait):[a-z-]+$|^(?:unarmed|item:category:unarmed|check:type:saving-throw)$/.test(p):
 Array.isArray(p)?p.every(knowable):!!p&&typeof p==='object'&&Object.entries(p).every(([op,x])=>['or','and','not','nor'].includes(op)&&knowable(x));
/** Statistics the readers of running spells' plain modifiers add. */
const running=['weapon-attack-roll','unarmed-attack-roll','weapon-damage','unarmed-damage','spell-attack','spell-dc'];
/** The parts of an altered weapon the granted-Strike owner reads. */
const alters=['traits','damage-dice-faces','runes-potency','runes-striking'];
/** Whether the readers that play owned feats' rules, or the owners of granted
 * Strikes and temporary Hit Points, play this rule as Foundry writes it. */
function playedAsPublished(rule:Rule):boolean{
 const {key,value,predicate,type}=rule,to=[rule.selector].flat().map(String);
 if(key==='ItemAlteration')return alters.includes(String(rule.property))&&(rule.itemId==='xxxxxxFISTxxxxxx'||rule.itemId==='{item|id}'||['["item:category:unarmed"]','["item:slug:xxxxxxFISTxxxxxx"]'].includes(JSON.stringify(predicate)));
 if(predicate!==undefined&&!knowable(predicate))return false;
 if(key==='AdjustStrike')return rule.mode==='add'&&rule.property==='traits'&&(value==='holy'||value==='unholy');
 if(key==='RollOption')return predicate===undefined&&rule.option==='self:condition:off-guard:ignore:flanking';
 if(key==='AdjustDegreeOfSuccess')return to.every(s=>checks.includes(s))&&!!rule.adjustment&&typeof rule.adjustment==='object'&&!Array.isArray(rule.adjustment);
 if(key==='Sense')return ['scent','tremorsense'].includes(to[0])?typeof rule.range==='number'&&rule.acuity==='imprecise':rule.range===undefined&&['low-light-vision','greater-darkvision'].includes(to[0]);
 if(key==='BaseSpeed')return ['climb','swim','fly'].includes(to[0])&&/^(?:floor|round)\(@actor\.system\.movement\.speeds\.land\.value\/2\)$/.test(String(value));
 if(key==='FlatModifier'){
  if(type==='proficiency')return value==='@actor.level'&&predicate!==undefined&&to.every(s=>checks.includes(s));
  return typeof value==='number'&&(type==='status'||type==='circumstance')&&(predicate!==undefined&&to.every(s=>checks.includes(s))||to.every(s=>s==='damage')||type==='status'&&predicate===undefined&&to.every(s=>running.includes(s)));
 }
 if(key==='DamageDice')return typeof rule.diceNumber==='number'&&/^d(?:4|6|8|10|12)$/.test(String(rule.dieSize))&&typeof rule.damageType==='string'&&(rule.category===undefined||rule.category==='persistent')&&/^(?:[a-z-]+-)?(?:strike-)?damage$/.test(to[0]);
 if(key==='Strike')return rule.fist===true||rule.category==='unarmed'&&!rule.range;
 return key==='TempHP'&&rule.events===undefined&&(typeof value==='number'||value==='@actor.level');
}
/** The effect with only what its caster keeps their own shape for: forms offered beside it belong to the battle forms. */
export function withoutForms<T extends LinkedSource>(effect:T):T{
 const rules=(effect.system.rules??[]) as Rule[],set=rules.find(r=>r.key==='ChoiceSet'),option=set?.rollOption;
 if(!rules.some(r=>r.key==='BattleForm')||!Array.isArray(set?.choices)||typeof option!=='string')return effect;
 const [own]=set.choices as {value:string}[],mine=JSON.stringify([option+':'+own.value]);
 return {...effect,system:{...effect.system,rules:rules.filter(r=>JSON.stringify(r.predicate)===mine).map(({predicate:_,...r})=>r)}};
}
/** The whole benefit as one effect of the spell's own cast, or why not. What a
 * reviewer must accept by name is in `differs`. */
export function spellBenefit(spell:LinkedSource,effect:LinkedSource,text:string,accepted:readonly string[]=[],native=false):{data:SpellGrant;unplayed:readonly string[];differs:readonly string[]}|{refused:string}{
 effect=separateRaises(effect);
 // What the engine plays itself needs no reading: only who carries the spell, and for how long.
 if(native)spell={...spell,system:{...spell.system,area:null,range:{value:''},target:{value:''},defense:null,damage:{},duration:{...spell.system.duration,value:/^\d+ \w+/.exec(String(spell.system.duration?.value??'').replace(/^(?:until the end of the current turn)?$/,'1 round'))?.[0]}}};
 const {system}=spell,recipient=recipientOf(system,text);
 if(!recipient)return {refused:'target or range'};
 if(system.publication?.remaster!==true)return {refused:'not a Remaster spell'};
 // One hex a turn, and what a new one ends, belong to the hexes' own live owner.
 if(system.traits?.value?.includes('hex'))return {refused:'hex'};
 // A save the data names and the text never asks of an ally is not one (Rude Awakening).
 const stray=system.target?.value==='1 allied creature'&&!new RegExp(String(system.defense?.save?.statistic),'i').test(text);
 if(system.defense&&!stray||Object.keys(system.damage??{}).length||(system.traits?.value??[]).some((t:string)=>t==='attack'||t==='polymorph'&&!native))return {refused:'does more than grant a benefit'};
 const beside=besideRules(text);
 const brightLight=beside.grants.find(g=>g.kind==='bright-light')?.radiusFt;
 const litEffect=typeof brightLight==='number'?{...effect,system:{...effect.system,rules:(effect.system.rules??[]).filter((r:Record<string,unknown>)=>!(r.key==='TokenLight'&&(r.value as {bright?:unknown}|undefined)?.bright===brightLight))}}:effect;
 const read=readSpellEffect(spell,litEffect,beside.text,accepted);
 if('refused' in read)return read;
 // Vitality heals only the living, and void only those it can heal.
 const heals=system.traits.value.includes('vitality')?'living':system.traits.value.includes('void')?'void-healing':'any',ranks:Json[]=[],differs=new Set(read.differs);
 const presence:SpellGrant[]=native?[{kind:'rule',rule:{key:SPELL_PRESENCE}}]:[];
 const give=(rules:readonly Settled[])=>rules.flatMap(({raw,rule,said}):SpellGrant[]=>{
  const grants=grantsOf(rule)??(playedAsPublished(raw)?[{kind:'rule',rule:raw as Json}]:undefined);
  if(grants)return grants.map(g=>g.kind==='fast-healing'?{...g,heals:recipient.only??heals}:g);
  differs.delete(said);differs.add('left out: '+said);
  return [];
 });
 const leapChoice=beside.doubleLeapText!==undefined&&read.ranks[0]?.choices?.length?read.ranks[0].choices.map(c=>({key:c.key,at:beside.doubleLeapText!.lastIndexOf(c.label)})).filter(x=>x.at>=0).sort((a,b)=>b.at-a.at)[0]?.key:undefined;
 const sharedLeap:SpellGrant[]=beside.doubleLeapText!==undefined&&!leapChoice?[{kind:'double-leap-distance'}]:[];
 for(const {rank,seconds:length,rules,choices,reach} of read.ranks)
  // A pick whose own rule nobody plays is not offered.
  ranks.push({rank,seconds:length,...(length===seconds.preparation?{untilPreparations:true}:{}),...(reach?{reach:{...reach}}:{}),grants:[...presence,...beside.grants,...sharedLeap,...give(rules),...(read.unarmored?[{kind:'armor-proficiency',proficiency:'unarmored'}]:[])],...(choices?{choices:choices.map(c=>({key:c.key,label:c.label,grants:[...give(c.rules),...(c.key===leapChoice?[{kind:'double-leap-distance'}]:[])]})).filter(c=>c.grants.length||rules.length)}:{})});
 if(ranks.some(r=>{const at=r as unknown as {grants:[];choices?:{grants:[]}[]};return !at.grants.length&&!at.choices||at.choices?.some(c=>!c.grants.length&&!at.grants.length);}))return {refused:'grants nothing: '+[...differs].join(' ')};
 // The primitive spell programs already play a spell that only gives temporary Hit Points.
 if(ranks.every(r=>JSON.stringify(r).split('"kind":').slice(1).every(g=>g.startsWith('"rule","rule":{"key":"TempHP"'))))return {refused:'only temporary Hit Points'};
 return {data:{...recipient,...(system.duration.sustained?{sustained:true}:{}),...(beside.dismissible?{dismissible:true}:{}),...(beside.dismissOnDamage?{dismissOnDamage:beside.dismissOnDamage}:{}),...(beside.wears?{wears:beside.wears}:{}),ranks},unplayed:[...beside.unplayed,...read.unplayed],differs:[...differs]};
}
