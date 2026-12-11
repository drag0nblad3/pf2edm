import {createPrototypeConstruct,validConstructChoice,projectedConstructStage,type ConstructStage,type ConstructBreakthrough,type ConstructRevolution} from './rules/integration/constructCompanion';
import {rescaledCompanionHp,recoverCompanionHp} from './campaigns/companionVitality';
import { applyFamiliarStats } from './characterCompanionStats';
import {
  Combatant,
  CompanionProfile,
  SupportEffectKey,
  VisionType,
  WeaponAttack,
} from '../types/pf2e';
import { isCompanionSpriteUri, resolveCompanionSpriteUri } from '../data/companionSpriteMetadata';

export interface AnimalPresetDef {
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
];

export interface EidolonPresetDef {
  subtype: string;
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

/** Exact native preset-to-source mapping. These five choices are supported
 * by the existing native factory; other archive eidolons are not equivalent. */
export const NATIVE_EIDOLON_SOURCE_IDS: Readonly<Record<string,string>> = {
  'Dragon Eidolon':'class-features:JttI3raKFGG4C8up',
  'Beast Eidolon':'class-features:xeD5nNnQAlaowGwR',
  'Angel Eidolon':'class-features:hippAZGFRtFd26dd',
  'Devotion Phantom':'class-features:XEaO0VrYNaQepXow',
  'Construct Eidolon':'class-features:rwPx9D4PjZhinmmH',
};
export function resolveNativeEidolonSubtype(value:string):string|undefined {
  const key=value.trim().toLowerCase();
  return EIDOLON_PRESETS.find(p=>p.subtype.toLowerCase()===key ||
    (p.subtype==='Devotion Phantom' && key==='devotion phantom eidolon'))?.subtype;
}
/** Acquisition gate for the full Summoner progression only. Archetype
 * eligibility and existing legacy companions are not inferred or migrated. */
export function canAcquireNativeEidolon(className:string, companions:readonly Pick<CompanionProfile,'kind'>[] = []):boolean {
  return className.trim().toLowerCase()==='summoner' && !companions.some(c=>c.kind==='eidolon');
}
export function acquireNativeEidolon(className:string,subtype:string,level:number,maxHp:number,
  companions:readonly Pick<CompanionProfile,'kind'>[] = [],name?:string):CompanionProfile|undefined {
  const resolved=resolveNativeEidolonSubtype(subtype);
  if(!resolved || !canAcquireNativeEidolon(className,companions) || !Number.isSafeInteger(level) || level<1 || level>20) return undefined;
  const eidolon=createEidolon(resolved,level,maxHp,name);
  return {...eidolon,eidolonArmorBase:{version:'native-eidolon-ac-v1',includedPotency:level>=10?2:level>=2?1:0}};
}

/**
 * Exact PF2e Remastered Level-Scaled Animal Companion Builder
 */
export function createAnimalCompanion(
  subtype: string,
  masterLevel: number,
  options?: { name?: string; isMature?: boolean; isMount?: boolean }
): CompanionProfile {
  const preset =
    ANIMAL_COMPANION_PRESETS.find((p) => p.subtype.toLowerCase() === subtype.toLowerCase()) ??
    ANIMAL_COMPANION_PRESETS[0];
  const lvl = Math.max(1, Math.min(20, masterLevel));
  // Maturity comes only from a Mature ... Companion feat, never from level alone.
  const isMature = options?.isMature ?? false;
  const matureBump = isMature ? 1 : 0;
  const prof = lvl + (lvl >= 8 ? 4 : 2); // Trained -> Expert at Nimble/Savage
  const dex = preset.dexMod + matureBump;
  const str = preset.strMod + matureBump;
  const con = preset.conMod + matureBump;
  const wis = preset.wisMod + matureBump;

  const maxHp = preset.baseHp + (6 + con) * lvl;
  const ac = 10 + dex + prof + (isMature ? 1 : 0);
  const dmgDice = isMature ? 2 : 1;

  const makeWeapon = (
    id: string,
    w: { name: string; die: number; damageType: string; traits: string[] }
  ): WeaponAttack => {
    const fin = w.traits.some((t) => t.toLowerCase().includes('finesse'));
    const atkMod = fin ? Math.max(str, dex) : str;
    return {
      id,
      name: w.name,
      group: 'brawling',
      attackBonus: atkMod + prof,
      damageDice: dmgDice,
      damageDie: w.die,
      damageBonus: str + (isMature ? 2 : 0),
      damageType: w.damageType,
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      loaded: true,
      traits: w.traits,
    };
  };

  const weapons: WeaponAttack[] = [makeWeapon(`ac-${preset.subtype.toLowerCase()}-1`, preset.primaryWeapon)];
  if (preset.secondaryWeapon) {
    weapons.push(makeWeapon(`ac-${preset.subtype.toLowerCase()}-2`, preset.secondaryWeapon));
  }

  const companionName = options?.name?.trim() || preset.defaultName;
  const companionSize = isMature ? (preset.size === 'Small' ? 'Medium' : preset.size === 'Medium' ? 'Large' : preset.size) : preset.size;
  const isMount = options?.isMount ?? preset.isMount;

  return {
    id: `comp-ac-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: companionName,
    kind: 'animal_companion',
    subtype: preset.subtype,
    // Mature Animal Companion: grows one size (Small → Medium, Medium → Large).
    size: companionSize,
    isMature,
    isMount,
    supportBenefit: preset.supportBenefit,
    supportEffectKey: preset.supportEffectKey,
    maxHp,
    ac,
    speedFt: preset.speedFt,
    perception: wis + prof,
    vision: preset.vision,
    saves: {
      fortitude: con + prof,
      reflex: dex + prof,
      will: wis + prof,
    },
    skills: {
      acrobatics: dex + prof,
      athletics: str + prof,
      stealth: dex + prof,
      survival: wis + prof,
    },
    weapons,
    specialAbilities: [
      isMature ? 'Mature Companion (1 free Stride/Strike if not Commanded)' : 'Young Companion (2 actions when Commanded)',
      `Support: ${preset.supportBenefit}`,
    ],
    portraitColor: preset.color,
    portraitUrl: resolveCompanionSpriteUri({
      kind: 'animal_companion',
      subtype: preset.subtype,
      name: companionName,
      size: companionSize,
      isMature,
      isMount,
    }),
  };
}

/**
 * Exact PF2e Remastered Level-Scaled Summoner Eidolon Builder (Shares HP Pool with Summoner)
 */
export function createEidolon(
  subtype: string,
  summonerLevel: number,
  summonerMaxHp: number,
  name?: string
): CompanionProfile {
  const preset =
    EIDOLON_PRESETS.find((p) => p.subtype.toLowerCase() === subtype.toLowerCase()) ??
    EIDOLON_PRESETS[0];
  const lvl = Math.max(1, Math.min(20, summonerLevel));
  const atkProf = lvl + (lvl >= 13 ? 6 : lvl >= 5 ? 4 : 2);
  const defProf = lvl + (lvl >= 11 ? 4 : 2);
  // Shared Vigilance (Summoner progression 4mev6, level 3) raises
  // eidolon Perception, not defenses, saves or skill ranks.
  const perceptionProf = lvl + (lvl >= 3 ? 4 : 2);
  const potency = lvl >= 10 ? 2 : lvl >= 2 ? 1 : 0;
  const striking = lvl >= 12 ? 3 : lvl >= 4 ? 2 : 1;

  const ac = preset.acBase + defProf + potency;
  const makeStrike = (
    id: string,
    w: { name: string; die: number; damageType: string; traits: string[] }
  ): WeaponAttack => ({
    id,
    name: w.name,
    group: 'brawling',
    attackBonus: preset.strMod + atkProf + potency,
    damageDice: striking,
    damageDie: w.die,
    damageBonus: preset.strMod + (lvl >= 7 ? 2 : 0),
    damageType: w.damageType,
    propertyRunes: [],
    isRanged: false,
    reachFt: w.traits.some((t) => t.toLowerCase().includes('reach')) ? 10 : 5,
    reload: 0,
    loaded: true,
    traits: w.traits,
  });

  return {
    id: `comp-eid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: name?.trim() || preset.defaultName,
    kind: 'eidolon',
    subtype: preset.subtype,
    size: preset.size,
    maxHp: summonerMaxHp,
    ac,
    speedFt: preset.speedFt,
    perception: preset.wisMod + perceptionProf,
    vision: preset.vision,
    saves: {
      fortitude: preset.conMod + defProf,
      reflex: preset.dexMod + defProf,
      will: preset.wisMod + defProf,
    },
    skills: {
      athletics: preset.strMod + defProf,
      acrobatics: preset.dexMod + defProf,
      intimidation: 2 + defProf,
    },
    weapons: [
      makeStrike(`eid-${preset.subtype.toLowerCase()}-1`, preset.primaryWeapon),
      makeStrike(`eid-${preset.subtype.toLowerCase()}-2`, preset.secondaryWeapon),
    ],
    specialAbilities: preset.specialAbilities,
    portraitColor: preset.color,
    portraitUrl: resolveCompanionSpriteUri({
      kind: 'eidolon',
      subtype: preset.subtype,
      name: name?.trim() || preset.defaultName,
      size: preset.size,
    }),
  };
}

/**
 * Exact PF2e Remastered Familiar Minion Builder
 */
export function createFamiliar(masterLevel: number, masterAc: number, name = 'Pip'): CompanionProfile {
  const lvl = Math.max(1, Math.min(20, masterLevel));
  return {
    id: `comp-fam-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    kind: 'familiar',
    subtype: 'Familiar',
    size: 'Tiny',
    maxHp: lvl * 5,
    ac: masterAc,
    speedFt: 25,
    perception: lvl + 3,
    vision: 'low-light',
    saves: {
      fortitude: lvl + 3,
      reflex: lvl + 4,
      will: lvl + 4,
    },
    skills: {
      acrobatics: lvl + 3,
      stealth: lvl + 4,
    },
    weapons: [],
    specialAbilities: ['Tiny Minion (2 actions when Commanded, does not flank)', 'Touch Spell Delivery / Scout'],
    portraitColor: '#6997B8',
    portraitUrl: resolveCompanionSpriteUri({ kind: 'familiar', subtype: 'Familiar', name, size: 'Tiny' }),
  };
}

/**
 * Rescales an existing Animal Companion, Eidolon, or Familiar when its master levels up,
 * preserving identity (id, name, mount status, custom portrait).
 */
/** Feats whose text makes a companion mature (pinned Foundry archive). Maturity is
 * never granted by level alone; no class feature grants it. "Mature Animal Companion"
 * is the pre-remaster name still found in older imports. */
export const MATURE_COMPANION_FEATS: ReadonlySet<string> = new Set([
  'mature animal companion (druid)', 'mature animal companion (ranger)', 'mature animal companion',
  'mature beastmaster companion', 'mature dragon companion', 'mature trained companion', 'mature megafauna companion',
  'impressive mount', 'impressive unicorn', 'loyal warhorse', 'battle-tested companion',
]);
export function hasMatureCompanionFeat(feats: readonly { name: string; level?: number }[] | undefined, masterLevel: number): boolean {
  return !!feats?.some((f) => MATURE_COMPANION_FEATS.has(f.name.trim().toLowerCase()) && (f.level ?? 0) <= masterLevel);
}
export function rescaleCompanionToLevel(
  comp: CompanionProfile,
  newMasterLevel: number,
  newMasterMaxHp: number,
  newMasterAc: number,
  /** Whether the master has a Mature ... Companion feat (see hasMatureCompanionFeat). */
  mature = comp.isMature ?? false,
  advancedConstruct:ConstructStage|boolean=projectedConstructStage(comp),
  breakthrough:ConstructBreakthrough|undefined=comp.constructBreakthrough,
  revolutionary=!!comp.constructRevolutionary,
  revolution:ConstructRevolution|undefined=comp.constructRevolution
): CompanionProfile {
  const rebuilt =
    comp.kind==='minion'&&validConstructChoice(comp.constructPrototype)
      ? createPrototypeConstruct(comp.id,comp.name,newMasterLevel,comp.constructPrototype,advancedConstruct,breakthrough,revolutionary,revolution)
      : comp.kind === 'eidolon'
      ? createEidolon(comp.subtype, newMasterLevel, newMasterMaxHp, comp.name)
      : comp.kind === 'familiar'
      ? createFamiliar(newMasterLevel, newMasterAc, comp.name)
      : createAnimalCompanion(comp.subtype, newMasterLevel, {
          name: comp.name,
          isMature: mature,
          isMount: comp.isMount,
        });
  const projected=comp.kind==='familiar'
    ? applyFamiliarStats({...rebuilt,subtype:comp.subtype,specialAbilities:comp.specialAbilities??rebuilt.specialAbilities,dailyAbilities:comp.dailyAbilities},newMasterLevel)
    : rebuilt;
  const prevAutoSprite = resolveCompanionSpriteUri(comp);
  const portraitUrl =
    !comp.portraitUrl || (!comp.companionSpriteOverride && isCompanionSpriteUri(comp.portraitUrl) && comp.portraitUrl === prevAutoSprite)
      ? rebuilt.portraitUrl ?? resolveCompanionSpriteUri(projected)
      : comp.portraitUrl;
  return {
    ...projected,
    id: comp.id,
    currentHp:rescaledCompanionHp(comp,projected.maxHp),
    ...(validConstructChoice(comp.constructPrototype)?{constructDestroyed:comp.constructDestroyed,constructBreakage:comp.constructBreakage,constructVitalityAtSeconds:comp.constructVitalityAtSeconds}:{}),
    sheetDetails:comp.sheetDetails,
    tokenArtRequest: comp.tokenArtRequest,
    eidolonArmorBase: comp.kind==='eidolon' && comp.eidolonArmorBase?.version==='native-eidolon-ac-v1' && resolveNativeEidolonSubtype(comp.subtype) ? {version:'native-eidolon-ac-v1',includedPotency:newMasterLevel>=10?2:newMasterLevel>=2?1:0} : undefined,
    portraitUrl,
    companionSpriteOverride:comp.companionSpriteOverride,
  };
}

/** Rest recovery uses the same native preset Constitution as its HP builder.
 * Only recognized ordinary animal profiles are supported; familiar uses the minimum. */
export function recoverOwnedCompanion(comp:CompanionProfile,level:number,days=1):CompanionProfile{
 if(comp.kind==='eidolon'||validConstructChoice(comp.constructPrototype))return comp;
 const preset=ANIMAL_COMPANION_PRESETS.find(p=>p.subtype.toLowerCase()===comp.subtype.toLowerCase());
 const con=comp.kind==='animal_companion'&&preset?preset.conMod+(comp.isMature?1:0):undefined;
 return {...comp,currentHp:recoverCompanionHp(comp,level,con,days)};
}

/**
 * Dynamically spawns a live PF2e Remastered Summoned Minion token on the Flip-Mat!
 * Scales creature level by Spell Rank (Rank 1 = Lvl -1, Rank 2 = Lvl 1, Rank 3 = Lvl 2, Rank 4 = Lvl 3, etc.)
 */
import {startTurnSustainClock} from './rules/effects/durations';

export function createSummonedMinionCombatant(
  summonSubtype: 'animal' | 'elemental' | 'construct' | 'undead' | 'fey',
  spellRank: number,
  master: Combatant,
  spawnX: number,
  spawnY: number,
  zFt: number
): Combatant {
  const rank = Math.max(1, Math.min(10, spellRank));
  // Summon spells (Player Core): max creature level by rank: 1 → -1, 2 → 1, 3 → 2, 4 → 3, then +2 per rank (10 → 15).
  const creatureLevel = rank === 1 ? -1 : rank === 2 ? 1 : rank === 3 ? 2 : rank === 4 ? 3 : rank * 2 - 5;
  // Moderate creature statistics by level (GM Core, Building Creatures), levels -1..15.
  const L = Math.max(-1, Math.min(15, creatureLevel)) + 1;
  const MOD_AC = [14, 15, 15, 17, 18, 20, 21, 23, 24, 26, 27, 29, 30, 32, 33, 35, 36];
  const MOD_ATK = [6, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25, 27, 28];
  const MOD_HP = [8, 15, 20, 30, 45, 60, 75, 95, 115, 135, 155, 175, 195, 215, 235, 255, 275];
  const MOD_SAVE = [5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 18, 19, 20, 22, 23, 25, 26];
  const MOD_DMG_BONUS = [1, 2, 2, 4, 4, 4, 6, 6, 6, 8, 8, 8, 10, 10, 10, 12, 12];
  const scaleAtk = MOD_ATK[L];
  const scaleAc = MOD_AC[L];
  const scaleHp = MOD_HP[L];
  const scaleSave = MOD_SAVE[L];
  const dmgDice = creatureLevel >= 10 ? 3 : creatureLevel >= 4 ? 2 : 1;

  const templates: Record<
    typeof summonSubtype,
    { name: string; speed: number; vision: VisionType; wpnName: string; die: number; dmgType: string; color: string }
  > = {
    animal: { name: rank >= 3 ? 'Summoned Dire Wolf' : 'Summoned Guard Wolf', speed: 35, vision: 'low-light', wpnName: 'Jaws', die: 8, dmgType: 'piercing', color: '#6E9A74' },
    elemental: { name: rank >= 3 ? 'Summoned Living Wildfire' : 'Summoned Ember Wisp', speed: 30, vision: 'darkvision', wpnName: 'Flame Tendril', die: 6, dmgType: 'fire', color: '#D46B3C' },
    construct: { name: rank >= 3 ? 'Summoned Clockwork Soldier' : 'Summoned Animated Broom', speed: 25, vision: 'darkvision', wpnName: 'Brass Slam', die: 8, dmgType: 'bludgeoning', color: '#8A96A8' },
    undead: { name: rank >= 3 ? 'Summoned Skeletal Champion' : 'Summoned Skeletal Guard', speed: 25, vision: 'darkvision', wpnName: 'Scimitar', die: 6, dmgType: 'slashing', color: '#8C7BA6' },
    fey: { name: rank >= 3 ? 'Summoned Dryad Warden' : 'Summoned Sprite Skirmisher', speed: 30, vision: 'low-light', wpnName: 'Thorn Dart', die: 6, dmgType: 'piercing', color: '#58A89A' },
  };

  const tpl = templates[summonSubtype];

  return {
    id: `comb-sum-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: tpl.name,
    side: 'pc',
    level: creatureLevel,
    vision: tpl.vision,
    size: 'Medium',
    x: spawnX,
    y: spawnY,
    zFt,
    maxHp: scaleHp,
    currentHp: scaleHp,
    tempHp: 0,
    ac: scaleAc,
    speedFt: tpl.speed,
    perception: scaleSave,
    initiative: master.initiative,
    saves: { fortitude: scaleSave + 1, reflex: scaleSave, will: scaleSave - 1 },
    skills: { athletics: scaleAtk, acrobatics: scaleSave },
    weapons: [
      {
        id: `sum-wpn-${Date.now()}`,
        name: tpl.wpnName,
        group: 'brawling',
        attackBonus: scaleAtk,
        damageDice: dmgDice,
        damageDie: tpl.die,
        damageBonus: MOD_DMG_BONUS[L],
        damageType: tpl.dmgType,
        propertyRunes: [],
        isRanged: summonSubtype === 'fey',
        rangeIncrementFt: summonSubtype === 'fey' ? 30 : undefined,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: [],
      },
    ],
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    battleMedicineUsedOn: [],
    sneakAttackDice: 0,
    actionsRemaining: 2, // Summoned Minions immediately gain 2 actions when conjured!
    reactionAvailable: false, // Minions cannot use reactions per RAW!
    attacksThisTurn: 0,
    conditions: [],
    heroPoints: 0,
    tokenColor: tpl.color,
    portraitUrl: resolveCompanionSpriteUri({ kind: 'summon', summonCategory: summonSubtype, spellRank: rank, name: tpl.name, size: 'Medium' }),
    subtitle: `Summoned Minion (R${rank})`,
    defeated: false,
    companionKind: 'minion',
    masterCombatantId: master.id,
    isSummoned: true,
    summonSustain:startTurnSustainClock(master.id,10),
    sustainedThisTurn: true,
    commandedThisTurn: true,
  };
}
