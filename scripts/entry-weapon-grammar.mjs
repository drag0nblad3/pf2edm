// Closed grammar for a specific magic weapon whose text does nothing but add
// damage: on every hit, on some critical hits, and more of it until the end of
// the turn once its wielder activates it. The whole text is read, or none.
import {saysMechanics} from './entry-linked-effect.ts';
const energy='(acid|cold|electricity|fire|sonic)',dice='([1-9][0-9]*d(?:4|6|8|10|12))';
const every=new RegExp(`^any (?:hit|successful strike) with this [a-z]+ deals ([1-9]) extra ${energy} damage$`,'i');
const unseen=new RegExp(`^if you use this [a-z]+ to strike a target that can't see you and you get a critical hit, the target takes an extra ${dice} damage$`,'i');
const surge=new RegExp(`^until the end of your turn, the [a-z]+ deals ${dice} extra ${energy} damage instead of just ([1-9])$`,'i');
const again=/^after you (?:activate the [a-z ]+|use this action), you can't (?:activate|use) it again for 10 minutes$/i;
/** What the weapon is, and a line that only announces its activation. */
const base=potency=>new RegExp(`(?:this|a) \\+${potency} (?:magic )?[a-z ]+?(?=,|$)`,'i'),announces=/^you can use a special action to (?:make|transform) [a-z' ]+$/i;
/** Says only who might like the weapon; the sentence after it says what hiding does. */
const suits=potency=>new RegExp(`^[a-z]+ [a-z]+ can use this \\+${potency} (?:magic )?[a-z]+ to attack from hiding$`,'i');
const tidy=s=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/\.$/,'');
const sentences=text=>text.split(/(?<=\.)\s+/).map(tidy).filter(Boolean);
/** @typedef {{extra?:{formula:string,type:string},critical?:{formula:string},surge?:{name:string,formula:string,type:string}}} WeaponText */
/** @param {string} html @param {number} potency @param {(html:string)=>string} plain @returns {WeaponText|undefined} */
export function parseWeaponText(html,potency,plain){
 const [passive,block,...more]=html.split(/<hr ?\/?>/),out={};
 if(more.length)return;
 let known=false;
 for(const line of sentences(plain(passive))){
  const hit=every.exec(line),critical=unseen.exec(line);
  if(hit&&!out.extra)out.extra={formula:hit[1],type:hit[2].toLowerCase()};
  else if(critical&&!out.critical)out.critical={formula:critical[1]};
  else if(!known&&(suits(potency).test(line)||base(potency).test(line)&&!saysMechanics(line.replace(base(potency),' '))))known=true;
  else if(!block||!announces.test(line))return;
 }
 if(!known||!out.extra&&!out.critical)return;
 if(!block)return out;
 const head=/^\s*<p>\s*<strong>\s*Activate[—–-]([A-Z][A-Za-z ]*?)\s*<\/strong>\s*<span class="action-glyph">1<\/span>\s*\(concentrate\)\s*<\/p>([\s\S]*)$/.exec(block);
 if(!head)return;
 const [first,second,...rest]=sentences(plain(head[2].replace(/<strong>\s*Effect\s*<\/strong>/,''))),more6=surge.exec(first??'');
 if(!more6||!again.test(second??'')||rest.length||more6[2].toLowerCase()!==out.extra?.type||more6[3]!==out.extra.formula)return;
 return {...out,surge:{name:head[1],formula:more6[1],type:more6[2].toLowerCase()}};
}
