import type {Combatant,SpellEntry} from '../../../types/pf2e';

export const wispRootId='pathfinder-monster-core:KgJq51AeYrENo3Db';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Pinned Monster Core Magic Immunity item 3Eksrmh390T4SrP7 and the
// independently inspected Player Core spell roots referenced by that item.
const exceptions=[
 {id:'spells:gKKqvLohtrSJj3BM',name:'Force Barrage',rank:1},
 {id:'spells:Oj1PJBMQD9vuwCv7',name:'Quandary',rank:8},
 {id:'spells:0qaqksrGGDj74HXE',name:'Revealing Light',rank:2}
] as const;
const publication='Pathfinder Player Core';
/** Narrow crosswalk from the compact remastered source, not the requested
 * display name or the damage type. No legacy or custom-name aliases. */
export function reviewedWispExceptionSource(hit:{n:string;src:string;rm:number;r:number},requestedName:string):string|undefined{
 return hit.src===publication&&hit.rm===1
   ?exceptions.find(e=>e.name===hit.n&&e.rank===hit.r&&requestedName.trim().toLowerCase()===e.name.toLowerCase())?.id:undefined;
}
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'>>;
type Spell=Partial<Pick<SpellEntry,'publishedSpellSourceId'|'name'|'sourceBook'|'rank'|'ruleStatus'>>;
export function hasReviewedWispImmunity(target:Owner):boolean{
 const root=target.monsterSaveRoot;
 return target.side==='enemy'&&root?.parentId===wispRootId&&root.revision===revision&&
   !!target.id&&root.actorId===target.id&&!!target.sourceEnemyId&&root.placementId===target.sourceEnemyId;
}
/** Only actual spell effect callers may invoke this gate. A weapon with
 * magical runes, elemental damage or a nonspell impulse is not a spell. */
export function wispSpellImmune(target:Owner,spell:Spell):boolean{
 if(!hasReviewedWispImmunity(target))return false;
 const exception=exceptions.find(e=>e.id===spell.publishedSpellSourceId);
 return !(exception&&spell.name?.trim().toLowerCase()===exception.name.toLowerCase()&&spell.sourceBook===publication&&
   spell.ruleStatus!=='custom'&&typeof spell.rank==='number'&&Number.isSafeInteger(spell.rank)&&spell.rank>=exception.rank&&spell.rank<=10);
}
