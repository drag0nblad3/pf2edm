import type {CompanionProfile,SupportEffectKey,VisionType,SkillKey} from '../types/pf2e';

import {additionalCompanions} from './additionalCompanions';
import {mountPresets} from './mountPresets';

export interface AnimalPresetDef {
  mountSpeeds?: CompanionProfile['mountSpeeds'];
  minLevel?: number;
  scentFt?: number;
  intimidation?: boolean;
  chaMod?: number;
  primaryBonus?: {formula:string;type:string};
  note?: string;
  subtype: string;
  defaultName: string;
  size: CompanionProfile['size'];
  isMount: boolean;
  speedFt: number;
  baseHp: number;
  strMod: number;
  dexMod: number;
  conMod: number;
  wisMod: number;
  vision: VisionType;
  supportEffectKey: SupportEffectKey;
  supportBenefit: string;
  primaryWeapon: { name: string; die: number; damageType: string; traits: string[] };
  secondaryWeapon?: { name: string; die: number; damageType: string; traits: string[] };
  color: string;
}

export const ANIMAL_COMPANION_PRESETS: AnimalPresetDef[] = [
  {
    subtype: 'Wolf',
    defaultName: 'Fang',
    size: 'Medium',
    isMount: false,
    speedFt: 40,
    baseHp: 6,
    strMod: 2,
    dexMod: 3,
    conMod: 2,
    wisMod: 2,
    vision: 'low-light',
    supportEffectKey: 'wolf_offguard',
    supportBenefit: 'Master’s melee Strikes make the target Off-Guard (and -5 ft Speed) until next turn.',
    primaryWeapon: { name: 'Jaws', die: 8, damageType: 'piercing', traits: [] },
    color: '#7A8B99',
  },
  {
    subtype: 'Bear',
    defaultName: 'Koda',
    size: 'Medium',
    isMount: false,
    speedFt: 35,
    baseHp: 8,
    strMod: 3,
    dexMod: 2,
    conMod: 2,
    wisMod: 1,
    vision: 'low-light',
    supportEffectKey: 'bear_bonus_damage',
    supportBenefit: 'Master’s Strikes against foes in the Bear’s reach deal +1d8 slashing damage.',
    primaryWeapon: { name: 'Jaws', die: 8, damageType: 'piercing', traits: [] },
    secondaryWeapon: { name: 'Claw', die: 6, damageType: 'slashing', traits: ['Agile'] },
    color: '#8C6244',
  },
  {
    subtype: 'Badger',
    defaultName: 'Bramble',
    size: 'Small',
    isMount: false,
    speedFt: 25,
    baseHp: 8,
    strMod: 2,
    dexMod: 2,
    conMod: 3,
    wisMod: 2,
    vision: 'low-light',
    supportEffectKey: 'badger_rage_damage',
    supportBenefit: 'Badger digs in and interferes: target cannot Step away and takes +1d4 piercing on master’s hits.',
    primaryWeapon: { name: 'Jaws', die: 8, damageType: 'piercing', traits: [] },
    secondaryWeapon: { name: 'Claw', die: 6, damageType: 'slashing', traits: ['Agile'] },
    color: '#9C8265',
  },
  {
    subtype: 'Horse',
    defaultName: 'Gale',
    size: 'Large',
    isMount: true,
    speedFt: 40,
    baseHp: 8,
    strMod: 3,
    dexMod: 2,
    conMod: 2,
    wisMod: 2,
    vision: 'low-light',
    supportEffectKey: 'horse_charge_bonus',
    supportBenefit: 'Mount: After moving 10+ ft, master’s melee Strikes gain +2 circumstance damage per weapon die.',
    primaryWeapon: { name: 'Hoof', die: 6, damageType: 'bludgeoning', traits: [] },
    color: '#A6784B',
  },
  {
    subtype: 'Cat',
    defaultName: 'Shadow',
    size: 'Medium',
    isMount: false,
    speedFt: 35,
    baseHp: 4,
    strMod: 2,
    dexMod: 3,
    conMod: 1,
    wisMod: 2,
    vision: 'low-light',
    supportEffectKey: 'cat_offguard',
    supportBenefit: 'Target within Cat’s reach becomes Off-Guard until end of master’s next turn on hit.',
    primaryWeapon: { name: 'Jaws', die: 6, damageType: 'piercing', traits: ['Finesse'] },
    secondaryWeapon: { name: 'Claw', die: 4, damageType: 'slashing', traits: ['Agile', 'Finesse'] },
    color: '#B58E4A',
  },
  {
    subtype: 'Bird',
    defaultName: 'Talon',
    size: 'Small',
    isMount: false,
    speedFt: 45,
    baseHp: 4,
    strMod: 1,
    dexMod: 3,
    conMod: 1,
    wisMod: 2,
    vision: 'low-light',
    supportEffectKey: 'bird_dazzle_bleed',
    supportBenefit: 'Master’s Strikes inflict 1d4 persistent bleed and Dazzled on foes in the Bird’s reach.',
    primaryWeapon: { name: 'Beak', die: 6, damageType: 'piercing', traits: ['Finesse'] },
    secondaryWeapon: { name: 'Talon', die: 4, damageType: 'slashing', traits: ['Agile', 'Finesse'] },
    color: '#5B92B3',
  },
  {
    subtype: 'Riding Drake',
    defaultName: 'Cinder',
    size: 'Large',
    isMount: true,
    speedFt: 45,
    baseHp: 8,
    strMod: 3,
    dexMod: 2,
    conMod: 2,
    wisMod: 1,
    vision: 'darkvision',
    supportEffectKey: 'bear_bonus_damage',
    supportBenefit: 'Mount: Master’s melee Strikes deal +1d4 fire damage to foes adjacent to the Riding Drake.',
    primaryWeapon: { name: 'Jaws', die: 8, damageType: 'piercing', traits: [] },
    color: '#C75D38',
  },
  ...mountPresets,
  ...additionalCompanions,
];

export function companionOptionLabel(p:AnimalPresetDef|EidolonPresetDef){
  if(!('isMount' in p))return p.subtype;
  return [p.subtype,p.isMount && 'Mount',p.size,p.speedFt && p.speedFt+' ft',
    p.mountSpeeds?.climb && 'Climb '+p.mountSpeeds.climb+' ft',
    p.mountSpeeds?.swim && 'Swim '+p.mountSpeeds.swim+' ft',
    p.mountSpeeds?.fly && 'Fly '+p.mountSpeeds.fly+' ft',
    p.minLevel && 'Level '+p.minLevel,p.supportEffectKey==='generic_support' && 'Manual Support',
  ].filter(Boolean).join(' · ');
}

export interface EidolonPresetDef {
  subtype: string;
  /** The source eidolon feature grants these skills to its summoner. */
  summonerSkills: readonly [SkillKey,SkillKey];
  defaultName: string;
  tradition: 'arcane' | 'divine' | 'occult' | 'primal';
  size: CompanionProfile['size'];
  speedFt: number;
  strMod: number;
  dexMod: number;
  conMod: number;
  wisMod: number;
  acBase: number;
  vision: VisionType;
  primaryWeapon: { name: string; die: number; damageType: string; traits: string[] };
  secondaryWeapon: { name: string; die: number; damageType: string; traits: string[] };
  specialAbilities: string[];
  color: string;
}

export const EIDOLON_PRESETS: EidolonPresetDef[] = [
  {
    subtype: 'Dragon Eidolon',
    summonerSkills: ['arcana','intimidation'],
    defaultName: 'Aurex',
    tradition: 'arcane',
    size: 'Medium',
    speedFt: 25,
    strMod: 4,
    dexMod: 2,
    conMod: 3,
    wisMod: 1,
    acBase: 14,
    vision: 'darkvision',
    primaryWeapon: { name: 'Draconic Jaws', die: 8, damageType: 'piercing', traits: ['Deadly d8'] },
    secondaryWeapon: { name: 'Dragon Claw', die: 6, damageType: 'slashing', traits: ['Agile', 'Finesse'] },
    specialAbilities: ['Shared HP Pool with Summoner', 'Act Together (1/rd)', 'Breath Weapon (Draconic Frenzy)'],
    color: '#C87B36',
  },
  {
    subtype: 'Beast Eidolon',
    summonerSkills: ['intimidation','nature'],
    defaultName: 'Vael',
    tradition: 'primal',
    size: 'Medium',
    speedFt: 30,
    strMod: 4,
    dexMod: 2,
    conMod: 3,
    wisMod: 2,
    acBase: 14,
    vision: 'low-light',
    primaryWeapon: { name: 'Primal Fangs', die: 8, damageType: 'piercing', traits: ['Trip'] },
    secondaryWeapon: { name: 'Rending Claw', die: 6, damageType: 'slashing', traits: ['Agile'] },
    specialAbilities: ['Shared HP Pool with Summoner', 'Act Together (1/rd)', 'Beast’s Charge'],
    color: '#5C946B',
  },
  {
    subtype: 'Angel Eidolon',
    summonerSkills: ['diplomacy','religion'],
    defaultName: 'Seraphiel',
    tradition: 'divine',
    size: 'Medium',
    speedFt: 25,
    strMod: 4,
    dexMod: 2,
    conMod: 2,
    wisMod: 2,
    acBase: 14,
    vision: 'darkvision',
    primaryWeapon: { name: 'Hallowed Blade', die: 8, damageType: 'slashing', traits: ['Versatile P'] },
    secondaryWeapon: { name: 'Radiant Wing', die: 6, damageType: 'bludgeoning', traits: ['Agile', 'Finesse'] },
    specialAbilities: ['Shared HP Pool with Summoner', 'Act Together (1/rd)', 'Hallowed Strikes'],
    color: '#D4A24C',
  },
  {
    subtype: 'Devotion Phantom',
    summonerSkills: ['medicine','occultism'],
    defaultName: 'Vesper',
    tradition: 'occult',
    size: 'Medium',
    speedFt: 25,
    strMod: 3,
    dexMod: 3,
    conMod: 2,
    wisMod: 2,
    acBase: 14,
    vision: 'darkvision',
    primaryWeapon: { name: 'Spectral Lash', die: 8, damageType: 'bludgeoning', traits: ['Reach'] },
    secondaryWeapon: { name: 'Ghostly Touch', die: 6, damageType: 'void', traits: ['Agile', 'Finesse'] },
    specialAbilities: ['Shared HP Pool with Summoner', 'Act Together (1/rd)', 'Dutiful Retaliation'],
    color: '#7D68A8',
  },
  {
    subtype: 'Construct Eidolon',
    summonerSkills: ['arcana','crafting'],
    defaultName: 'Aegis-IV',
    tradition: 'arcane',
    size: 'Medium',
    speedFt: 25,
    strMod: 4,
    dexMod: 1,
    conMod: 3,
    wisMod: 1,
    acBase: 15,
    vision: 'darkvision',
    primaryWeapon: { name: 'Piston Fist', die: 8, damageType: 'bludgeoning', traits: ['Shove'] },
    secondaryWeapon: { name: 'Servo Blade', die: 6, damageType: 'slashing', traits: ['Agile'] },
    specialAbilities: ['Shared HP Pool with Summoner', 'Act Together (1/rd)', 'Construct Heart'],
    color: '#6C849C',
  },
];


/** Shared builder lookup; do not infer a tradition or skill from a partial name. */
export function nativeEidolonPreset(subtype:string):EidolonPresetDef|undefined {
 const key=subtype.trim().toLowerCase();
 return EIDOLON_PRESETS.find(p=>p.subtype.toLowerCase()===key||p.subtype==='Devotion Phantom'&&key==='devotion phantom eidolon');
}
