import {canonicalDamageType,physicalDamage} from '../../damagePackets';
import type {SpellEntry,CharacterSheet,Combatant,WeaponAttack} from '../../../types/pf2e';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {DOMAIN_ADVANCED_SPELLS,DOMAIN_INITIAL_SPELLS} from '../progression/domainSpells';

/** Emblazon Armament (PC1 cleric L2): 10 minutes to emblazon your deity's
 * symbol on a weapon or shield, lasting a year; a new emblazon replaces the
 * old. For a follower of the deity: shield +1 status Hardness, weapon +1
 * status damage. The cleric is the follower modeled here; the choice is made
 * (and the 10 minutes spent) during daily preparations and persists. */
export const EMBLAZON_ARMAMENT='feats:7RFjTTzznsdPcaYB';
export const EMBLAZON_ENERGY='feats:rKZE8BA9IQHSSWoW';
type Owner={className?:string;level:number;feats?:CharacterSheet['feats']|Combatant['feats'];side?:Combatant['side'];masterCombatantId?:string};
const owns=(a:Owner)=>acquiredClassFeat({...a,side:a.side??'pc'} as Combatant,'cleric','emblazon armament',2)&&!a.masterCombatantId;
export const emblazonWeaponKey=(w:Pick<WeaponAttack,'id'>)=>'weapon:'+w.id;
export const emblazonShieldKey=(name:string)=>'shield:'+name;
/** Emblazon Energy (level 8): the emblazoned weapon deals energy damage instead of the status bonus. */
export const EMBLAZON_ENERGIES=['acid','cold','electricity','fire','sonic'] as const;
export const emblazonEnergyKey=(w:Pick<WeaponAttack,'id'>,energy:typeof EMBLAZON_ENERGIES[number])=>'weapon-energy:'+energy+':'+w.id;
const domainSpellIds=new Set([DOMAIN_INITIAL_SPELLS,DOMAIN_ADVANCED_SPELLS].flatMap(table=>Object.values(table).map(s=>s.sourceId)));
const energyDie=(a:Owner&{focusSpells?:readonly SpellEntry[]},energy:string)=>
 a.focusSpells?.some(s=>domainSpellIds.has(s.publishedSpellSourceId??'')&&s.traits?.some(t=>t.trim().toLowerCase()===energy))?'1d6':'1d4';
const emblazonEnergyShieldKey=(name:string,energy:typeof EMBLAZON_ENERGIES[number])=>'shield-energy:'+energy+':'+name;
const ownsEnergy=(a:Owner)=>owns(a)&&acquiredClassFeat({...a,side:a.side??'pc'} as Combatant,'cleric','emblazon energy',8);
export function emblazonArmamentOptions(pc:Pick<CharacterSheet,'className'|'level'|'feats'|'weapons'|'shield'>&Partial<Pick<CharacterSheet,'focusSpells'>>):{value:string;label:string}[]{
 if(!owns(pc))return [];
 const weapons=pc.weapons.filter(w=>w.weaponCategory!=='unarmed'&&!w.traits.some(t=>/^unarmed$/i.test(t.trim())));
 return [...weapons.map(w=>({value:emblazonWeaponKey(w),label:w.name+' (+1 status damage)'})),
  ...(ownsEnergy(pc)?weapons.flatMap(w=>EMBLAZON_ENERGIES.map(e=>({value:emblazonEnergyKey(w,e),label:w.name+' (+'+energyDie(pc,e)+' '+e+' damage)'}))):[]),
  ...(pc.shield?[{value:emblazonShieldKey(pc.shield.name),label:pc.shield.name+' (+1 status Hardness)'},
   ...(ownsEnergy(pc)?EMBLAZON_ENERGIES.map(e=>({value:emblazonEnergyShieldKey(pc.shield!.name,e),label:pc.shield!.name+' (its bonus to saves against '+e+', and Shield Block against it)'})):[])]:[])];
}
export function emblazonedWeaponDamage(actor:Combatant,weapon:Pick<WeaponAttack,'id'>):number{
 return actor.side==='pc'&&owns(actor)&&actor.daily?.emblazonedItemId===emblazonWeaponKey(weapon)?1:0;
}
export function emblazonedShieldHardness(actor:Pick<Combatant,'shield'>&Partial<Combatant>):number{
 return actor.side==='pc'&&actor.shield&&actor.className&&actor.level!==undefined&&owns(actor as Owner)&&actor.daily?.emblazonedItemId===emblazonShieldKey(actor.shield.name)?1:0;
}
export function emblazonedEnergyDamage(actor:Combatant,weapon:Pick<WeaponAttack,'id'>):{formula:string;type:string}|undefined{
 const energy=actor.side==='pc'&&ownsEnergy(actor)?EMBLAZON_ENERGIES.find(e=>actor.daily?.emblazonedItemId===emblazonEnergyKey(weapon,e)):undefined;
 return energy?{formula:energyDie(actor,energy),type:energy}:undefined;
}

type ShieldBearer=Pick<Combatant,'shield'>&Partial<Combatant>;
/** The energy emblazoned on the shield this cleric carries. */
export function emblazonedShieldEnergy(actor:ShieldBearer):typeof EMBLAZON_ENERGIES[number]|undefined{
 if(actor.side!=='pc'||!actor.shield||!actor.className||actor.level===undefined||!actor.daily?.emblazonedItemId?.startsWith('shield-energy:')||!ownsEnergy(actor as Owner))return;
 return EMBLAZON_ENERGIES.find(e=>actor.daily!.emblazonedItemId===emblazonEnergyShieldKey(actor.shield!.name,e));
}
/** What a Shield Block with this shield can stop. */
export const shieldBlocks=(actor:ShieldBearer|undefined,type:string):boolean=>physicalDamage(type)||!!actor&&emblazonedShieldEnergy(actor)===canonicalDamageType(type);
/** The shield's own resistance to its energy, for a cleric with a domain spell of that energy. */
export const emblazonedShieldResistance=(actor:ShieldBearer&{focusSpells?:readonly SpellEntry[]}):number=>{
 const energy=emblazonedShieldEnergy(actor);
 return energy&&energyDie(actor as Owner&{focusSpells?:readonly SpellEntry[]},energy)==='1d6'?Math.floor(actor.level!/2):0;
};
/** The raised shield's bonus, against an effect of its energy. */
export function emblazonedShieldSave(actor:Combatant,traits:readonly string[]|undefined):number{
 const energy=actor.conditions.some(c=>c.name==='Shield Raised')?emblazonedShieldEnergy(actor):undefined;
 return energy&&traits?.includes(energy)?actor.shield!.acBonus:0;
}
