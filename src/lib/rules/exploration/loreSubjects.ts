import {BROAD_LORES,LORE_SUBJECTS,type LoreGroup,type LoreSubject} from '../../../data/characterBuilder/loreSubjects';
import type {SkillKey} from '../../../types/pf2e';
import {ALL_SKILLS} from '../../pf2eRules';

export function loreIdentity(name:string):string{
  return name.trim().toLowerCase().replace(/\s+/g,' ').replace(/\s+lore$/,'').replace(/^lore[: ]+/,'').trim();
}
const byId=new Map(LORE_SUBJECTS.map(s=>[loreIdentity(s.name),s]));
export const loreSubject=(name:string):LoreSubject|undefined=>byId.get(loreIdentity(name));

/** What to offer in place of a Lore that covers too much, or undefined when its scope is fine. */
function broadLore(name:string):string|undefined{
  const id=loreIdentity(name).replace(/^(?:the|all|every|any|general) (?=.)/,''),one=id.replace(/ies$/,'y').replace(/s$/,'');
  for(const key of [id,one,id.replace(/es$/,'')])if(Object.hasOwn(BROAD_LORES,key))return BROAD_LORES[key];
  return ALL_SKILLS.some(s=>s.key===id)?BROAD_LORES.skill:undefined;
}
/** Why a Lore cannot be picked. Sheets that already have one keep it. */
export function loreTooBroad(name:string):string|undefined{
  const instead=loreSubject(name)?undefined:broadLore(name);
  return instead&&`${name.trim().replace(/\s*\blore$/i,'')} Lore covers too much. Choose something narrower: ${instead}.`;
}

/** Skills that are mostly knowledge. A subject's own practical skills are in its row. */
export const KNOWLEDGE_SKILLS:readonly SkillKey[]=['arcana','nature','occultism','religion','society'];
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const word=(terms:string,flags='iu')=>new RegExp(`(?<![\\p{L}])(?:${terms})(?:s|es)?(?![\\p{L}])`,flags);
const patterns=new Map<string,RegExp|null>();
function pattern(name:string):RegExp|null{
  const id=loreIdentity(name),known=patterns.get(id);
  if(known!==undefined)return known;
  const row=byId.get(id),own=row?.quiet?undefined:escape(row?.name??id).replace(/ /g,'[ -]');
  const made=!id||!row&&broadLore(id)?null
    // A name this short could be an ordinary word, so it must be written as a name.
    :!row&&id.length<=4?word(escape(id[0].toUpperCase()+id.slice(1)),'u')
    :word([own,row?.terms].filter(Boolean).join('|')||'(?!)');
  patterns.set(id,made);
  return made;
}
/** Whether a task, in its own words, is about this Lore's subject. */
export const loreMentioned=(name:string,text:string):boolean=>pattern(name)?.test(text)===true;
/** Looking into something, as opposed to acting on it. */
export const LEARNING=/(?<!\p{L})(?:recall|remember|stud(?:y|ies)|examin|inspect|read|identif|analy[sz]|deciph|decod|translat|compar|recogni[sz]|assess|search|check|review|catalog|cross-referenc|interpret|trac(?:e|ing)|verif|transcrib|investigat|test|apprais|diagnos|gaug|measur|research|know)/iu;
/** Whether this Lore can stand in for the skill on a task described this way: always to learn something,
 * and for hands-on work where the subject is that trade. */
export function loreApplies(name:string,skill:SkillKey,text:string):boolean{
  const practical=loreSubject(name)?.skills?.includes(skill);
  return (practical||KNOWLEDGE_SKILLS.includes(skill)&&LEARNING.test(text))&&loreMentioned(name,text);
}
/** Published creature names a Lore covers that no creature trait says, such as wolves for Canine Lore. */
export function loreCoversFoe(name:string,published:readonly string[]|undefined):boolean{
  const foes=loreSubject(name)?.foes;
  return !!foes&&!!published?.some(p=>word(foes).test(p));
}

export interface LorePick{value:string;label:string;tags:{kind:string}}
/** The Lores to offer. A current choice from an older character stays on the list unless it is too broad. */
export function lorePicks({groups,faiths=[],taken=[],known=[],current,coastal}:{groups?:readonly LoreGroup[];faiths?:readonly string[];taken?:readonly string[];/** Lores to offer first, as the character's own. */known?:readonly string[];current?:string;coastal?:boolean}={}):LorePick[]{
  const used=new Set([...taken,...known].map(loreIdentity)),mine=current?.trim()&&loreIdentity(current);
  const rows=LORE_SUBJECTS.filter(s=>(!groups||groups.includes(s.group))&&(!coastal||s.coastal)).map(s=>({name:s.name,group:s.group as string}));
  if(!groups||groups.includes('Faiths'))rows.push(...[...new Set(faiths.map(f=>f.replace(/\s*\(.*$/,'')))].map(name=>({name,group:'Faiths'})));
  if(mine&&!rows.some(r=>loreIdentity(r.name)===mine)&&!loreTooBroad(mine))rows.push({name:current!.trim().replace(/\s+lore$/i,''),group:'Yours'});
  const own=known.map(k=>({name:k.trim().replace(/\s+lore$/i,''),group:'Yours'})),mineOwn=own.some(r=>loreIdentity(r.name)===mine);
  return [...own,...rows.filter(r=>loreIdentity(r.name)===mine&&!mineOwn||!used.has(loreIdentity(r.name)))].map(r=>({value:r.name+' Lore',label:r.name,tags:{kind:r.group}}));
}
export const LORE_FILTERS={kind:'Kind'};
