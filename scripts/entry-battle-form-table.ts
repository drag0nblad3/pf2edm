// A battle form spell that prints its forms as a table: shared lines that say
// "the chosen dragon" and one row for each form. The rows are written into the
// shared lines, which gives every form its own lines in the wording the other
// battle form spells print, for the one reader in entry-battle-form-text.ts.
import type {FormBreath,FormDefense} from './entry-battle-form';

export interface TableForms {/** The spell's text with a printed line for each form. */readonly text:string;
 readonly breaths:ReadonlyMap<string,FormBreath>;readonly matched:ReadonlyMap<string,{readonly tradition:string;readonly resistances:readonly FormDefense[]}>}
const row=/([A-Z][a-z]+) (Arcane|Divine|Occult|Primal) (—|(?:Burrow|Climb|Swim|, )+) (Cone|Line) of ([a-z]+) (Reflex|Fortitude|Will)\b/g;
const physical=['bludgeoning','piercing','slashing'],flat=(s:string)=>s.replace(/\s+/g,' ').trim();

/** Undefined when the spell prints no such table, or a sentence about its rows
 * reads differently: that sentence then stays unread and keeps the spell out. */
export function tableForms(text:string):TableForms|undefined{
 const head=/ Dragon Tradition Speeds Dragon Breath Saving Throw (?=[A-Z])/.exec(text);
 if(!head)return;
 const rows=[...text.slice(head.index+head[0].length).matchAll(row)],end=/^(?: ?[A-Z][a-z]+ (?:Arcane|Divine|Occult|Primal) (?:—|(?:Burrow|Climb|Swim|, )+) (?:Cone|Line) of [a-z]+ (?:Reflex|Fortitude|Will)\b)+/.exec(text.slice(head.index+head[0].length))?.[0].length;
 if(!rows.length||!end)return;
 let shared=text.slice(0,head.index)+' '+text.slice(head.index+head[0].length+end);
 const cut=(p:RegExp):RegExpExecArray|undefined=>{const m=p.exec(shared);if(m)shared=shared.slice(0,m.index)+' '+shared.slice(m.index+m[0].length);return m??undefined;};
 const speeds=cut(/Speed (\d+) feet, fly (\d+) feet\. You gain any of the following Speeds the chosen dragon has, but with the listed amount: burrow (\d+) feet, climb (\d+) feet, swim (\d+) feet\./);
 const resists=cut(/Resistance (\d+) against the damage type of your Dragon Breath \(see below\)\./);
 const strikes=cut(/(?<=See below for more on these attacks\.)((?: Melee \d [^;.]*[;.])+)/),breath=cut(/Dragon Breath (\d) You exhale deadly magical energy in an area, dealing (\d+d\d+) damage to each creature in the area with a basic save against your spell DC\. The shape, damage type, and save type match that of your chosen dragon's breath\. If the chosen dragon's breath can deal more than one type of damage, choose one when you cast dragon form\. The shape is a (\d+)-foot cone or a (\d+)-foot line\. Once activated, Dragon Breath can't be used again for (\d+d\d+) rounds\. Dragon Breath has the tradition trait matching the type of dragon and the damage trait matching the type of damage it deals, if applicable\./);
 const own=cut(/Tradition Resistance If the dragon's magical tradition matches that of your dragon form spell, you gain the listed ability\. Arcane resistance (\d+) against magic; divine resistance (\d+) to spirit, vitality, and void; occult resistance (\d+) to mental; primal resistance (\d+) to physical damage\./);
 if(!speeds||!resists||!strikes||!breath||!own)return;
 cut(/The following unarmed melee attacks, which are the only attacks you can Strike with\./);cut(/See below for more on these attacks\./);
 const extra:Readonly<Record<string,readonly FormDefense[]>>={arcane:[{type:'magical',value:Number(own[1])}],divine:['spirit','vitality','void'].map(type=>({type,value:Number(own[2])})),occult:[{type:'mental',value:Number(own[3])}],primal:[{type:'physical',value:Number(own[4])}]};
 const amount:Readonly<Record<string,string>>={Burrow:'burrow '+speeds[3],Climb:'climb '+speeds[4],Swim:'swim '+speeds[5]};
 const breaths=new Map<string,FormBreath>(),matched=new Map<string,{tradition:string;resistances:readonly FormDefense[]}>();
 const lines=rows.map(([,name,from,moves,shape,type,save])=>{
  const key=name.toLowerCase(),tradition=from.toLowerCase();
  breaths.set(key,{name:'Dragon Breath',actions:Number(breath[1]),shape:shape.toLowerCase(),feet:Number(shape==='Cone'?breath[3]:breath[4]),dice:breath[2],type,save:save.toLowerCase(),recharge:breath[5],traits:[tradition,...(physical.includes(type)?[]:[type])].sort()});
  matched.set(key,{tradition,resistances:extra[tradition]});
  return name+' '+['Speed '+speeds[1]+' feet','fly '+speeds[2]+' feet',...(moves==='—'?[]:moves.split(', ').map(m=>amount[m]+' feet'))].join(', ')+'; resistance '+resists[1]+' to '+type+'; '+strikes[1].replace(/damage of the same damage type as your Dragon Breath \(see below\)/,type);
 });
 const later=shared.search(/Heightened \(/);
 return {breaths,matched,text:flat((later<0?shared:shared.slice(0,later))+' You also gain specific abilities based on your dragon: '+lines.join(' ')+' '+(later<0?'':shared.slice(later)))};
}
