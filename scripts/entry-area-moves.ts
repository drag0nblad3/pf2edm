// What Sustaining a spell does to the area it left: "the first time you Sustain
// the Spell each round, you can move the area up to 20 feet within the range of
// the spell", and whether everyone where it then is saves again. What remains is
// the cast alone, in the words entry-spell-save.ts reads.
import type {AreaMoves} from '../src/lib/rules/imports/compiledSpellAreas';

export interface MovesRead {
 readonly moves:AreaMoves;
 /** The text without them. */readonly html:string;
 /** The save is asked as the spell is cast, not only later. */readonly initial:boolean;
 /** "except that critically failing doesn't make them flee". */readonly spares?:'Fleeing';
 /** "A given creature can take damage from it only once per round." */readonly once?:'damage';
}
const WHEN='(On subsequent rounds, t|T)he first time (?:you Sustain the spell each round|each round you Sustain the spell), you can move ',
 WHERE='(?:the area(?: of \\w+)?|your conjured \\w+)(?: up to (\\d+) feet)?( within the range of the spell| to a space within range \\(if needed\\))?';
/** Each ending says when the save is asked again. */
const AGAIN='\\. (?:Living creatures|Creatures|Each (?:living )?creature) in the new area must attempt saves with the same effects as above(, except that critically failing doesn[\'’]t make them flee)?\\.',
 DEALT=' and deal (\\d+d\\d+ \\w+) damage with a basic (\\w+) save to each creature in the new area\\.',
 ANOTHER=' and create another explosion of (\\w+)\\.',
 WISH=' and can also freeze the rain\\. If you freeze the rain, (each creature in the area takes \\d+d\\d+ \\w+ damage) and might be \\w+, depending on (?:the )?result of its (\\w+) save\\.';
const moving=(ending:string)=>new RegExp(' ?'+WHEN+WHERE+ending,'i');
/** "Each explosion of sound deals 8d6 sonic damage to all creatures in a 10-foot burst (basic Fortitude save)." */
const explosion=/Each explosion of [^.@\d]*? deals (\d+d\d+ \w+ damage) to all creatures in a (\d+)-foot burst \((basic \w+ save)\)\./;
/** "Their claws deal 2d6 slashing damage to creatures on the ground in the area when the skeletons first appear with a basic Reflex save." */
const erupting=/[A-Z][\w ]*? deal (\d+d\d+ \w+ damage) to creatures on the ground in the area when the \w+ first appear with a (basic \w+ save)\./;

/** "When you Sustain this spell, you can levitate the flame up to 10 feet. It then deals damage to each creature whose space it shared at any point during its flight." */
const FLIGHT=/ When you Sustain this spell, you can levitate the (\w+) up to (\d+) feet\. It then deals damage to each creature whose space it shared at any point during its flight\. This uses the same damage and save, and you roll the damage once each time you Sustain\. A given creature can take damage from [^.@\d]+ only once per round\./;
const appearing=/The (\w+) deals (\d+d\d+ \w+ damage) to each creature in the square in which it appears, with a (basic \w+) save\./;

export function readAreaMoves(html:string,area:number):MovesRead|{refused:string}|undefined{
 let found:RegExpExecArray|null;
 const read=(m:RegExpExecArray,asks:AreaMoves['asks'],more:Partial<AreaMoves>={}):AreaMoves=>({...(m[2]?{ft:Number(m[2])}:{}),...(m[3]?{inRange:true as const}:{}),...(asks?{asks}:{}),...more,...(m[1].startsWith('On')?{}:{soon:true as const})});
 if((found=FLIGHT.exec(html))){
  const cast=appearing.exec(html);
  if(!cast||cast[1]!==found[1]||area!==5)return {refused:'the flight differs from the cast'};
  return {moves:{ft:Number(found[2]),asks:'moved',soon:true,flies:true},initial:true,once:'damage',html:html.replace(found[0],'').replace(cast[0],'Each creature in the area takes '+cast[2]+' with a '+cast[3]+' save.').replace(/ and moves to your commands\./,'.')};
 }
 if((found=moving(DEALT).exec(html))){
  // The amount and the save are said twice, and have to agree.
  const cast=erupting.exec(html);
  if(!cast||cast[1]!==found[4]+' damage'||cast[2]!=='basic '+found[5]+' save')return {refused:'the move differs from the cast'};
  return {moves:read(found,'moved',{everyone:true}),initial:true,html:html.replace(found[0],'').replace(cast[0],'Each creature in the area and on solid ground takes '+cast[1]+' with a '+cast[2]+'.')};
 }
 if((found=moving(AGAIN).exec(html)))return {moves:read(found,'moved'),initial:true,...(found[4]?{spares:'Fleeing' as const}:{}),html:html.replace(found[0],'').replace(/(?<=\bLiving creatures in the area .*) Nonliving creatures are immune to this spell[\'’]s effects\./,'')};
 if((found=moving(ANOTHER).exec(html))){
  const cast=explosion.exec(html);
  if(!cast||Number(cast[2])!==area)return {refused:'the explosion differs from the area'};
  return {moves:read(found,'moved'),initial:true,html:html.replace(found[0],'').replace(cast[0],'Each creature in the area takes '+cast[1]+' with a '+cast[3]+'.')};
 }
 if((found=moving(WISH).exec(html)))return {moves:read(found,'chosen'),initial:false,html:html.replace(found[0],' E'+found[4].slice(1)+' and must attempt a '+found[5]+' save.')};
 return /Sustain (?!the spell once per round to move)[^.]*\bmove|\bmove [^.]*Sustain/.test(html)?{refused:'an unread move'}:undefined;
}
/** Said of a spell that lasts without it: "you can Sustain the spell once per round to move the fog up to 10 feet". */
export function readFreeMove(sentence:string|undefined):AreaMoves|undefined{
 const m=/^you can Sustain the spell once per round to move the \w+ up to (\d+) feet$/.exec(sentence??'');
 return m?{ft:Number(m[1]),soon:true}:undefined;
}
