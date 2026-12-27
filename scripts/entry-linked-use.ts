// An activation whose linked Foundry effect gives its user, or the allies
// nearby, a timed benefit. The shared linked-effect reader checks each number
// against the text; this file reads who gets it and until when.
import type {EffectDefinition,Json} from '../src/lib/rules/core/contracts';
import {validCompiledDefense} from '../src/lib/rules/effects/compiledDamageDefenses';
import {grantsOf,type SpellGrant} from './entry-spell-effect';
import {linkedGrants,readLinkedEffect,type LinkedSource} from './entry-linked-effect';

type Recipients={readonly to:'self'}|{readonly to:'allies';readonly areaFt:number;readonly self:boolean;readonly sense?:'see'|'hear'};
type Rule=Readonly<Record<string,unknown>>;
type Read={readonly effects:EffectDefinition[];readonly unplayed:string[]};
const feet='(?:an? )?(?:@Template\\[[^\\]]*distance:(\\d+)[^\\]]*\\](?:\\{[^}]*\\})?|(\\d+) feet)';
const everyone=new RegExp('\\b(you and )?(?:to )?(?:all )?(?:your |of your )?(?:allies|allied creatures),? (?:with)?in '+feet+'(?: of you)?(?: who can (see|hear)[^,.]*?(?= (?:gains?|receives?)\\b|[,.]))?','i');
const senses=/\b(?:all )?allies who can (hear|see)\b/i,others=/\b(?:allies|ally|allied|companion|creatures?|target|mount|familiar)\b/i;
/** Who benefits, and the same text addressed to one of them. */
function recipients(text:string):{who:Recipients;text:string}|undefined{
 const all=everyone.exec(text);
 if(!all)return others.test(text)?undefined:{who:{to:'self'},text};
 const sense=(all[4]??senses.exec(text)?.[1])?.toLowerCase() as 'see'|'hear'|undefined,rest=text.replace(everyone,' you ').replace(senses,' ');
 return others.test(rest)?undefined:{who:{to:'allies',areaFt:Number(all[2]??all[3]),self:!!all[1],...(sense?{sense}:{})},text:rest};
}
const next=/\b(?:and )?(?:until|before) the (start|beginning|end) of your next turn\b/i;
/** What only shows: a light the item sheds, and how the look of it ends. */
const glow=/\b(?:sheds?|emits?|casts?)\b[^.]*\blight\b/i,ending=/^(?!.*\byou\b).*\b(?:crumbles?|fades?|vanish(?:es)?|disappears?)\b[^.]*\bwhen [^.]*\b(?:the duration ends|are depleted)\b/i;
function modifiers(rule:Rule):SpellGrant[]|undefined{
 const {key,selector,type,value,predicate}=rule;
 // A Speed penalty has no type of its own.
 if(key==='FlatModifier'&&selector==='all-speeds'&&type===undefined&&predicate===undefined&&typeof value==='number'&&value<0)return [{kind:'modifier',selectors:['all-speeds'],type:'untyped',value}];
 return grantsOf(rule);
}
/** Without a live owner, a resistance is left out and listed: nobody gets it for free. */
const played=(g:SpellGrant)=>g.kind!=='damage-defense'||validCompiledDefense({...g,id:'rule'});
/** The whole benefit, or why it stays text. */
export function linkedUse(item:LinkedSource,effect:LinkedSource,said:string):Read|{refused:string}{
 const lights=(effect.system.rules??[]).some((r:Rule)=>r.key==='TokenLight'),unplayed:string[]=[];
 const text=said.replace(/\bArmor Class\b/g,'AC').replace(/\bthe armor\b/gi,'it').replace(/[’‘]/g,"'").split(/(?<=\.)\s+/).filter(line=>{
  if(ending.test(line))return false;
  if(!lights||!glow.test(line))return true;
  unplayed.push(line);return false;
 }).join(' ');
 // A bonus against fear that Foundry files under an item type.
 const rules=(effect.system.rules??[]).filter((r:Rule)=>r.key!=='TokenLight').map((r:Rule)=>r.predicate?{...r,predicate:JSON.parse(JSON.stringify(r.predicate).replaceAll('item:type:fear','item:trait:fear'))}:r);
 const own={...effect,system:{...effect.system,rules}},found=recipients(text);
 if(!found)return {refused:'who benefits'};
 if(found.who.to==='self'){
  const dose=linkedGrants(item,own,text);
  if(!('refused' in dose))return {effects:[{id:'grant',type:'item.timed-effect',data:{target:'wearer',seconds:dose.seconds,grants:dose.grants}}],unplayed};
 }
 const until=next.exec(found.text)?.[1].toLowerCase();
 const read=readLinkedEffect(item,until?{...own,system:{...own.system,duration:{value:1,unit:'rounds',sustained:false}}}:own,until?found.text.replace(next,' for 1 round'):found.text);
 if('refused' in read)return read;
 const grants=read.effect.rules.map(modifiers),odd=grants.indexOf(undefined);
 if(odd>=0)return {refused:'no live grant: '+JSON.stringify(read.effect.rules[odd])};
 const all=grants.flat() as SpellGrant[],live=all.filter(played);
 if(!live.length)return {refused:'no live grant'};
 return {effects:[{id:'benefit',type:'item.timed-benefit',data:{target:found.who.to==='self'?'wearer':'allies',recipients:{...found.who},...(until==='end'?{until:'end-of-next-turn'}:{seconds:read.effect.seconds}),grants:live as Json}}],
  unplayed:[...unplayed,...read.unplayed??[],...all.filter(g=>!played(g)).map(g=>g.defense+' '+g.value+' to '+String(g.damageType).replace(/-damage$/,'').replaceAll('-',' ')+' damage')]};
}
