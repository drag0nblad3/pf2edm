import type {CharacterSheet,Combatant,SpellEntry} from '../../../types/pf2e';
import {CIRCLE_OF_SPIRITS,ownsPracticeFeat} from '../../animistPractices';
import {validApparitions,primaryVessel,replacePrimaryVessel} from '../../animistApparitions';

export {CIRCLE_OF_SPIRITS};
export const ownsCircleOfSpirits=(a:Parameters<typeof ownsPracticeFeat>[0]):boolean=>ownsPracticeFeat(a,'circleOfSpirits');
/** Every animist brings the attuned apparitions into a fight; only Circle of Spirits changes the primary there. */
const isAnimist=(a:{className?:string})=>a.className==='Animist';
export type ApparitionAuthority={ids:readonly string[];focusSpells:readonly SpellEntry[];level:number};
export function apparitionAuthority(pc:CharacterSheet):ApparitionAuthority|undefined{
 if(pc.source!=='builder'||!isAnimist(pc)||!validApparitions(pc.level,pc.animistApparitions))return;
 const vessel=primaryVessel(pc.animistApparitions!,pc.level);
 if(!vessel||pc.focusSpells.filter(s=>s.publishedSpellSourceId===vessel.publishedSpellSourceId).length!==1)return;
 return {ids:[...pc.animistApparitions!],focusSpells:[...pc.focusSpells],level:pc.level};
}
export function apparitionStateIssue(a:Combatant,trusted:ApparitionAuthority|undefined):string|undefined{
 if(!trusted)return a.animistApparitions===undefined?undefined:'Unowned apparition state';
 if(a.side!=='pc'||a.masterCombatantId||!isAnimist(a)||a.level!==trusted.level||!validApparitions(a.level,a.animistApparitions))return 'Invalid apparition ownership';
 const ids=a.animistApparitions!;
 if(ids.length!==trusted.ids.length||ids.some(id=>!trusted.ids.includes(id)))return 'Attuned apparitions differ from encounter start';
 const expected=replacePrimaryVessel(trusted.ids,trusted.focusSpells,a.level,ids[0]);
 if(!expected||JSON.stringify(expected.focusSpells)!==JSON.stringify(a.focusSpells))return 'Primary apparition vessel differs from authorized focus spells';
}
