// A spell whose linked Foundry effect gives its target a timed benefit. The
// shared linked-effect reader settles and checks the rules; this file only adds
// what is particular to spells: the rank they are cast at, their Heightened
// lines and the length printed in their own Duration line.
import type {Json} from '../src/lib/rules/core/contracts';
import {literalModifier} from './literal-passive-rules.mjs';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import {baseSpeed,readLinkedEffect,variantRules,type LinkedEffect,type LinkedSource} from './entry-linked-effect';

/** Who may receive it, as the Target line prints it. */
const recipients:Readonly<Record<string,{readonly target:'self'|'creature';readonly only?:'living'|'undead'}>>={
 '':{target:'self'},'1 creature':{target:'creature'},'1 willing creature':{target:'creature'},'you or 1 ally':{target:'creature'},
 '1 living creature':{target:'creature',only:'living'},'1 living creature touched':{target:'creature',only:'living'},'1 willing living creature':{target:'creature',only:'living'},
 '1 willing undead creature':{target:'creature',only:'undead'},
};
/** The shared reader speaks to the user of an item. A spell's recipient is
 * that user here, so text about the caster's own gain cannot be read. */
function toRecipient(text:string):string|undefined{
 if(/\byou (?:also )?(?:gain|recover|regain|take|lose)\b/i.test(text))return;
 return text.replace(/\b(?:the|this) (?:targeted |touched )?(?:target|creature)(?:'s|’s)\b/gi,'your').replace(/\b(?:the|this) (?:targeted |touched )?(?:target|creature)\b/gi,'you').replace(/\bits (?=(?:land )?speed\b)/gi,'your ');
}
const seconds:Readonly<Record<string,number>>={round:6,minute:60,hour:3600,day:86400};
/** Words for a value a Heightened line raises, as the main text prints it. */
const printed:readonly [RegExp,string][]=[
 [/^status bonus$|^bonus$/,'\\+(\\d+)(?=(?:-foot)? (?:status|circumstance|item) bonus)'],
 [/^(?:each )?resistances?$/,'(?<=\\bresistance )(\\d+)'],
 [/^weakness(?:es)?$/,'(?<=\\bweakness )(\\d+)'],
 [/^temporary hit points$/i,'(\\d+)(?= temporary hit points)'],
 [/^fast healing$/,'(?<=\\bfast healing )(\\d+)'],
];
interface Step {readonly every?:number;readonly at?:number;readonly reach?:Reach;readonly changes:readonly {readonly pattern?:string;readonly by?:number;readonly to:number}[]}
const touching=/^the spell's range is touch and it targets 1 willing creature\.\s*/;
const escaped=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** One raised resistance among several, named by what it resists. */
const oneResistance=(name:string)=>{const to=/^resistance to (.+)$/.exec(name)?.[1];return to&&'(?<=\\bresistance )(\\d+)(?= to '+escaped(to)+')';};
function changesOf(line:string):Step['changes']|undefined{
 const out:Step['changes'][number][]=[];
 let verb='';
 for(const part of line.replace(/\.$/,'').split(/,? and (?=the )|\. (?=the )/)){
  // "The X increases by 5, and the Y by 2."
  const clause=verb&&/^the .+ (?:to|by) \+?\d+$/.test(part)&&!/ increases? | is /.test(part)?part.replace(/ (to|by) (\+?\d+)$/,' '+verb+' $1 $2'):part;
  verb=/ (increases?) (?:to|by) /.exec(clause)?.[1]??'';
  // Foundry's own effect for this length runs 24 hours.
  if(clause==='the duration is until the next time you make your daily preparations'){out.push({to:seconds.day});continue;}
  const length=/^the duration increases to (\d+) (round|minute|hour)s?$/.exec(clause);
  if(length){out.push({to:Number(length[1])*seconds[length[2]]});continue;}
  const plainer=clause.replace(/^increase (the .+) by (\d+)$/,'$1 increases by $2');
  const raised=/^(?:the )?(.+?) (?:(increases?) (?:(to|by) )|is )\+?(\d+)(?:-foot|-point)?$/.exec(plainer),pattern=raised&&(oneResistance(raised[1])??printed.find(([name])=>name.test(raised[1]))?.[1]);
  if(!raised||!pattern)return;
  out.push(raised[3]==='by'?{pattern,by:Number(raised[4]),to:0}:{pattern,to:Number(raised[4])});
 }
 return out;
}
/** Who a rank reaches when a Heightened line changes that. */
interface Reach {readonly target:'creature';readonly rangeFt:number}
export type SpellRank={readonly rank:number;readonly effect:LinkedEffect;readonly reach?:Reach};
/** What the spell grants at every rank the text settles. A Heightened (Nth)
 * line nobody can read stops the ranks below it and stays listed. */
export function readSpellEffect(spell:LinkedSource,effect:LinkedSource,text:string):{ranks:readonly SpellRank[];unplayed:readonly string[]}|{refused:string}{
 const [main,...lines]=text.replace(/\bArmor Class\b/g,'AC').split(/(?=Heightened \()/).map(t=>t.trim()),base=Number(spell.system.level?.value),steps:Step[]=[],unplayed:string[]=[];
 const self=recipients[String(spell.system.target?.value??'').trim()]?.target==='self',told=self?main:toRecipient(main);
 if(told===undefined)return {refused:'the caster gains something'};
 const own=/^(\d+) (round|minute|hour)s?$/.exec(String(spell.system.duration?.value));
 if(!own||spell.system.duration.sustained)return {refused:'duration'};
 let last=10;
 for(const line of lines){
  const m=/^Heightened \((?:\+(\d+)|(\d+)(?:st|nd|rd|th))\) (.+)$/.exec(line),raises=m?.[3].toLowerCase()??'',rest=raises.replace(touching,'');
  const reach=rest===raises||!m?.[2]?undefined:{target:'creature' as const,rangeFt:5},changes=m&&(reach&&!rest?[]:changesOf(reach?rest:raises));
  if(m&&changes)steps.push({...(m[1]?{every:Number(m[1])}:{at:Number(m[2])}),changes,...(reach?{reach}:{})});
  else{last=Math.min(last,m?m[2]?Number(m[2])-1:base+Number(m[1])-1:base-1);unplayed.push(line);}
 }
 const shared=variantRules(spell,effect);
 if('refused' in shared)return shared;
 const ranks:SpellRank[]=[];
 for(let rank=base;rank<=last;rank++){
  let words=told,length=Number(own[1])*seconds[own[2]];
  const reach=steps.filter(s=>s.reach&&rank>=s.at!).at(-1)?.reach;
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
  const rules=shared.map(r=>{
   if(typeof r.value!=='string'||r.value.includes('@actor'))return r;
   const value=resolveFoundryFormula(r.value,{'item:level':rank});
   return value.ok?{...r,value:value.value}:r;
  });
  const settled={name:effect.name,system:{...effect.system,rules,duration:{value:length/6,unit:'rounds',sustained:false}}};
  const minutes=length%3600===0?length/3600+' hours':length%60===0?length/60+' minutes':length/6+' rounds';
  const read=readLinkedEffect(spell,settled,words+' This lasts for '+minutes.replace(/^1 (\w+)s$/,'1 $1')+'.');
  if('refused' in read)return {refused:'rank '+rank+': '+read.refused};
  ranks.push({rank,effect:read.effect,...(reach?{reach}:{})});
 }
 return ranks.length?{ranks,unplayed}:{refused:'no rank settled'};
}

export type SpellGrant={readonly [key:string]:Json};
const saves=['fortitude','reflex','will'];
/** One rule as grants the live spell-effect owner knows, or undefined. */
export function grantsOf({predicate,...rule}:Readonly<Record<string,unknown>>):SpellGrant[]|undefined{
 const {key,value,type,exceptions}=rule;
 if(key==='Sense')return predicate===undefined&&rule.range===undefined&&rule.acuity===undefined&&rule.selector==='darkvision'?[{kind:'sense',sense:'darkvision'}]:undefined;
 if(key==='BaseSpeed'){
  const speed=baseSpeed({value,predicate});
  return speed&&!speed.atMost&&['climb','swim','fly'].includes(String(rule.selector))?[{kind:'speed',movement:String(rule.selector),...speed}]:undefined;
 }
 if(typeof value!=='number')return;
 if(key==='Resistance'||key==='Weakness')return predicate===undefined?[type].flat().map(damageType=>({kind:'damage-defense',defense:key.toLowerCase(),damageType:String(damageType),value,...(exceptions===undefined?{}:{exceptMaterials:exceptions as Json})})):undefined;
 if(key==='FastHealing')return predicate===undefined&&type===undefined?[{kind:'fast-healing',value}]:undefined;
 if(key!=='FlatModifier'||type!=='status'&&type!=='circumstance')return;
 const selectors:readonly string[]|undefined=literalModifier(rule,undefined,['attack'])?.selectors;
 if(!selectors)return;
 if(predicate===undefined)return [{kind:'modifier',selectors:[...selectors],type,value}];
 const list=Array.isArray(predicate)&&predicate.length===1?predicate[0] as unknown:predicate,options=[list&&typeof list==='object'&&'or' in list?list.or:list].flat();
 const traits=options.map(o=>/^item:trait:([a-z-]+)$/.exec(String(o))?.[1]);
 return traits.includes(undefined)||!selectors.every(s=>saves.includes(s))?undefined:[{kind:'modifier',selectors:[...selectors],type,value,traits:traits as string[]}];
}
/** The whole benefit as one effect of the spell's own cast, or why not. */
export function spellBenefit(spell:LinkedSource,effect:LinkedSource,text:string):{data:SpellGrant;unplayed:readonly string[]}|{refused:string}{
 const {system}=spell,recipient=recipients[String(system.target?.value??'').trim()],range=String(system.range?.value??'').trim(),feet=range==='touch'?5:Number(/^(\d+) feet$/.exec(range)?.[1]);
 if(!recipient||recipient.target==='self'?range!=='':!Number.isSafeInteger(feet))return {refused:'target or range'};
 if(system.publication?.remaster!==true)return {refused:'not a Remaster spell'};
 // One hex a turn, and what a new one ends, belong to the hexes' own live owner.
 if(system.traits?.value?.includes('hex'))return {refused:'hex'};
 if(system.defense||system.area||Object.keys(system.damage??{}).length||(system.traits?.value??[]).some((t:string)=>t==='attack'||t==='polymorph'))return {refused:'does more than grant a benefit'};
 const read=readSpellEffect(spell,effect,text);
 if('refused' in read)return read;
 // Vitality heals only the living, and void only those it can heal.
 const heals=system.traits.value.includes('vitality')?'living':system.traits.value.includes('void')?'void-healing':'any',ranks:Json[]=[];
 for(const {rank,effect:at,reach} of read.ranks){
  const grants=at.rules.map(r=>grantsOf(r)),odd=grants.indexOf(undefined);
  if(odd>=0)return {refused:'no live grant: '+JSON.stringify(at.rules[odd])};
  ranks.push({rank,seconds:at.seconds,...(reach?{reach:{...reach}}:{}),grants:(grants.flat() as SpellGrant[]).map(g=>g.kind==='fast-healing'?{...g,heals:recipient.only??heals}:g)});
 }
 return {data:{target:recipient.target,rangeFt:recipient.target==='self'?0:feet,...(recipient.only?{only:recipient.only}:{}),ranks},unplayed:read.unplayed};
}
