import type {CharacterSheet,DailyResources,SpellcasterProfile} from '../../../types/pf2e';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import {mundaneWeaponProfile} from '../../inventoryWeapon';
import {nativeAncestryWeaponRank} from '../../ancestryFeatEffects';
import {prepareStaff} from '../../dailyResources';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {MAKESHIFT_STAFF} from './dailySlotUses';

/** Staff Nexus (class-features:Klb35AwlkNrq1gpB): a staff of the wizard's own
 * invention, holding one cantrip and one 1st-rank spell from the spellbook. */
export type MakeshiftSpells=NonNullable<DailyResources['makeshiftStaff']>;
type Owner=Pick<CharacterSheet,'className'|'wizardThesis'|'spellcasters'>;
export const ownsMakeshiftStaff=(pc:Pick<CharacterSheet,'className'|'wizardThesis'>)=>pc.className==='Wizard'&&pc.wizardThesis==='Staff Nexus';
const book=(pc:Owner):SpellcasterProfile|undefined=>pc.spellcasters.find(s=>s.castingType==='prepared'&&s.tradition==='arcane'&&(!s.castingSource||s.castingSource==='class'));
/** Spells of the book that a staff can hold: focus spells never are. */
export function makeshiftStaffOptions(pc:Owner):{cantrips:string[];spells:string[]}{
 const names=(rank:number)=>[...new Set((book(pc)?.spells??[]).filter(s=>s.rank===rank).flatMap(s=>{
  const published=lookupCompendiumSpell(s.name);
  return published?.sourceId&&!published.fo&&!isDniCompendiumSpell(published)?[s.name]:[];
 }))].sort((a,b)=>a.localeCompare(b));
 return ownsMakeshiftStaff(pc)?{cantrips:names(0),spells:names(1)}:{cantrips:[],spells:[]};
}
export function validMakeshiftSpells(pc:Owner,choice:Partial<MakeshiftSpells>|undefined):MakeshiftSpells|undefined{
 const options=makeshiftStaffOptions(pc),find=(list:string[],name?:string)=>name?list.find(n=>normalizeRulesName(n)===normalizeRulesName(name)):undefined;
 const cantrip=find(options.cantrips,choice?.cantrip),spell=find(options.spells,choice?.spell);
 return cantrip&&spell?{cantrip,spell}:undefined;
}
/** The staff as a carried weapon, once its two spells are chosen. */
export function withMakeshiftStaffItem(pc:CharacterSheet):CharacterSheet{
 const item=WEAPON_CATALOG.find(w=>w.id==='staff');
 if(!item||!ownsMakeshiftStaff(pc)||!pc.daily?.makeshiftStaff||pc.weapons.some(w=>w.name===MAKESHIFT_STAFF))return pc;
 const rank=nativeAncestryWeaponRank(pc.className,pc.level,item,pc.feats,pc.fighterWeaponGroup,pc.subclass);
 const weapon=mundaneWeaponProfile({...item,name:MAKESHIFT_STAFF},'wpn-makeshift-staff',pc.className,pc.level,pc.attributes,rank,false,{traits:[...item.traits,'Magical']});
 return {...pc,weapons:[...pc.weapons,weapon]};
}
/** A new wizard starts with the staff prepared and no charges in it. */
export function withCreatedMakeshiftStaff(pc:CharacterSheet,choice:Partial<MakeshiftSpells>|undefined):CharacterSheet{
 const makeshiftStaff=validMakeshiftSpells(pc,choice);
 return makeshiftStaff?withMakeshiftStaffItem({...pc,daily:{...pc.daily,makeshiftStaff,staff:prepareStaff(pc,MAKESHIFT_STAFF)}}):pc;
}
