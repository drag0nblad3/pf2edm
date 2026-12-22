// Closed grammar for what a worn or carried item does when its owner activates
// it. Every Activate block is read whole: its cost, traits, Frequency, Trigger,
// Requirements and each sentence of its Effect, or the block stays as text.
import {parseActivation} from './entry-activation-grammar.mjs';
import {doseEffects} from './entry-dose-grammar.mjs';
const time='([1-9][0-9]*) (minute|hour)s?',units={minute:60,hour:3600},span=(n,unit)=>Number(n)*units[unit];
/** Traits an activation may add to those a consumable prints. */
const itemTraits=['air','mental','primal'];
const frequencies={'once per day':'day','once every 10 minutes':'PT10M','any number of times per day':undefined};
/** Words before the effect that only describe it. None may set a condition. */
const lead="(?:[a-z][a-z', -]*?(?:,| and) )?",hedge=/\b(?:if|unless|when|while|until|instead|except|but|only|can't|cannot|must)\b/;
const spell='\\{\\{([^}]+)\\}\\}',rank='(?:an? |a )?(?:([1-9])(?:st|nd|rd|th)-rank )?';
const casting=(match,on,more={})=>({effects:[{id:'spell',type:'item.spell',data:{spell:match[2],...(match[1]?{rank:Number(match[1])}:{}),on,...more}}]});
const hood='until you pull the hood back down, whichever comes first';
const timed=(seconds,...grants)=>({effects:[{id:'grant',type:'item.timed-effect',data:{target:'wearer',seconds,grants}}]});
/** Rows that start an effect. */
const rows=[
 ["you can soothe the wounds of a willing, living, adjacent creature, restoring @damage\\[\\(([1-9][0-9]*d(?:4|6|8|10|12)(?:\\+[1-9][0-9]*)?)\\)\\[vitality,healing\\]\\|shortlabel:true\\] hit points to that creature",
  ([,formula])=>({effects:[{id:'heal',type:'item.heal',data:{target:'adjacent-willing',formula}}]})],
 [`you can breathe underwater for ${time}`,([,n,unit])=>timed(span(n,unit),{kind:'spell-effect',spell:'water-breathing',rank:2})],
 [`${lead}granting you a fly speed of ([1-9][0-9]*) feet for ${time}`,([,feet,n,unit])=>timed(span(n,unit),{kind:'speed',movement:'fly',feet:Number(feet)})],
 [`you gain an? \\+([1-9]) item bonus to (stealth) checks and an? \\+([1-9][0-9]*)-foot item bonus to your speed for ${time}`,
  ([,value,skill,feet,n,unit])=>timed(span(n,unit),{kind:'skill-modifier',type:'item',value:Number(value),skill:skill.toLowerCase()},{kind:'speed-modifier',type:'item',value:Number(feet)})],
 ["you fill a creature you touch with [a-z ]+, granting it an? \\+([1-9]) status bonus to attack rolls, perception checks, saving throws, and skill checks for 1 minute",
  ([,value])=>({effects:[{id:'bonus',type:'item.check-bonus',data:{target:'touched',seconds:60,type:'status',value:Number(value),checks:['attack','perception','save','skill']}}]})],
 ['you gain an? \\+([1-9]) circumstance bonus to ac against the triggering attack',([,value])=>({effects:[{id:'defend',type:'reaction.check-modifier',data:{selector:'ac',type:'circumstance',value:Number(value),scope:'triggering-check'}}]})],
 ['on a successful feint, the target is dazzled for 1 round',()=>({effects:[{id:'feint',type:'item.feint',data:{condition:'dazzled',rounds:1}}]})],
 // Spells the item casts, or whose effects it gives.
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)?`,m=>casting(m,'choice')],
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)? on (?:you|yourself)`,m=>casting(m,'wearer')],
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)? (?:with a dc of |\\(dc )([1-9][0-9])\\)?`,m=>casting(m,'choice',{dc:Number(m[3])})],
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)? with a spell attack modifier of \\+([1-9][0-9]*)`,m=>casting(m,'choice',{attack:Number(m[3])})],
 [`${lead}(?:you )?gain the effects of ${rank}${spell}(?: spell)?`,m=>casting(m,'wearer')],
 [`${lead}(?:you )?gain the effects of ${rank}${spell}(?: spell)? for ${time}`,m=>casting(m,'wearer',{seconds:span(m[3],m[4])})],
 [`${lead}(?:you )?gain the effects of ${rank}${spell}(?: spell)?, with the spell's normal duration or ${hood}`,m=>({...casting(m,'wearer'),unplayed:['The wearer can end it early by pulling the hood back down.']})],
 [`the wayfinder is targeted by ${rank}${spell} spell`,m=>casting(m,'wearer')],
 [`${lead}with the effects of ${rank}${spell} spell \\(@check\\[perception\\|dc:([1-9][0-9])\\]\\)`,m=>casting(m,'choice',{dc:Number(m[3])})],
].map(([source,build])=>[new RegExp('^'+source+'$','i'),build]);
/** Sentences that confirm or complete the effect before them. */
const riders=[
 ["this is a healing vitality effect|you can't harm undead with this healing",e=>e.type==='item.heal'],
 ['during this time, you have a swim speed equal to your land speed',e=>e.type==='item.timed-effect'&&!!e.data.grants.push({kind:'speed',movement:'swim',feet:'land-speed'})],
 ['the status bonus is doubled for saving throws made against fear effects',e=>e.type==='item.check-bonus'&&(e.data.againstFear=2*e.data.value)],
 // A miss is exactly what a failed attack is.
 ['if this would cause the attack to be a failure, the attack misses you',e=>e.type==='reaction.check-modifier'],
].map(([source,apply])=>[new RegExp('^(?:'+source+')$','i'),apply]);
/** Sentences with no mechanics of their own. */
const flavor=/^(?:the bracers send the missile off-course|as you feint, the glamorous buckler sparkles mightily|you cinch the harness to prepare for mischief|you readjust your cloak, straightening the collar and brushing out any wrinkles)$/i;
const tidy=s=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,'');
const marked=html=>html.replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]*)\]/g,'{{$1}}');
const sentences=text=>text.split(/(?<=\.)\s+/).map(tidy).filter(Boolean);

function readEffect(text){
 let out;
 for(const line of sentences(text)){
  if(flavor.test(line))continue;
  if(out){
   const rider=riders.find(([p])=>p.test(line));
   if(!rider||!rider[1](out.effects[0]))return;
   continue;
  }
  const row=rows.find(([p])=>p.test(line)),dose=row?undefined:doseEffects(line.toLowerCase().replace(/^[a-z][a-z ]*, (?=you gain )/,'').replace(/(\+[0-9]+)-foot/,'$1 foot').replace('bonus to speed','bonus to your speed'));
  if(row){
   out=row[1](row[0].exec(line));
   if(hedge.test(line.toLowerCase().slice(0,/\{\{|you gain|granting/i.exec(line)?.index??0)))return;
  }else if(dose?.length===1&&dose[0].type==='item.timed-effect'&&dose[0].data.grants.every(g=>['sense','speed-modifier'].includes(g.kind)))out={effects:[{...dose[0],id:'grant',data:{...dose[0].data,target:'wearer'}}]};
  else return;
 }
 return out;
}
/** @typedef {{name:string,kind:'action'|'reaction'|'free',amount:number,traits:string[],per?:string,trigger?:string,requirements?:string,effects:any[],unplayed:string[]}} ItemUse */
/** @param {string} html @param {(html:string)=>string} plain @returns {ItemUse[]} */
export function parseUses(html,plain){
 const [passive,...blocks]=marked(html).split(/(?=<p>\s*<strong>\s*Activat)/),uses=[];
 for(const block of blocks){
  const head=/^<p>\s*<strong>\s*Activate(?:[—–-]([^<]*))?\s*<\/strong>([\s\S]*?)<\/p>/.exec(block);
  if(!head)continue;
  const parts=new Map();let rest=block.slice(head[0].length).replace(/<table[\s\S]*?<\/table>/g,'').replace(/<p>\s*@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\]\s*<\/p>/g,'');
  const labels=[...rest.matchAll(/<strong>\s*([A-Z][A-Za-z ]*?)\s*<\/strong>/g)];
  labels.forEach((m,i)=>parts.set(m[1],plain(rest.slice(m.index+m[0].length,labels[i+1]?.index))));
  if(plain(rest.slice(0,labels[0]?.index))||[...parts.keys()].some(k=>!['Frequency','Trigger','Requirements','Effect'].includes(k))||parts.size!==labels.length||!parts.get('Effect'))continue;
  const cost=parseActivation(plain(head[2]),itemTraits),often=parts.get('Frequency'),line=often&&often.toLowerCase().replace(/[.;]$/,'');
  if(!cost||line!==undefined&&!Object.hasOwn(frequencies,line))continue;
  const found=readEffect(parts.get('Effect'));
  if(found)uses.push({name:tidy(head[1]??'Activate'),...cost,...(line&&frequencies[line]?{per:frequencies[line]}:{}),trigger:parts.get('Trigger'),requirements:parts.get('Requirements'),effects:found.effects,unplayed:found.unplayed??[]});
 }
 const cantrip=innateCantrip(plain(passive));
 return cantrip?[cantrip,...uses]:uses;
}
/** "You can cast the guidance cantrip as an occult innate spell." */
function innateCantrip(text){
 for(const line of sentences(text)){
  const m=/^(.*)\b(?:you can|allows? you to|lets you) cast (?:the )?\{\{([^}]+)\}\}(?: cantrip)? as an? (?:innate (arcane|divine|occult|primal) spell|(arcane|divine|occult|primal) innate (?:cantrip|spell))$/i.exec(line);
  if(!m||hedge.test(m[1].toLowerCase().replace(/\bwhile wearing the [a-z]+,/,'')))continue;
  const resonant=/^(?:its|the) resonant power $/i.test(m[1]);
  if(!resonant&&/\bresonant\b/i.test(m[1]))continue;
  return {name:m[2],kind:'action',amount:0,traits:[],effects:[{id:'spell',type:'item.spell',data:{spell:m[2],on:'choice',innate:true,tradition:(m[3]??m[4]).toLowerCase(),...(resonant?{resonant:true}:{})}}],unplayed:[]};
 }
}
