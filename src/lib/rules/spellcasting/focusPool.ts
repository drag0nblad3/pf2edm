import type {CharacterSheet,SpellEntry} from '../../../types/pf2e';
import {animistFocusCapacity} from '../../animistApparitions';
import {psychicFocusCapacity} from './psychicAcquisition';

type Owner=Pick<CharacterSheet,'className'|'level'|'feats'|'focusSpells'>&Partial<Pick<CharacterSheet,'animistApparitions'>>;
/** Focus spells that cost a Focus Point; cantrips such as hexes and compositions do not count. */
export const costlyFocusSpells=(spells:readonly Pick<SpellEntry,'name'|'isCantrip'|'rank'>[])=>new Set(spells.filter(s=>!s.isCantrip&&s.rank>0).map(s=>s.name.trim().toLowerCase())).size;
/**
 * The most Focus Points a hero can hold: one for each focus spell from any source,
 * up to 3 (Player Core 298). This replaces older feat texts that give a point only
 * to a hero without a pool. A psychic's pool comes with the class, and an animist
 * with Circle of Spirits may count apparitions instead.
 */
export function focusPointMaximum(pc:Owner):number{
 const spells=costlyFocusSpells(pc.focusSpells??[]);
 if(pc.className==='Psychic')return Math.min(3,psychicFocusCapacity(pc.level)+spells);
 if(pc.className==='Animist'&&pc.focusSpells?.length)return animistFocusCapacity(pc.feats??[],pc.animistApparitions??[],pc.level,spells);
 return Math.min(3,spells);
}
