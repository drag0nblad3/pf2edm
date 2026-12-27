// Wands and scrolls hold a spell that their owner casts with their own
// statistics. The whole text is read, or the item stays as text.
import type {EffectDefinition} from '../src/lib/rules/core/contracts';
import {plain,type SourceDoc} from './compile-entries';

/** What the item adds to its spell: persistent damage on a failed save. */
export interface InscriptionRider {readonly on:'failed-save';readonly persistent:{readonly formula:string;readonly type:string}}
export type Inscription={readonly rank:number;readonly spell?:string;readonly rider?:InscriptionRider};
const scroll='Casting a Spell from a scroll requires holding the scroll in one hand and activating it with a Cast a Spell activity using the normal number of actions for that spell. The spell must appear on your spell list. Because you\'re the one Casting the Spell, use your spell attack modifier and spell DC. The spell also gains the appropriate trait for your tradition (arcane, divine, occult, or primal). Any physical costs are provided when a scroll is created, so you don\'t need to provide them when casting from a scroll. If the spell requires a locus, you must have that locus to Cast the Spell from a scroll.';
const note=/\s*Note: To create a scroll or wand of a specific spell, drag the spell from the compendium[^.]*\.$/;
const ordinal='([1-9]|10)(?:st|nd|rd|th)',tidy=(s:string)=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
/** The paragraph a bold label starts. */
const line=(html:string,label:string)=>{const m=new RegExp('<p>\\s*<strong>\\s*'+label+'\\s*</strong>([\\s\\S]*?)</p>').exec(html);return m&&{html:m[1],all:m[0]};};

export function readInscription(d:SourceDoc):Inscription|undefined{
 const {category,uses,usage,level,rules,description,spell}=d.system,html=String(description?.value??'');
 if(d.type!=='consumable'||usage?.value!=='held-in-one-hand'||uses?.max!==1||rules?.length)return;
 if(category==='scroll'){
  const rank=Number(new RegExp('^Scroll of '+ordinal+'-rank Spell$').exec(d.name)?.[1]);
  return uses.autoDestroy===true&&rank&&level?.value===2*rank-1&&tidy(plain(html)).replace(note,'').trim()===scroll?{rank}:undefined;
 }
 if(category!=='wand'||uses.autoDestroy!==false)return;
 const parts=['Activate','Frequency','Effect','Craft Requirements'].map(l=>line(html,l));
 if(parts.some(p=>!p))return;
 const [activate,frequency,effect]=parts.map(p=>tidy(plain(p!.html))),rest=parts.reduce((s,p)=>s.replace(p!.all,()=>''),html);
 // Only a description may stand before the activation, and only the crafting note after it.
 const before=html.slice(0,html.indexOf(parts[0]!.all)),after=tidy(plain(rest.slice(before.length))).replace(note,'').trim();
 if(activate!=='Cast a Spell'||frequency!=='once per day, plus overcharge'||/@(?:Damage|Check|Template|UUID)|<strong>/.test(before)||after&&!note.test(' '+after))return;
 if(!spell){
  const rank=Number(new RegExp('^Magic Wand \\('+ordinal+'-Rank Spell\\)$').exec(d.name)?.[1]);
  return rank&&level?.value===2*rank+1&&effect==='You Cast the Spell at the indicated rank.'?{rank}:undefined;
 }
 const raw=tidy(parts[2]!.html),said=new RegExp('^You cast @UUID\\[Compendium\\.pf2e\\.spells-srd\\.Item\\.([^\\]]+)\\] at '+ordinal+'-rank\\. (.+)$').exec(raw);
 const rank=Number(said?.[2]);
 if(!said||spell.name!==said[1]||spell.system?.location?.heightenedLevel!==rank)return;
 const burn=/^Each creature that fails its save takes @Damage\[([1-9]\d*d(?:4|6|8|10|12))\[persistent,([a-z]+)\]\] damage\.$/.exec(said[3]);
 return burn?{rank,spell:said[1],rider:{on:'failed-save',persistent:{formula:burn[1],type:burn[2]}}}:undefined;
}
export const inscriptionEffect=(i:Inscription):EffectDefinition['data']=>({rank:i.rank,...(i.spell?{spell:i.spell}:{}),...(i.rider?{rider:{on:i.rider.on,persistent:{...i.rider.persistent}}}:{})});
/** Stated for every wand, and never offered in play. */
export const OVERCHARGE='Overcharging the wand to cast from it a second time in a day.';

/** A deck whose cards each cast one cantrip, with the deck's own statistics. */
export interface SpellCards {readonly cards:number;readonly holds:'one-cantrip'|'each-cantrip';readonly rank:number;readonly dc:number;readonly attack:number}
const deckText=[
 /^Worshippers of Nethys discovered a way to bind cantrips into cards, making them accessible even to non-spellcasters\. The deck contains thick parchment cards, each roughly half the size of a typical playing card\. In precise, no-nonsense script, each card simply states the name of its cantrip\.$/,
 /^This pack contains (\d+) cards(?: of (a single common cantrip) \(such as [\w ]+\)|\u2014one of (each cantrip) in Player Core ?)\.$/,
 /^Activate\u2014Pick a Card 1 or more \(manipulate\)$/,
 /^Effect You envision your desired cantrip, causing its card to rise to the top of the deck, and draw the card\. The deck casts that cantrip as a (\d)st-rank spell, with a DC of (\d+) and a spell attack modifier of \+(\d+)\. The card crumbles into dust as the cantrip takes effect\. This activation takes the same number of actions as the cantrip you chose takes to cast\.$/];
export function readSpellCards(d:SourceDoc):SpellCards|undefined{
 const {uses,usage,rules,description}=d.system;
 if(d.type!=='consumable'||usage?.value!=='held-in-one-hand'||uses?.autoDestroy!==true||rules?.length)return;
 const lines=[...String(description?.value??'').matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m=>tidy(plain(m[1]))),said=lines.length===deckText.length?deckText.map((p,i)=>p.exec(lines[i])):[];
 if(!said.length||said.some(m=>!m))return;
 const [,pack,,effect]=said as RegExpExecArray[],cards=Number(pack[1]);
 return cards===uses.max?{cards,holds:pack[2]?'one-cantrip':'each-cantrip',rank:Number(effect[1]),dc:Number(effect[2]),attack:Number(effect[3])}:undefined;
}
/** Stated for every deck: a cantrip that does nothing on the board is cast by hand. */
export const OFF_BOARD='Cantrips that do nothing on the battle board, such as Detect Magic and Message.';
