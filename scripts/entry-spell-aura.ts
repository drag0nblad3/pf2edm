// A spell whose whole effect is an aura around its caster. The printed text
// says who it reaches, what it gives and how Sustaining it grows it; the
// Foundry effects it links (and the effect an Aura rule there grants) must say
// the same numbers, or the spell is not read.
import {createHash} from 'node:crypto';
import type {Json} from '../src/lib/rules/core/contracts';
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import type {SourceDoc} from './compile-entries';

const numbers:Readonly<Record<string,string>>={'attack rolls':'attack',AC:'ac'};
const selectors:Readonly<Record<string,string>>={'attack-roll':'attack',attack:'attack',ac:'ac'};
/** Traits whose immunity keeps a creature out of the whole effect. */
const immunities=['mental','poison','disease','death','sleep','fear'];
const known=new Set(['aura','cleric','concentrate','focus','manipulate','mental','sorcerer','wizard','holy']);
const stamp=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
type Rule=Readonly<Record<string,any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Said {affects:'allies'|'enemies';save?:string;resistance?:number;modifier?:{selector:string;value:number};growth?:{expandFt:number;maximumRadiusFt?:number;again:boolean};opposes?:string}
/** Each sentence the game plays, or undefined when one is left over. */
function printedAura(text:string,name:string,story:readonly string[]):Said|undefined{
 let rest=story.reduce((t,s)=>t.replace(s,' '),text).replace(/\s+/g,' ').trim();
 const take=(pattern:RegExp)=>{const m=pattern.exec(rest);if(m)rest=rest.replace(m[0],' ');return m;};
 const N='([–+-])(\\d+) status (bonus|penalty) to (attack rolls|AC)';
 const given=take(new RegExp('You and (?:your|any) allies(?: in the area)? gain a '+N+'(?: while within the emanation)?\\.')),
  taken=take(new RegExp("Enemies in the area must succeed at an? (Fortitude|Reflex|Will) save or take a "+N+' as long as they(?: are|[’\']re) in the area\\.')),
  shield=take(/You gain resistance (\d+) to all damage\. Your allies also gain this resistance while in the area\./);
 if([given,taken,shield].filter(Boolean).length!==1)return;
 const grows=take(/Once per round on subsequent turns, you can Sustain the spell to increase the emanation's radius by (\d+) feet( and force enemies in the area that weren't yet affected to attempt (?:a|another) saving throw)?\./),
  each=take(/Each time you Sustain the spell, the emanation's radius increases by (\d+) feet, to a maximum of (\d+) feet\./),
  opposes=take(new RegExp(name+' can counteract (\\w+)\\.'));
 if(rest.trim()||grows&&each||grows&&!!grows[2]!==!!taken)return;
 const sign=(s:string,kind:string)=>s==='+'===(kind==='bonus');
 if(given&&(given[1]!=='+'||!sign(given[1],given[3]))||taken&&(taken[2]==='+'||!sign(taken[2],taken[4])))return;
 return {affects:taken?'enemies':'allies',...(taken?{save:taken[1].toLowerCase()}:{}),
  ...(shield?{resistance:Number(shield[1])}:{modifier:given?{selector:numbers[given[4]],value:Number(given[2])}:{selector:numbers[taken![5]],value:-Number(taken![3])}}),
  ...(grows?{growth:{expandFt:Number(grows[1]),again:false}}:each?{growth:{expandFt:Number(each[1]),maximumRadiusFt:Number(each[2]),again:true}}:{}),
  ...(opposes?{opposes:opposes[1][0].toUpperCase()+opposes[1].slice(1)}:{})};
}
const plain=(html:string)=>html.replace(/<p>\s*@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\]\s*<\/p>/g,'').replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,n,label)=>label??n).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const linkOf=(e:SourceDoc)=>'Compendium.pf2e.spell-effects.Item.'+e.name;
export function readSpellAura(spell:SourceDoc,effects:readonly SourceDoc[],flavor:readonly string[]=[]):{readonly [key:string]:Json}|undefined{
 const {system}=spell,traits:readonly string[]=system.traits?.value??[],base=Number(system.level?.value),area=system.area,cost=Number(system.time?.value);
 const lasts=/^(?:(?:sustained )?up to )?1 minute$/.exec(String(system.duration?.value)),radiusFt=area?.value;
 if(system.publication?.remaster!==true||!traits.includes('aura')||traits.some(t=>!known.has(t))||area?.type!=='emanation'||!Number.isSafeInteger(radiusFt)||![1,2,3].includes(cost)||!lasts||system.ritual||system.rules?.length||system.range?.value||Object.keys(system.damage??{}).length)return;
 const html=String(system.description?.value),[main,...raised]=plain(html).split(/(?=Heightened \()/),step=raised.length===1?/^Heightened \(\+(\d)\) The resistance increases by (\d+)\.$/.exec(raised[0].trim()):null;
 if(raised.length&&!step)return;
 const said=printedAura(main.trim(),spell.name,flavor);
 if(!said||!!said.save!==!!system.defense?.save||said.save&&(system.defense.save.statistic!==said.save||system.defense.save.basic)||step&&!said.resistance)return;
 const seconds=60,sustained=system.duration.sustained===true;
 // An aura Foundry carries as an Aura rule, or one it leaves to the text of the spell.
 const carrier=effects.find(e=>e.system.rules?.some((r:Rule)=>r.key==='Aura')),index=carrier?.system.rules.findIndex((r:Rule)=>r.key==='Aura')??-1,aura:Rule|undefined=carrier?.system.rules[index];
 const child=effects.find(e=>e!==carrier)??carrier,played:Rule[]=(child?.system.rules??[]).filter((r:Rule)=>r.key!=='Aura'),rule=played[0];
 if(!child||played.length!==1||effects.length>2||effects.length===2&&!carrier)return;
 if(aura){
  const [granted,...more]=aura.effects??[],at=(badge:number)=>typeof aura.radius==='number'?aura.radius:(()=>{const v=resolveFoundryFormula(String(aura.radius).replaceAll('@item.badge.value',String(badge)),{});return v.ok?v.value:undefined;})();
  // A bonus on the effect itself is the caster's; the Aura rule gives it to the rest.
  const own=child===carrier,signed=JSON.stringify(aura.predicate)==='["self:signature:{item|origin.signature}"]';
  if(more.length||granted?.uuid!==linkOf(child)||granted.affects!==said.affects||granted.predicate||granted.events||(own?granted.includesSelf!==false||!signed:granted.includesSelf!==undefined||aura.predicate)||
   at(1)!==radiusFt||(at(2)!==radiusFt+(said.growth?.expandFt??0)))return;
 }else if(said.affects!=='enemies')return;
 const ranks:{rank:number;grants:Json[]}[]=[];
 for(let rank=base;rank<=10;rank++){
  if(said.modifier){
   if(rule.key!=='FlatModifier'||rule.type!=='status'||rule.predicate||selectors[rule.selector]!==said.modifier.selector||rule.value!==said.modifier.value)return;
   ranks.push({rank,grants:[{kind:'modifier',selectors:[said.modifier.selector],type:'status',value:said.modifier.value}]});
  }else{
   const value=said.resistance!+(step?Math.floor((rank-base)/Number(step[1]))*Number(step[2]):0),stated=typeof rule.value==='number'?rule.value:(()=>{const v=resolveFoundryFormula(rule.value,{'item:level':rank});return v.ok?v.value:undefined;})();
   if(rule.key!=='Resistance'||rule.type!=='all-damage'||rule.predicate||rule.exceptions||stated!==value)return;
   ranks.push({rank,grants:[{kind:'damage-defense',defense:'resistance',damageType:'all-damage',value}]});
  }
 }
 const source=carrier??spell;
 return {radiusFt,seconds,...(sustained?{sustained:true}:{}),affects:said.affects,...(said.save?{save:said.save}:{}),
  ...(said.growth?{growth:{expandFt:said.growth.expandFt,maximumRadiusFt:said.growth.maximumRadiusFt??radiusFt+said.growth.expandFt*(seconds/6-1),frequency:said.growth.again?'each-action':'once-per-round'}}:{}),
  ...(said.opposes?{opposes:said.opposes}:{}),immunities:immunities.filter(t=>traits.includes(t)),spell:stamp(spell),
  source:{id:source.id,name:source.name,path:carrier?'system.rules.'+index:'system.description.value',fingerprint:stamp(source),rule:stamp(aura??html)},
  effect:{id:child.id,name:child.name,fingerprint:stamp(child),rule:child.system.rules.indexOf(rule)},ranks};
}
