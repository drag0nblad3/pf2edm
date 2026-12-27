// Closed grammar for what a worn or carried item does when its owner activates
// it. Every Activate block is read whole: its cost, traits, Frequency, Trigger,
// Requirements and each sentence of its Effect, or the block stays as text.
import {parseActivation} from './entry-activation-grammar.mjs';
import {saysMechanics} from './entry-linked-effect.ts';
const time='([1-9][0-9]*) (minute|hour)s?',units={minute:60,hour:3600},span=(n,unit)=>Number(n)*units[unit];
/** Traits an activation may add to those a consumable prints. */
const itemTraits=['air','arcane','aura','cold','detection','divine','earth','electricity','emotion','fear','fire','force','healing','illusion','light','linguistic','mental','occult','olfactory','plant','polymorph','poison','primal','sonic','teleportation','visual','vitality','void','water','wood'];
const frequencies={'once per day':'day','once per hour':'PT1H','once per minute':'PT1M','once every 10 minutes':'PT10M','any number of times per day':undefined};
/** Words before the effect that only describe it. None may set a condition. */
const lead="(?:[a-z][a-z', -]*?(?:,| and) )?",hedge=/\b(?:if|unless|when|while|until|instead|except|but|only|can't|cannot|must)\b/;
const spell='\\{\\{([^}]+)\\}\\}',rank='(?:an? |a )?(?:([1-9])(?:st|nd|rd|th)-rank )?';
const casting=(match,on,more={})=>({effects:[{id:'spell',type:'item.spell',data:{spell:match[2],...(match[1]?{rank:Number(match[1])}:{}),on,...more}}]});
const hood='until you pull the hood back down, whichever comes first';
const timed=(seconds,...grants)=>({effects:[{id:'grant',type:'item.timed-effect',data:{target:'wearer',seconds,grants}}]});
/** An item's cast in any of the usual wordings. The DC, attack modifier and
 * rank are taken out wherever the sentence prints them; what is left must be
 * who casts what, on whom, and nothing else. */
const caster="(?:(?:you|it|the [a-z' -]+?) casts?|(?:to|and|it to) cast|casting)",cast=new RegExp(`^(?:[a-z][a-z', -]*?,? )?${caster} (?:an? |the )?(?:([1-9]|10)(?:st|nd|rd|th)[- ]rank )?\\{\\{([^}]+)\\}\\}(?:(?: focus| bard| arcane| divine| occult| primal)? spell| cantrip)?( (?:up)?on (?:you|yourself))?$`,'i');
const choosing=/\b(?:if|unless|when|while|until|instead|except|but|only|can't|cannot|must|or|either|choose|choice|roll|for)\b/i;
function readCast(line){
 const found={};let twice=false;
 const take=(text,pattern,key)=>text.replace(pattern,(_,n)=>{twice||=found[key]!==undefined;found[key]=Number(n);return ' ';});
 let rest=line.replace(/@check\[[a-z]+\|[^\]]*?\bdc:(\d+)[^\]]*\](?:\{[^}]*\})?/gi,'dc $1');
 rest=take(rest,/(?:\bwith )?(?:\ban? )?(?:spell )?\bdc (?:of )?(\d+)(?: sav(?:e|ing throw))?/gi,'dc');
 rest=take(rest,/\bwith an? spell attack (?:modifier|roll|bonus) of \+(\d+)/gi,'attack');
 rest=take(rest,/,? ?\b(?:heightened to|at) (\d+)(?:st|nd|rd|th)[- ]rank/gi,'rank');
 rest=take(rest,/\bas an? (\d+)(?:st|nd|rd|th)[- ]rank (?:arcane |divine |occult |primal )?spell/gi,'rank');
 rest=rest.replace(/\bwhile gesturing with the [a-z' ]+?(?= and cast\b)|\b(?:to your specifications|centered on you)\b/gi,' ').replace(/\(\W*\)/g,' ').replace(/\s+/g,' ').replace(/[ ,]+$/,'');
 const m=cast.exec(rest),rank=m?.[1]?Number(m[1]):found.rank;
 if(!m||twice||m[1]&&found.rank!==undefined||choosing.test(rest.slice(0,rest.indexOf('{{'))))return;
 return {effects:[{id:'spell',type:'item.spell',data:{spell:m[2],...(rank?{rank}:{}),on:m[3]?'wearer':'choice',...(found.dc?{dc:found.dc}:{}),...(found.attack?{attack:found.attack}:{})}}]};
}
/** Rows that start an effect. */
const rows=[
 ["you can soothe the wounds of a willing, living, adjacent creature, restoring @damage\\[\\(([1-9][0-9]*d(?:4|6|8|10|12)(?:\\+[1-9][0-9]*)?)\\)\\[vitality,healing\\]\\|shortlabel:true\\] hit points to that creature",
  ([,formula])=>({effects:[{id:'heal',type:'item.heal',data:{target:'adjacent-willing',formula}}]})],
 [`you can breathe underwater for ${time}`,([,n,unit])=>timed(span(n,unit),{kind:'spell-effect',spell:'water-breathing',rank:2})],
 [`(?:[a-z][a-z ]*, )?you gain darkvision for ${time}`,([,n,unit])=>timed(span(n,unit),{kind:'sense',sense:'darkvision'})],
 [`(?:[a-z][a-z ]*, )?you gain an? \\+([1-9][0-9]*)-foot status bonus to (?:your )?speed for ${time}`,([,feet,n,unit])=>timed(span(n,unit),{kind:'speed-modifier',type:'status',value:Number(feet)})],
 [`${lead}granting you a fly speed of ([1-9][0-9]*) feet for ${time}`,([,feet,n,unit])=>timed(span(n,unit),{kind:'speed',movement:'fly',feet:Number(feet)})],
 [`you gain an? \\+([1-9]) item bonus to (stealth) checks and an? \\+([1-9][0-9]*)-foot item bonus to your speed for ${time}`,
  ([,value,skill,feet,n,unit])=>timed(span(n,unit),{kind:'skill-modifier',type:'item',value:Number(value),skill:skill.toLowerCase()},{kind:'speed-modifier',type:'item',value:Number(feet)})],
 ["you fill a creature you touch with [a-z ]+, granting it an? \\+([1-9]) status bonus to attack rolls, perception checks, saving throws, and skill checks for 1 minute",
  ([,value])=>({effects:[{id:'bonus',type:'item.check-bonus',data:{target:'touched',seconds:60,type:'status',value:Number(value),checks:['attack','perception','save','skill']}}]})],
 ['you gain an? \\+([1-9]) circumstance bonus to ac against the triggering attack',([,value])=>({effects:[{id:'defend',type:'reaction.check-modifier',data:{selector:'ac',type:'circumstance',value:Number(value),scope:'triggering-check'}}]})],
 ['on a successful feint, the target is dazzled for 1 round',()=>({effects:[{id:'feint',type:'item.feint',data:{condition:'dazzled',rounds:1}}]})],
 [`you become concealed for ${time}, but you can't use this concealment to hide or sneak`,([,n,unit])=>timed(span(n,unit),{kind:'concealed',hide:false})],
 [`for the next ${time}, you aren't off-guard to melee attacks from creatures flanking you`,([,n,unit])=>timed(span(n,unit),{kind:'unflanked'})],
 ['you regain @damage\\[\\(([1-9][0-9]*d(?:4|6|8|10|12)(?:\\+[1-9][0-9]*)?)\\)\\[healing\\]\\] hit points',([,formula])=>({effects:[{id:'restore',type:'item.restore',data:{target:'wearer',formula,eases:[]}}]})],
 // "You raise the staff and choose an ally within 10 feet. ... granting them ..."
 ['a [a-z-]+ plane of force appears like a shield near the ally, granting them an? \\+([1-9]) circumstance bonus to ac until the start of your next turn',([,value])=>({effects:[{id:'benefit',type:'item.timed-benefit',data:{target:'ally',recipients:{to:'ally',rangeFt:10},until:'start-of-next-turn',grants:[{kind:'modifier',selectors:['ac'],type:'circumstance',value:Number(value)}]}}]})],
 // Spells the item casts, or whose effects it gives.
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)?`,m=>casting(m,'choice')],
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)? on (?:you|yourself)`,m=>casting(m,'wearer')],
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)? (?:with a dc of |\\(dc )([1-9][0-9])\\)?`,m=>casting(m,'choice',{dc:Number(m[3])})],
 [`${lead}(?:you|the [a-z]+|it) casts? ${rank}${spell}(?: spell)? with a spell attack modifier of \\+([1-9][0-9]*)`,m=>casting(m,'choice',{attack:Number(m[3])})],
 [`${lead}(?:you )?gain the effects of ${rank}${spell}(?: spell)?`,m=>casting(m,'wearer')],
 [`${lead}(?:you )?gain the effects of ${rank}${spell}(?: spell)? for ${time}`,m=>casting(m,'wearer',{seconds:span(m[3],m[4])})],
 [`${lead}(?:you )?gain the effects of ${rank}${spell}(?: spell)?, with the spell's normal duration or ${hood}`,m=>({...casting(m,'wearer'),unplayed:['The wearer can end it early by pulling the hood back down.']})],
 [`${lead}gain the benefits of ${rank}${spell} for ${time} or ${hood}`,m=>({...casting(m,'wearer',{seconds:span(m[3],m[4])}),unplayed:['The wearer can end it early by pulling the hood back down.']})],
 [`the wayfinder is targeted by ${rank}${spell} spell`,m=>casting(m,'wearer')],
 [`${lead}with the effects of ${rank}${spell} spell \\(@check\\[perception\\|dc:([1-9][0-9])\\]\\)`,m=>casting(m,'choice',{dc:Number(m[3])})],
].map(([source,build])=>[new RegExp('^'+source+'$','i'),build]);
/** Sentences that confirm or complete the effect before them. */
const riders=[
 ["this is a healing vitality effect|you can't harm undead with this healing",e=>e.type==='item.heal'],
 ['during this time, you have a swim speed equal to your land speed',e=>e.type==='item.timed-effect'&&!!e.data.grants.push({kind:'speed',movement:'swim',feet:'land-speed'})],
 ['the status bonus is doubled for saving throws made against fear effects',e=>e.type==='item.check-bonus'&&(e.data.againstFear=2*e.data.value)],
 ['(?:the spell|its) dc is ([1-9][0-9])',(e,[,dc])=>e.type==='item.spell'&&e.data.dc===undefined&&!!(e.data.dc=Number(dc))],
 ['if you have the clumsy, drained, enfeebled, or stupefied condition, the value of each of these conditions is reduced by 1',e=>e.type==='item.restore'&&!!(e.data.eases=['Clumsy','Drained','Enfeebled','Stupefied'])],
 // The bonus sits on one ally at a time.
 ['if you use this action again, any creature you previously granted this bonus to loses it',e=>e.type==='item.timed-benefit'&&e.data.recipients.to==='ally'&&!!(e.data.replaces=true)],
 // A miss is exactly what a failed attack is.
 ['if this would cause the attack to be a failure, the attack misses you',e=>e.type==='reaction.check-modifier'],
].map(([source,apply])=>[new RegExp('^(?:'+source+')$','i'),apply]);
/** Sentences with no mechanics of their own. */
const flavor=/^(?:the [a-z ]+aeon stone (?:draws you slightly out of sync with the flow of time, causing you to flicker in and out of existence|pulls you from the flow of time completely, placing you in temporary stasis while you heal, then returning you to reality at the moment you left)|you wave the [a-z]+ around your head to create illusory distortions around you, making it difficult for opponents to judge your true position|you raise the staff and choose an ally within 10 feet|the bracers send the missile off-course|as you feint, the glamorous buckler sparkles mightily|you cinch the harness to prepare for mischief|you readjust your cloak, straightening the collar and brushing out any wrinkles)$/i;
/** Sentences about what no fight calls for. They stay listed as not played. */
const asides=/^(?:the resonant power grants you an? \+[1-4] circumstance bonus to initiative rolls|if this casting is directed toward the sail of a vessel, it instead fills it with swirling air|the vessel gains an? \+[0-9]+-foot circumstance bonus to its speed for [0-9]+ hours|if you so choose, the disguise obscures any aeon stones orbiting your head, rendering them invisible until the activation ends|this spell affects troops and swarms as if they were a single creature)$/i;
const tidy=s=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,'');
const marked=html=>html.replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]*)\](?:\{[^}]*\})?/g,'{{$1}}');
const sentences=text=>text.split(/(?<=\.)\s+/).map(tidy).filter(Boolean);

function readEffect(text){
 let out;
 for(const line of sentences(text)){
  if(flavor.test(line))continue;
  if(out&&asides.test(line)){out.unplayed=[...out.unplayed??[],line+'.'];continue;}
  if(out){
   const rider=riders.find(([p])=>p.test(line));
   if(!rider||!rider[1](out.effects[0],rider[0].exec(line)))return;
   continue;
  }
  const row=rows.find(([p])=>p.test(line));
  if(row&&hedge.test(line.toLowerCase().slice(0,/\{\{|you gain|granting/i.exec(line)?.index??0)))return;
  out=row?row[1](row[0].exec(line)):readCast(line);
  // Words before the cast that only set the scene.
  if(!out&&!line.includes('{{')&&!choosing.test(line)&&!saysMechanics(line.replace(/\b(?:your|the) armor\b/gi,'')))continue;
  if(!out)return;
 }
 return out;
}
/** "[one-action] or more": the text prints what each number of actions does,
 * and all of them share one Frequency. Each number becomes an activation in the
 * words of the save reader. Anything the text says beyond this shape refuses it. */
const byCount=new RegExp('^<p><strong>Activate</strong> ?<span class="action-glyph">A</span> or more \\(Interact\\)</p>(<p><strong>Frequency</strong> [^<]+</p>)<p><strong>Effect</strong> [^<.]* slams into one foe that you can see within ([1-9][0-9]*) feet\\. The number of actions you spend to Activate this Item \\(from 1 to 3\\) determines the intensity of the force\\.</p>'+
 '<p>The blow deals ([1-9])d([0-9]+) ([a-z]+) damage per action spent and pushes the target ([1-9][0-9]*) feet per action spent\\. The target must attempt a (@Check\\[[^\\]]+\\]) save\\.</p>'+
 '(?:<p>When you activate the [a-z]+ using 3 actions, you can disperse the force into [^<.]*, targeting all creatures in a (@Template\\[[^\\]]+\\]) instead of one target within \\2 feet\\.</p>)?'+
 '((?:<p><span class="action-glyph">[123]</span> @Damage\\[[^\\]]+\\]\\] damage</p>){3})'+
 '<p><strong>Critical Success</strong> The target is unaffected\\.</p><p><strong>Success</strong> The target takes half damage and is pushed half the distance\\.</p><p><strong>Failure</strong> The target takes full damage and is pushed the full distance\\.</p><p><strong>Critical Failure</strong> The target takes double damage and is pushed twice the distance\\.</p>$');
function eachCount(block){
 const m=byCount.exec(block.replace(/<hr \/>/g,'').replace(/>\s+</g,'><').trim());
 if(!m)return [{block}];
 const [,frequency,range,dice,die,type,feet,check,cone,printed]=m,damage=n=>`@Damage[${n*Number(dice)}d${die}[${type}]]`;
 if(printed!==[1,2,3].map(n=>`<p><span class="action-glyph">${n}</span> ${damage(n)} damage</p>`).join(''))return [{block}];
 // Half a distance is rounded down to whole squares.
 const pushed=far=>{const squares=5*Math.floor(far/5);return squares?` and is pushed ${squares} feet`:'';};
 const one=(n,name,lead)=>({shared:'activate',block:`<p><strong>Activate—${name}</strong> <span class="action-glyph">${n}</span> Interact</p>${frequency}<p><strong>Effect</strong> ${lead}</p>`+
  `<p><strong>Critical Success</strong> The target is unaffected.</p><p><strong>Success</strong> The target takes half damage${pushed(n*feet/2)}.</p><p><strong>Failure</strong> The target takes full damage${pushed(n*feet)}.</p><p><strong>Critical Failure</strong> The target takes double damage${pushed(2*n*feet)}.</p>`});
 return [...[1,2,3].map(n=>one(n,n+(n===1?' action':' actions'),`You target a creature within ${range} feet, dealing ${damage(n)} damage with a ${check} save.`)),
  ...(cone?[one(3,'3 actions, cone',`Each creature in a ${cone} takes ${damage(3)} damage and must attempt a ${check} save.`)]:[])];
}
/** @typedef {{name:string,kind:'action'|'reaction'|'free',amount:number,traits:string[],per?:string,shared?:string,trigger?:string,requirements?:string,effects:any[],unplayed:string[]}} ItemUse */
/** @param {string} html @param {(html:string)=>string} plain
 * @param {(block:string,text:string)=>{effects:any[],unplayed:string[]}|undefined} [linked] reads a block that links an effect item
 * @param {(name:string,html:string,cost:{amount:number,traits:string[]})=>{effects:any[]}|undefined} [saves] reads an Effect, with any results by degree, that is one saving throw
 * @returns {ItemUse[]} */
export function parseUses(html,plain,linked,saves){
 const [passive,...blocks]=marked(html).split(/(?=<p>\s*<strong>\s*Activat)/),uses=[];
 for(const {block,shared} of blocks.flatMap(eachCount)){
  const head=/^<p>\s*<strong>\s*Activate(?:[—–-]([^<]*))?\s*<\/strong>([\s\S]*?)<\/p>/.exec(block);
  if(!head)continue;
  const parts=new Map();let rest=block.slice(head[0].length).replace(/<table[\s\S]*?<\/table>/g,'').replace(/<p>\s*<strong>\s*Craft Requirements\s*<\/strong>[\s\S]*$/,'').replace(/<p>\s*@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\]\s*<\/p>/g,'');
  const labelled=[...rest.matchAll(/<strong>\s*([A-Z][A-Za-z ]*?)\s*<\/strong>/g)],ends=labelled.findIndex(m=>m[1]==='Effect')+1;
  // Results by degree belong to the Effect they follow.
  const byDegree=ends>0&&ends<labelled.length&&labelled.slice(ends).every(m=>/^(?:Critical )?(?:Success|Failure)$/.test(m[1])),labels=byDegree?labelled.slice(0,ends):labelled;
  labels.forEach((m,i)=>parts.set(m[1],plain(rest.slice(m.index+m[0].length,labels[i+1]?.index))));
  if(plain(rest.slice(0,labels[0]?.index))||[...parts.keys()].some(k=>!['Frequency','Trigger','Requirements','Effect'].includes(k))||parts.size!==labels.length||!parts.get('Effect'))continue;
  const cost=parseActivation(plain(head[2]).replace(/^([123]|[adt])$/i,'$1 ()'),itemTraits),often=parts.get('Frequency'),line=often&&often.toLowerCase().replace(/[.;]$/,'');
  if(!cost||line!==undefined&&!Object.hasOwn(frequencies,line))continue;
  const found=byDegree?undefined:readEffect(parts.get('Effect'))??(cost.kind==='action'?linked?.(block,parts.get('Effect')):undefined),name=tidy(head[1]??'Activate');
  const save=!found&&cost.kind==='action'&&/@Check\[(?:fortitude|reflex|will)\b/.test(rest)?saves?.(name,rest.slice(labels.at(-1).index+labels.at(-1)[0].length),cost):undefined;
  if(found??save)uses.push({name,...cost,...(line&&frequencies[line]?{per:frequencies[line]}:{}),...(shared?{shared}:{}),trigger:parts.get('Trigger'),requirements:parts.get('Requirements'),effects:(found??save).effects,unplayed:found?.unplayed??[]});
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
