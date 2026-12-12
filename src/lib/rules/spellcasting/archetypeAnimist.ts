import type {SpellcasterProfile,SpellEntry} from '../../../types/pf2e';
import {normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveApparitionGrant} from './animistAttunement';
import {ANIMIST_ARCHETYPE_ROOT as ROOT,ANIMIST_ARCHETYPE_BASIC as BASIC,bondedApparition,acquiredApparitionFeat as acquired,type ApparitionOwner as Owner} from './archetypeApparitionAuthority';
export {bondedApparition,archetypeApparitionOptions,attuneArchetypeApparition,archetypeApparitionLores} from './archetypeApparitionAuthority';

export function apparitionAccessSpells(owner:Owner,sc:SpellcasterProfile):SpellEntry[]{
 if(sc.archetypeDedicationSourceId!==ROOT||sc.castingSource!=='archetype'||sc.castingType!=='prepared'||sc.tradition!=='divine'||sc.ability!=='wis')return [];
 const root=acquired(owner,'Animist Dedication',ROOT,2),record=bondedApparition(owner);
 if(!root||!record)return [];
 const basic=acquired(owner,'Basic Animist Spellcasting',BASIC,4);
 return record.spells.filter(s=>s.rank===0||basic&&root.slot!==basic.slot&&basic.level>root.level&&(sc.slotsMax[s.rank]??0)>0)
  .flatMap(s=>{const entry=resolveApparitionGrant(s,owner.level);return entry?[entry]:[];});
}
/** Source-derived grant entries supply access, not additional prepared slots. */
export function projectArchetypeApparitionSpells(owner:Owner,sc:SpellcasterProfile):SpellcasterProfile{
 const grants=apparitionAccessSpells(owner,sc);
 if(!grants.length)return sc;
 return {...sc,spells:[...sc.spells.filter(s=>!grants.some(g=>normalizeRulesName(g.name)===normalizeRulesName(s.name))),...grants]};
}
