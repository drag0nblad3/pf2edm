// An activation whose linked Foundry effect gives its user, one ally or every
// ally nearby a timed benefit. The shared linked-effect reader checks each
// number against the text; this file reads who gets it and until when.
import type {EffectDefinition,Json} from '../src/lib/rules/core/contracts';
import {literalModifier} from './literal-passive-rules.mjs';
import {readLinkedEffect,saysMechanics,type LinkedSource} from './entry-linked-effect';

type Recipients={readonly to:'self'}|{readonly to:'ally';readonly rangeFt:number}|{readonly to:'allies';readonly areaFt:number;readonly self:boolean;readonly sense?:'see'|'hear'};
const feet='(?:an? )?(?:@Template\\[[^\\]]*distance:(\\d+)[^\\]]*\\](?:\\{[^}]*\\})?|(\\d+) feet)',who="(?:all )?(?:your |of your )?(?:allies|allied creatures)";
const everyone=new RegExp('\\b(you and )?(?:to )?'+who+'(?: who can (?:see|hear)[^,.]*?)?,? (?:with)?in '+feet+'(?: of you)?(?: who can (see|hear)[^,.]*?(?= (?:gains?|receives?)\\b|[,.]))?','i');
const chosen=new RegExp('\\bchoose an? (?:willing )?(?:ally|creature)(?: you can see)? within '+feet,'i');
const senses=/\b(?:all )?allies who can (hear|see)\b/i;
/** Who benefits, and the same text addressed to that creature. */
function recipients(text:string):{who:Recipients;text:string}|undefined{
 const all=everyone.exec(text),one=chosen.exec(text);
 if(all&&one)return;
 if(one)return {who:{to:'ally',rangeFt:Number(one[1]??one[2])},text:text.replace(chosen,' ').replace(/\b(?:the|your) ally(?:'s)?\b|\bthem\b|\bthey\b/gi,'you')};
 if(!all)return /\b(?:allies|ally|companion|creature|target)\b/i.test(text)?undefined:{who:{to:'self'},text};
 const sense=(all[4]??senses.exec(text)?.[1])?.toLowerCase() as 'see'|'hear'|undefined;
 return {who:{to:'allies',areaFt:Number(all[2]??all[3]),self:!!all[1],...(sense?{sense}:{})},text:text.replace(everyone,' you ').replace(senses,' ').replace(/\bwithin the area\b/gi,' ')};
}
const next=/\b(?:and )?(?:until|before) the (start|beginning|end) of your next turn\b/i;
const saves=['fortitude','reflex','will'];
export type BenefitGrant=Readonly<Record<string,Json>>;
function grantsOf({predicate,...rule}:Readonly<Record<string,unknown>>):BenefitGrant[]|undefined{
 const {key,value,type}=rule;
 if(typeof value!=='number')return;
 if(key==='Resistance')return predicate===undefined?[type].flat().map(t=>({kind:'damage-defense',defense:'resistance',damageType:String(t),value})):undefined;
 if(key==='TempHP')return predicate===undefined&&rule.events===undefined?[{kind:'temporary-hp',value}]:undefined;
 if(key!=='FlatModifier')return;
 const kind=type===undefined||type==='untyped'?'untyped':type;
 if(kind!=='status'&&kind!=='circumstance'&&!(kind==='untyped'&&value<0&&rule.selector==='all-speeds'))return;
 const {slug:_,critical:__,...own}=rule,selectors:readonly string[]|undefined=kind==='untyped'?['all-speeds']:literalModifier({...own,selector:[own.selector].flat().map(s=>s==='attack-roll'?'attack':s==='land-speed'?'land-speed':s)},undefined,['attack','damage'])?.selectors;
 if(!selectors)return;
 if(predicate===undefined)return [{kind:'modifier',selectors:[...selectors],type:kind,value}];
 const list=Array.isArray(predicate)&&predicate.length===1?predicate[0] as unknown:predicate,options=[list&&typeof list==='object'&&'or' in list?list.or:list].flat(),traits=options.map(o=>/^item:trait:([a-z-]+)$/.exec(String(o))?.[1]);
 return traits.includes(undefined)||!selectors.every(s=>saves.includes(s))?undefined:[{kind:'modifier',selectors:[...selectors],type:kind,value,traits:traits as string[]}];
}
/** The whole benefit, or why it stays text. */
export function linkedBenefit(item:LinkedSource,effect:LinkedSource,said:string):{effect:EffectDefinition;unplayed:readonly string[]}|{refused:string}{
 const found=recipients(said.replace(/\bArmor Class\b/g,'AC').replace(/[’‘]/g,"'"));
 if(!found)return {refused:'who benefits'};
 const until=next.exec(found.text)?.[1].toLowerCase(),text=until?found.text.replace(next,' for 1 round'):found.text;
 // A bonus against fear that Foundry files under an item type.
 const rules=(effect.system.rules??[]).map((r:{predicate?:unknown})=>r.predicate?{...r,predicate:JSON.parse(JSON.stringify(r.predicate).replace('item:type:fear','item:trait:fear'))}:r);
 const read=readLinkedEffect(item,{...effect,system:{...effect.system,rules,...(until?{duration:{value:1,unit:'rounds',sustained:false}}:{})}},text);
 if('refused' in read)return read;
 const grants=read.effect.rules.map(r=>grantsOf(r)),odd=grants.indexOf(undefined);
 if(odd>=0)return {refused:'no live grant: '+JSON.stringify(read.effect.rules[odd])};
 return {effect:{id:'benefit',type:'item.timed-benefit',data:{recipients:{...found.who} as Json,...(until==='end'?{until:'end-of-next-turn'}:{seconds:read.effect.seconds}),grants:grants.flat() as Json}},unplayed:read.unplayed??[]};
}
export {saysMechanics};
