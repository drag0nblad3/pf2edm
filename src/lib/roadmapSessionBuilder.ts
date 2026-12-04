import {
  CampaignChapterSlot,
  CampaignState,
  CombatEncounterData,
  EnemyStatblock,
  ForeshadowingSeed,
  GridTile,
  PfsFaction,
  SessionModule,
  SessionNode,
} from '../types/pf2e';
import { campaignRoadmap, supportsGeneratedSessions } from '../data/campaigns/definitions';
import { resolveBattlemapAsset, resolveGeneratedTokenUrl } from '../data/tokenAssets';
import { prepareSessionAndPartyTokens } from './sessionPrep';

export interface NextSessionTargetInfo {
  sessionNumber: number;
  title: string;
  levelRange: { min: number; max: number };
  region: string;
  ventureCaptain: string;
  premise: string;
  existingSession?: SessionModule;
  roadmapChapter?: CampaignChapterSlot;
}

/**
 * Finds the next chapter/session in the campaign after `afterSessionNumber`
 * (or after the highest completed session if omitted).
 */
export function findNextRoadmapSessionInfo(
  campaign: CampaignState,
  afterSessionNumber?: number
): NextSessionTargetInfo | null {
  const baseline =
    typeof afterSessionNumber === 'number'
      ? afterSessionNumber
      : campaign.completedSessions.length > 0
      ? Math.max(...campaign.completedSessions.map((c) => c.sessionNumber))
      : 0;
  const targetNum = baseline + 1;

  const existing = campaign.sessions.find((s) => s.sessionNumber === targetNum);
  const roadmap = campaignRoadmap(campaign);
  let chapter: CampaignChapterSlot | undefined;
  for (const act of roadmap) {
    const found = act.chapters.find((ch) => ch.sessionNumber === targetNum);
    if (found) {
      chapter = found;
      break;
    }
  }

  if (existing) {
    return {
      sessionNumber: existing.sessionNumber,
      title: existing.title,
      levelRange: existing.levelRange,
      region: existing.golarionRegion,
      ventureCaptain: existing.ventureCaptain,
      premise: existing.summary,
      existingSession: existing,
      roadmapChapter: chapter,
    };
  }

  if (chapter && supportsGeneratedSessions(campaign)) {
    return {
      sessionNumber: chapter.sessionNumber,
      title: chapter.title,
      levelRange: chapter.levelRange,
      region: chapter.region,
      ventureCaptain: chapter.ventureCaptain,
      premise: chapter.premise,
      roadmapChapter: chapter,
    };
  }

  return null;
}

export function findRoadmapChapterByNumber(
  campaign: CampaignState,
  sessionNumber: number
): CampaignChapterSlot | undefined {
  const roadmap = campaignRoadmap(campaign);
  for (const act of roadmap) {
    const found = act.chapters.find((ch) => ch.sessionNumber === sessionNumber);
    if (found) return found;
  }
  return undefined;
}

// PF2e Remastered Level-Based DCs (Levels 0..20)
const PF2E_LEVEL_DC: Record<number, number> = {
  0: 14, 1: 15, 2: 16, 3: 18, 4: 19, 5: 20,
  6: 22, 7: 23, 8: 24, 9: 26, 10: 27, 11: 28,
  12: 30, 13: 31, 14: 32, 15: 34, 16: 35, 17: 36,
  18: 38, 19: 39, 20: 40,
};

function levelDc(level: number): number {
  const clamped = Math.max(0, Math.min(20, Math.round(level)));
  return PF2E_LEVEL_DC[clamped] ?? 16;
}

// PF2e Remastered Creature Building baseline stats scaled smoothly across Levels 1..22
function buildScaledEnemy(params: {
  id: string;
  name: string;
  level: number;
  traits: string[];
  tactics: EnemyStatblock['tactics'];
  weaponName: string;
  damageType: string;
  isRanged?: boolean;
  rangeFt?: number;
  spawnX: number;
  spawnY: number;
  tokenColor: string;
  isBoss?: boolean;
  specialName?: string;
  specialDesc?: string;
}): EnemyStatblock {
  const lvl = Math.max(0, Math.min(22, Math.round(params.level)));
  const isBrute = params.tactics === 'brute';
  const isCaster = params.tactics === 'caster_support';
  const isRanged = Boolean(params.isRanged || params.tactics === 'ranged_skirmisher');

  // PF2e Monster Creation Moderate/High benchmarks
  const baseAc = 15 + Math.floor(lvl * 1.5);
  const ac = isBrute ? baseAc - 1 : isCaster ? baseAc - 2 : baseAc;
  const baseHp = Math.round(16 + lvl * 15 + (lvl >= 10 ? (lvl - 9) * 6 : 0));
  const maxHp = Math.round(
    baseHp * (params.isBoss ? 1.25 : isBrute ? 1.18 : isCaster ? 0.82 : 0.96)
  );
  const attackBonus = 7 + Math.floor(lvl * 1.5) + (params.isBoss ? 1 : 0);
  const damageDice = lvl >= 16 ? 4 : lvl >= 11 ? 3 : lvl >= 4 ? 2 : 1;
  const damageDie = isBrute ? 10 : isCaster ? 6 : 8;
  const damageBonus = Math.max(2, Math.round(lvl * 1.35 + (isBrute ? 3 : 1)));
  const highSave = 7 + Math.floor(lvl * 1.45);
  const modSave = 5 + Math.floor(lvl * 1.35);
  const lowSave = 3 + Math.floor(lvl * 1.2);
  const perception = 6 + Math.floor(lvl * 1.4);
  const rkDc = levelDc(Math.min(20, Math.max(1, lvl)));
  const abilityDc = levelDc(Math.min(20, Math.max(1, lvl))) - 1;

  const portraitUrl = resolveGeneratedTokenUrl({
    id: params.id,
    name: params.name,
    traits: params.traits,
  });

  const abilities: EnemyStatblock['abilities'] = [];
  if (params.specialName && params.specialDesc) {
    abilities.push({
      name: params.specialName,
      actions: 2,
      description: params.specialDesc,
      type: params.isBoss || isCaster ? 'aoe' : 'debuff',
      areaShape: params.isBoss || isCaster ? 'burst' : undefined,
      rangeFt: 30,
      areaRadiusFt: 10,
      saveType: isCaster ? 'will' : 'reflex',
      dc: abilityDc,
      damageFormula: `${damageDice}d6+${Math.max(2, Math.floor(lvl * 0.8))}`,
      damageType: isCaster ? 'mental' : 'force',
      conditionApplied: { name: 'Frightened', value: 1 },
    });
  }

  return {
    id: params.id,
    name: params.name,
    level: lvl,
    traits: params.traits,
    vision: params.traits.some((t) => /undead|construct|aberration|devil/i.test(t))
      ? 'darkvision'
      : 'normal',
    maxHp,
    ac,
    speedFt: isBrute ? 25 : isRanged ? 30 : 25,
    perception,
    saves: {
      fortitude: isBrute ? highSave : isCaster ? lowSave : modSave,
      reflex: isRanged || params.tactics === 'melee_flanker' ? highSave : isBrute ? lowSave : modSave,
      will: isCaster || params.isBoss ? highSave : modSave,
    },
    skills: {
      athletics: isBrute ? highSave : modSave,
      stealth: isRanged || params.tactics === 'melee_flanker' ? highSave : modSave,
      intimidation: params.isBoss ? highSave : modSave,
    },
    weapons: [
      {
        id: `${params.id}-w1`,
        name: params.weaponName,
        group: isRanged ? 'bow' : isBrute ? 'axe' : 'sword',
        attackBonus,
        damageDice,
        damageDie,
        damageBonus,
        damageType: params.damageType,
        propertyRunes: [],
        traits: isRanged ? ['Range 60 ft.'] : isBrute ? ['Forceful'] : ['Agile', 'Finesse'],
        isRanged,
        rangeIncrementFt: isRanged ? params.rangeFt ?? 60 : undefined,
        reachFt: 5,
        reload: 0,
      },
    ],
    abilities,
    hasReactiveStrike: Boolean(params.isBoss || isBrute),
    recallKnowledgeDC: rkDc,
    recallKnowledgeSkills: params.traits.includes('Construct')
      ? ['arcana', 'crafting']
      : params.traits.includes('Undead')
      ? ['religion', 'occultism']
      : params.traits.includes('Aberration')
      ? ['occultism', 'arcana']
      : ['society', 'perception' as never].filter((s) => s !== 'perception') as ['society'],
    tactics: params.tactics,
    spawnX: params.spawnX,
    spawnY: params.spawnY,
    tokenColor: params.tokenColor,
    portraitUrl,
  };
}

interface ChapterTheme {
  mapHint: string;
  skirmishMapHint?: string;
  climaxMapHint?: string;
  ambientLight: CombatEncounterData['ambientLight'];
  faction: PfsFaction;
  scoutName: string;
  scoutTraits: string[];
  scoutWeapon: string;
  bruiserName: string;
  bruiserTraits: string[];
  bruiserWeapon: string;
  casterName: string;
  casterTraits: string[];
  casterWeapon: string;
  bossName: string;
  bossTraits: string[];
  bossWeapon: string;
  bossSpecialName: string;
  bossSpecialDesc: string;
}

function selectChapterTheme(chapter: CampaignChapterSlot): ChapterTheme {
  const region = chapter.region.toLowerCase();
  const title = chapter.title.toLowerCase();
  const titleAndRegion = `${title} ${region}`;

  if (
    chapter.levelRange.min >= 17 ||
    titleAndRegion.includes('starstone') ||
    region.includes('axis') ||
    titleAndRegion.includes('vault of keys') ||
    titleAndRegion.includes('maze of the open road') ||
    region.includes('ascendant court') ||
    title.includes('convergence') ||
    title.includes('crown of the first age')
  ) {
    const isCapstone = chapter.sessionNumber >= 26 || title.includes('crown of the first age');
    const isRiftAssault = chapter.sessionNumber === 24 || title.includes('convergence');
    return {
      mapHint:
        titleAndRegion.includes('maze of the open road') || title.includes('fallen pathfinders')
          ? 'maze_open_road'
          : 'starstone_nexus',
      ambientLight: 'bright',
      faction: 'Vigilant Seal',
      scoutName: isRiftAssault ? 'Planar Rift Fiend' : 'Axiomite Arbiter Scout',
      scoutTraits: isRiftAssault ? ['Fiend', 'Planar'] : ['Monitor', 'Axiomite', 'Planar'],
      scoutWeapon: isRiftAssault ? 'Infernal Rift Greatsword' : 'Harmonic Starlight Spear',
      bruiserName: 'Starstone Echo Warden',
      bruiserTraits: ['Construct', 'Planar'],
      bruiserWeapon: 'Crystal Resonant Halberd',
      casterName: 'Planar Herald of Axis',
      casterTraits: ['Monitor', 'Planar'],
      casterWeapon: 'Axiomatic Lance',
      bossName: isCapstone
        ? 'Starstone Arcane Dragon'
        : isRiftAssault
        ? 'Overlord Planar Rift Fiend'
        : 'Ascended First Age Herald',
      bossTraits: isCapstone
        ? ['Dragon', 'Arcane']
        : isRiftAssault
        ? ['Fiend', 'Planar']
        : ['Monitor', 'Axiomite', 'Planar'],
      bossWeapon: isCapstone
        ? 'Starlight Jaws & Arcane Claws'
        : isRiftAssault
        ? 'Flaming Rift Greatsword'
        : 'Crown-Forged Starlight Halberd',
      bossSpecialName: isCapstone
        ? 'First Age Starlight Breath'
        : 'Starstone Harmonic Convergence',
      bossSpecialDesc: isCapstone
        ? 'Unleashes a torrent of radiant First Age arcane starlight across the harmonic dais.'
        : 'Channels raw First Age ley-line resonance across the nexus dais in a blazing shockwave.',
    };
  }

  if (
    region.includes('alkenstar') ||
    region.includes('mana wastes') ||
    title.includes('smogstack') ||
    title.includes('gunworks') ||
    title.includes('silent sun') ||
    title.includes('quantium') ||
    title.includes('auction')
  ) {
    const isBadlands = titleAndRegion.includes('canyon') || title.includes('silent sun') || region.includes('badlands');
    const isGala = title.includes('auction') || title.includes('quantium') || region.includes('bazaar') || region.includes('embassy');
    const isGunworks = title.includes('gunworks');
    return {
      mapHint: isGala
        ? 'alkenstar_gala'
        : isBadlands
        ? 'mana_wastes_canyon'
        : isGunworks
        ? 'alkenstar_gunworks'
        : 'alkenstar_rail',
      ambientLight: 'dim',
      faction: 'Grand Archive',
      scoutName: 'Alkenstar Saboteur',
      scoutTraits: ['Human', 'Humanoid'],
      scoutWeapon: 'Black-Powder Pistol',
      bruiserName: isBadlands ? 'Mana Wastes Rift Beast' : 'Clockwork Enforcer',
      bruiserTraits: isBadlands ? ['Beast', 'Mutant'] : ['Construct', 'Clockwork'],
      bruiserWeapon: isBadlands ? 'Crystalline Claw & Rift Bite' : 'Steam-Piston Hammer',
      casterName: 'Smog-Ward Alchemist',
      casterTraits: ['Human', 'Humanoid'],
      casterWeapon: 'Alchemical Fire Bomb',
      bossName: isGala ? 'Quantium Nexian Envoy' : 'Split-Astrolabe Overseer',
      bossTraits: ['Human', 'Humanoid'],
      bossWeapon: isGala ? 'Arcane Duelist Rod' : 'Runed Repeating Musket',
      bossSpecialName: isGala ? 'Quantium Counter-Harmonic Pulse' : 'Shrapnel Resonance Burst',
      bossSpecialDesc: isGala
        ? 'Unleashes a tightly focused Nexian arcane wave from a stolen Scrolls-School folio.'
        : 'Detonates a pyrite-sealed black-powder charge tuned to disrupt enemy footing.',
    };
  }

  if (
    region.includes('osirion') ||
    region.includes('sothis') ||
    region.includes('wati') ||
    title.includes('scarab') ||
    title.includes('pharaoh') ||
    titleAndRegion.includes('pillars of the sun')
  ) {
    const isTomb = region.includes('wati') || title.includes('tomb');
    const isObservatory = title.includes('pharaoh') || title.includes('mirror') || region.includes('parched dunes');
    const isPillars = titleAndRegion.includes('pillars');
    return {
      mapHint: isTomb
        ? 'wati_tomb'
        : isPillars
        ? 'pillars_sun'
        : isObservatory
        ? 'pharaoh_observatory'
        : 'sothis_spire',
      ambientLight: isTomb ? 'dim' : 'bright',
      faction: 'Grand Archive',
      scoutName: 'Skeletal Tomb Sentinel',
      scoutTraits: ['Undead', 'Skeleton'],
      scoutWeapon: 'Bronze Khopesh',
      bruiserName: 'Osirian Mummy Guardian',
      bruiserTraits: ['Undead', 'Mummy'],
      bruiserWeapon: 'Wrappings Slam',
      casterName: 'Necropolis Cult Arcanist',
      casterTraits: ['Human', 'Humanoid'],
      casterWeapon: 'Sun-Staff Bolt',
      bossName: isPillars
        ? 'Chief Harmonic Architect'
        : isObservatory
        ? 'Split-Astrolabe Cabal Architect'
        : 'Resonant Tomb Lord',
      bossTraits: isPillars || isObservatory ? ['Human', 'Humanoid'] : ['Undead', 'Mummy'],
      bossWeapon: isPillars || isObservatory ? 'First Age Harmonic Tuning Staff' : 'Gilded Star-Khopesh',
      bossSpecialName: isPillars ? 'Solar Prism Harmonic Cascade' : 'Harmonic Sandstorm Wave',
      bossSpecialDesc: isPillars
        ? 'Focuses the sun-peak monoliths into a blazing Starstone acoustic beam across the obsidian dais.'
        : 'Unleashes a roaring golden harmonic pulse that batters and shakes nearby foes.',
    };
  }

  if (region.includes('azlant') || region.includes('arcadian ocean') || titleAndRegion.includes('abyssal') || title.includes('choir') || chapter.levelRange.min >= 14) {
    return {
      mapHint:
        title.includes('voyage') || region.includes('arcadian ocean')
          ? 'expedition_ship'
          : title.includes('library') || title.includes('talmandor')
          ? 'clockwork_library'
          : 'azlant_choir',
      ambientLight: 'dim',
      faction: 'Vigilant Seal',
      scoutName: 'Faceless Stalker Infiltrator',
      scoutTraits: ['Aberration', 'Amphibious'],
      scoutWeapon: 'Azlanti Glass Blade',
      bruiserName: 'Resonance Construct Sentinel',
      bruiserTraits: ['Construct', 'Clockwork'],
      bruiserWeapon: 'Resonant Halberd',
      casterName: 'Veiled Choir Adept',
      casterTraits: ['Aberration'],
      casterWeapon: 'Psychic Shard',
      bossName: 'Alghollthu Choir Master',
      bossTraits: ['Aberration', 'Aquatic'],
      bossWeapon: 'Harmonic Tentacle Lash',
      bossSpecialName: 'Starstone Discordance',
      bossSpecialDesc: 'Shatters local acoustics with a psychic resonance burst that rattles wills.',
    };
  }

  if (region.includes('diobel') || region.includes('otari') || region.includes('aroden') || region.includes('escadar') || region.includes('inner sea')) {
    const isReef = title.includes('reef') || region.includes('otari');
    const isBeacon = titleAndRegion.includes('aroden') || title.includes('beacon');
    const isEscadar = region.includes('escadar') || title.includes('escadar');
    return {
      mapHint: isBeacon
        ? 'aroden_vault'
        : isEscadar
        ? 'escadar_semaphore'
        : isReef
        ? 'otari_reef'
        : 'diobel_cove',
      skirmishMapHint: isEscadar
        ? 'escadar_fortress'
        : isBeacon
        ? 'aroden_beacon'
        : isReef
        ? 'fogfen_marsh'
        : 'diobel_docks',
      climaxMapHint: !isEscadar && !isBeacon && !isReef ? 'salvage_brig_deck' : undefined,
      ambientLight: 'dim',
      faction: 'Horizon Hunters',
      scoutName: isEscadar ? 'Consortium Harbor Infiltrator' : 'Sea Devil Raider',
      scoutTraits: isEscadar ? ['Human', 'Humanoid'] : ['Humanoid', 'Aquatic'],
      scoutWeapon: isEscadar ? 'Twin Kukri' : 'Barbed Trident',
      bruiserName: isReef
        ? 'Brine Reef Predator'
        : isBeacon
        ? 'Sunken Coral Clockwork Guardian'
        : 'Aspis Dock Bruiser',
      bruiserTraits: isReef
        ? ['Beast', 'Aquatic']
        : isBeacon
        ? ['Construct', 'Clockwork']
        : ['Human', 'Humanoid'],
      bruiserWeapon: isReef
        ? 'Venomous Fangs & Reef Claws'
        : isBeacon
        ? 'Resonance Trident-Halberd'
        : 'Boarding Cutlass',
      casterName: 'Consortium Tide Arcanist',
      casterTraits: ['Human', 'Humanoid'],
      casterWeapon: 'Brine Bolt',
      bossName: isReef
        ? 'Alpha Brine Reef Predator'
        : isBeacon
        ? 'Sunken Coral Clockwork Sovereign'
        : isEscadar
        ? 'Escadar Double-Agent Signal Commander'
        : 'Aspis Salvage Captain',
      bossTraits: isReef
        ? ['Beast', 'Aquatic']
        : isBeacon
        ? ['Construct', 'Clockwork']
        : ['Human', 'Humanoid'],
      bossWeapon: isReef
        ? 'Crushing Salt-Drake Jaws'
        : isBeacon
        ? 'Azlanti Resonance Trident-Halberd'
        : isEscadar
        ? 'Masterwork Naval Rapier'
        : 'Masterwork Boarding Saber',
      bossSpecialName: isReef
        ? 'Tidal Brine Spray'
        : isEscadar
        ? 'Heliograph Harmonic Flare'
        : 'Tuning-Prism Shockwave',
      bossSpecialDesc: isReef
        ? 'Unleashes a pressurized jet of scalding salt spray across the tide-locked cavern.'
        : isEscadar
        ? 'Redirects the semaphore tower’s Starstone relay mirrors in a blinding harmonic pulse.'
        : 'Strikes a salvaged Azlanti tuning prism to unleash a concussive acoustic wave.',
    };
  }

  if (region.includes('cairnlands') || title.includes('wolves') || region.includes('watch-road')) {
    return {
      mapHint: 'cairnlands_watchroad',
      ambientLight: 'dim',
      faction: 'Horizon Hunters',
      scoutName: 'Siege-Hound Construct',
      scoutTraits: ['Construct', 'Clockwork'],
      scoutWeapon: 'Iron Jaws',
      bruiserName: 'Cairnlands Raider',
      bruiserTraits: ['Human', 'Humanoid'],
      bruiserWeapon: 'Rusted Halberd',
      casterName: 'Aspis Field Sapper',
      casterTraits: ['Human', 'Humanoid'],
      casterWeapon: 'Alchemical Bomb',
      bossName: 'Corrupted Alpha Siege-Hound',
      bossTraits: ['Construct', 'Clockwork'],
      bossWeapon: 'Overclocked Fang Maw',
      bossSpecialName: 'Brass Stake Overload',
      bossSpecialDesc: 'Discharges accumulated Ley-line resonance in a jarring shockwave.',
    };
  }

  // Default Absalom / Puddles / Clockwork Quarter theme (e.g. Session 3: The Alkenstar Ledger)
  return {
    mapHint: region.includes('puddles')
      ? 'puddles_transfer'
      : titleAndRegion.includes('clockwork')
      ? 'clockwork_quarter'
      : 'puddles_transfer',
    ambientLight: 'dim',
    faction: 'Grand Archive',
    scoutName: 'Aspis Assassin',
    scoutTraits: ['Human', 'Humanoid'],
    scoutWeapon: 'Twin Kukri',
    bruiserName: 'Aspis Transfer Bruiser',
    bruiserTraits: ['Human', 'Humanoid'],
    bruiserWeapon: 'Heavy Boarding Axe',
    casterName: 'Aspis Ledger Arcanist',
    casterTraits: ['Human', 'Humanoid'],
    casterWeapon: 'Force Dart',
    bossName: 'Aspis Factor & Clockwork Warden',
    bossTraits: ['Human', 'Humanoid'],
    bossWeapon: 'Pyrite-Etched Rapier',
    bossSpecialName: 'Pyrite Seal Flashbang',
    bossSpecialDesc: 'Ignites a smuggling ledger ward that bursts with blinding resonance.',
  };
}

function buildFlipMatTerrain(seedOffset: number): GridTile[] {
  const tiles: GridTile[] = [];
  // Border walls along corners for clean tactical lanes (24x30 Flip-Mat)
  for (let x = 0; x <= 3; x++) {
    for (let y = 0; y <= 3; y++) {
      tiles.push({ x, y, terrain: 'wall', blocksLight: true, label: 'Stone Structure' });
    }
  }
  for (let x = 20; x <= 23; x++) {
    for (let y = 0; y <= 3; y++) {
      tiles.push({ x, y, terrain: 'wall', blocksLight: true, label: 'Stone Structure' });
    }
  }

  // Tactical cover crates/pillars in midfield
  const coverSpots: Array<[number, number]> = [
    [6 + (seedOffset % 2), 11],
    [7 + (seedOffset % 2), 11],
    [16 - (seedOffset % 2), 11],
    [17 - (seedOffset % 2), 11],
    [11, 16],
    [12, 16],
    [8, 20],
    [15, 20],
  ];
  for (const [cx, cy] of coverSpots) {
    tiles.push({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Tactical Cover' });
  }

  // Difficult terrain debris patches
  const rubbleSpots: Array<[number, number]> = [
    [9, 13],
    [10, 13],
    [13, 13],
    [14, 13],
    [10, 18],
    [13, 18],
  ];
  for (const [rx, ry] of rubbleSpots) {
    tiles.push({ x: rx, y: ry, terrain: 'difficult', label: 'Debris & Rubble' });
  }
  return tiles;
}

function buildChapterRuneOrTreasure(level: number, chapterTitle: string): {
  name: string;
  gpValue: number;
  description: string;
} {
  if (level === 3) {
    return {
      name: '+1 Weapon Potency Rune (Transferable)',
      gpValue: 35,
      description: `An etched runestone recovered during ${chapterTitle}. Transfer onto any squad weapon at the Grand Lodge Rune Forge (3.5 gp fee).`,
    };
  }
  if (level === 4) {
    return {
      name: 'Striking Rune (Transferable)',
      gpValue: 65,
      description: `A keen fundamental Striking runestone salvaged during ${chapterTitle}. Transfer onto a squad weapon at the Grand Lodge Rune Forge (6.5 gp fee).`,
    };
  }
  if (level === 5) {
    return {
      name: '+1 Armor Potency Rune (Transferable)',
      gpValue: 160,
      description: `A warding armor runestone recovered during ${chapterTitle}. Etch onto any squad member’s armor at the Grand Lodge Rune Forge (16 gp fee).`,
    };
  }
  if (level === 8) {
    return {
      name: 'Resilient Rune (Transferable)',
      gpValue: 340,
      description: `A fortified Resilient runestone uncovered during ${chapterTitle}. Grants +1 item bonus to saving throws once etched (34 gp fee).`,
    };
  }
  if (level === 10) {
    return {
      name: '+2 Weapon Potency Rune (Transferable)',
      gpValue: 935,
      description: `A masterwork +2 Weapon Potency runestone claimed during ${chapterTitle} (93.5 gp transfer fee).`,
    };
  }
  if (level === 11) {
    return {
      name: '+2 Armor Potency Rune (Transferable)',
      gpValue: 1060,
      description: `A reinforced +2 Armor Potency runestone claimed during ${chapterTitle} (106 gp transfer fee).`,
    };
  }
  if (level === 12) {
    return {
      name: 'Greater Striking Rune (Transferable)',
      gpValue: 1065,
      description: `A potent Greater Striking runestone recovered during ${chapterTitle} (106.5 gp transfer fee).`,
    };
  }
  if (level === 14) {
    return {
      name: 'Greater Resilient Rune (Transferable)',
      gpValue: 3440,
      description: `A Greater Resilient armor runestone recovered during ${chapterTitle} (344 gp transfer fee).`,
    };
  }
  if (level === 16) {
    return {
      name: '+3 Weapon Potency Rune (Transferable)',
      gpValue: 8935,
      description: `A legendary +3 Weapon Potency runestone recovered during ${chapterTitle}.`,
    };
  }
  if (level === 18) {
    return {
      name: '+3 Armor Potency Rune (Transferable)',
      gpValue: 20560,
      description: `A mythic +3 Armor Potency runestone recovered during ${chapterTitle}.`,
    };
  }
  if (level === 19) {
    return {
      name: 'Major Striking Rune (Transferable)',
      gpValue: 31065,
      description: `An apex Major Striking runestone claimed during ${chapterTitle}.`,
    };
  }
  if (level === 20) {
    return {
      name: 'Major Resilient Rune (Transferable)',
      gpValue: 49440,
      description: `A Starstone-tempered Major Resilient runestone claimed during ${chapterTitle}.`,
    };
  }

  const gpValue = Math.round(25 * Math.pow(1.42, Math.max(0, level - 2)));
  return {
    name: `Azlanti Resonance Relic (Tier ${level})`,
    gpValue,
    description: `Calibrated First Age harmonic artifact recovered during ${chapterTitle}; prized by the Grand Archive or easily sold in Absalom.`,
  };
}

/**
 * Generates a complete, immediately playable, PF2e Remastered 500-XP SessionModule
 * directly from any STARSTONE_ECHOES_ROADMAP chapter — requiring ZERO JSON uploads!
 */
export function buildRoadmapSessionModule(
  chapter: CampaignChapterSlot,
  campaign: CampaignState
): SessionModule {
  if (!supportsGeneratedSessions(campaign)) throw new Error('This campaign requires authored or imported sessions.');
  const num = chapter.sessionNumber;
  const lvl = chapter.levelRange.min;
  const dc = levelDc(lvl);
  const theme = selectChapterTheme(chapter);
  const mapUrl = resolveBattlemapAsset(theme.mapHint, num) ?? resolveBattlemapAsset('puddles_transfer');
  const skirmishMapUrl = theme.skirmishMapHint
    ? resolveBattlemapAsset(theme.skirmishMapHint, num) ?? mapUrl
    : mapUrl;
  const climaxMapUrl = theme.climaxMapHint
    ? resolveBattlemapAsset(theme.climaxMapHint, num) ?? mapUrl
    : mapUrl;
  const nextChapter = findRoadmapChapterByNumber(campaign, num + 1);
  const roadmap = campaignRoadmap(campaign);
  const parentAct = roadmap.find((act) =>
    act.chapters.some((ch) => ch.sessionNumber === num)
  );
  const isActFinale = Boolean(
    parentAct &&
      parentAct.chapters[parentAct.chapters.length - 1]?.sessionNumber === num
  );
  const recentChronicle = campaign.completedSessions[campaign.completedSessions.length - 1];
  const continuitySummary = recentChronicle
    ? `Following Session ${recentChronicle.sessionNumber} (${recentChronicle.title}), ${chapter.ventureCaptain} dispatches the squad to ${chapter.region}.`
    : `${chapter.ventureCaptain} dispatches the squad to ${chapter.region} to advance the Starstone Echoes investigation.`;

  const seedId = `seed-s${num}-harmonic-clue`;
  const seeds: ForeshadowingSeed[] = [
    {
      id: seedId,
      title: `Session ${num} Starstone Harmonic Trace`,
      hintText:
        chapter.continuityHooks[0] ??
        `Uncovered fresh coordinates linking ${chapter.region} to the deeper Starstone harmonic network.`,
      originSession: num,
      status: 'seeded',
      triggerFlag: `s${num}_clue_uncovered`,
    },
  ];

  // PF2e Table 10-9 modest per-PC debrief gold scaled smoothly by level
  const debriefGoldPerPc = Math.max(12, Math.round(10 * Math.pow(1.36, Math.max(0, lvl - 2))));
  const skirmishCash = Math.max(10, Math.round(12 * Math.pow(1.32, Math.max(0, lvl - 2))));
  const mainLoot = buildChapterRuneOrTreasure(lvl, chapter.title);

  const nodes: Record<string, SessionNode> = {
    [`node-s${num}-briefing`]: {
      id: `node-s${num}-briefing`,
      type: 'conversation',
      title: `Mission Briefing: ${chapter.title}`,
      location: `${chapter.region} · Pathfinder Staging Point`,
      introNarration: `${continuitySummary}\n\n${chapter.premise}`,
      startTurnId: 'turn-open',
      turns: {
        'turn-open': {
          id: 'turn-open',
          speakerName: chapter.ventureCaptain,
          speakerRole: `${theme.faction} Mission Coordinator`,
          text: `“Agents, glad you’re here. ${chapter.premise} ${chapter.continuityHooks[0] ? `Keep in mind: ${chapter.continuityHooks[0]}` : ''} How do you want to open this operation?”`,
          options: [
            {
              id: `opt-s${num}-tactical`,
              label: 'Scout the perimeter and map enemy rotations first (Stealth / Recon approach)',
              tone: 'Tactical',
              setsFlag: `s${num}_tactical_approach`,
              choice: {
                id: `s${num}_opening_approach`,
                value: 'stealth_recon',
                summary: `Chose a cautious perimeter reconnaissance before striking in ${chapter.title}.`,
                scope: 'party',
                traits: ['cautious', 'tactical'],
              },
              outcomes: {
                success: `${chapter.ventureCaptain} nods approvingly. “Smart. Catching them off-balance will save blood once steel is drawn.”`,
              },
              nextTurnId: 'turn-deploy',
            },
            {
              id: `opt-s${num}-archive`,
              label: 'Cross-reference prior Starstone field notes before departing (Arcana / Archive check)',
              tone: 'Scholarly',
              skill: 'arcana',
              dc,
              setsFlag: `s${num}_archive_briefing`,
              noticesSeedId: seedId,
              choice: {
                id: `s${num}_opening_approach`,
                value: 'archive_prep',
                summary: `Cross-referenced Starstone harmonic notes prior to deploying for ${chapter.title}.`,
                scope: 'party',
                traits: ['curious', 'prepared'],
              },
              outcomes: {
                criticalSuccess: `You pinpoint a precise harmonic frequency in ${chapter.region}—giving your squad crisp initiative timing ahead.`,
                success: `Your archival cross-check highlights the rival faction’s staging markers and confirms a deeper Starstone link.`,
                failure: `The ledgers are fragmented, though ${chapter.ventureCaptain} still marks the primary approach routes on your map.`,
              },
              nextTurnId: 'turn-deploy',
            },
            {
              id: `opt-s${num}-bold`,
              label: 'Move fast before the opposition can burn evidence or relocate',
              tone: 'Bold',
              setsFlag: `s${num}_bold_strike`,
              choice: {
                id: `s${num}_opening_approach`,
                value: 'rapid_strike',
                summary: `Pressed an immediate rapid advance during ${chapter.title} to deny the enemy time to regroup.`,
                scope: 'party',
                traits: ['bold', 'decisive'],
              },
              outcomes: {
                success: `${chapter.ventureCaptain} gestures toward the waiting transport. “Strike hard and fast—leave them no time to scatter.”`,
              },
              nextTurnId: 'turn-deploy',
            },
          ],
        },
        'turn-deploy': {
          id: 'turn-deploy',
          speakerName: chapter.ventureCaptain,
          speakerRole: `${theme.faction} Mission Coordinator`,
          text: `“Supplies are packed and your wayfinders are synchronized. Bring back proof of what’s operating in ${chapter.region}—and watch each other’s backs.”`,
          options: [
            {
              id: `opt-s${num}-depart`,
              label: `Deploy into ${chapter.region}`,
              concludesConversation: true,
              outcomes: {
                success: `The squad checks straps, draws wayfinders, and heads into ${chapter.region}.`,
              },
            },
          ],
        },
      },
      returnNodeId: `node-s${num}-recon`,
      nextNodeId: `node-s${num}-recon`,
      restAvailability: 'full',
      restReason: 'Safe Pathfinder staging point — adjust daily preparations or take a full rest before deploying.',
    },

    [`node-s${num}-recon`]: {
      id: `node-s${num}-recon`,
      type: 'exploration',
      title: `Field Investigation: ${chapter.region}`,
      location: chapter.region,
      narration: `Arriving at the outer perimeter of ${chapter.region}, your squad spots fresh boot tracks, muffled lantern signals, and covert markers tied to the enemy operation. Investigate at least two leads before closing on their forward picket.`,
      allowExplorationActivityPick: true,
      travelMinutes: 30,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: `Enemy pickets patrol the approach into ${chapter.region} — at most 20 minutes (2 short rests) before closing in.`,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Investigate at least 2 field leads before advancing into the picket ambush.',
      hotspots: [
        {
          id: `hs-s${num}-tracks`,
          label: 'Trace Rival Watch Rotations',
          description: 'Study patrol gaps, sightlines, and sentry signals around the perimeter.',
          skill: 'stealth',
          dc,
          setFlagOnSuccess: `s${num}_caught_off_guard`,
          outcomes: {
            criticalSuccess: 'You time the sentry rotation to the second—enemies in the first clash will start Off-Guard!',
            success: 'You map out their blind spots, setting up a decisive opening ambush.',
            failure: 'A loose stone scrapes underfoot; the sentries remain alert, though you still spot their main post.',
          },
        },
        {
          id: `hs-s${num}-glyphs`,
          label: 'Inspect Harmonic Survey Markers',
          description: 'Examine hidden brass pins, pyrite wax seals, or Azlanti rubbings left along the approach.',
          skill: 'society',
          dc,
          setFlagOnSuccess: `s${num}_clue_uncovered`,
          noticesSeedId: seedId,
          outcomes: {
            criticalSuccess: 'You decode the cipher completely, uncovering shipping dates and harmonic triangulation vectors.',
            success: 'You recover partial ledger tallies proving how this operation connects to the wider Starstone conspiracy.',
            failure: 'Most markings are weathered beyond reading, though their orientation clearly points toward the inner sanctum.',
          },
        },
        {
          id: `hs-s${num}-cache`,
          label: 'Salvage Forward Drop-Cache',
          description: 'Search a concealed smuggling compartment tucked behind loose masonry.',
          skill: 'thievery',
          dc,
          lootFound: {
            name: 'Recovered Field Satchel (Lesser Healing Potion)',
            gpValue: 12,
            description: 'Emergency field medicine and cipher notes stashed by enemy couriers.',
          },
          outcomes: {
            criticalSuccess: 'You disarm the needle latch cleanly and pocket an untouched emergency satchel!',
            success: 'You pop the hidden clasp and recover useful field supplies.',
            failure: 'The lock jams and breaks, though you note the compartment’s insignia.',
          },
        },
      ],
      nextNodeId: `node-s${num}-skirmish`,
      nextLabel: 'Advance on the Outer Picket (Moderate Combat)',
    },

    [`node-s${num}-skirmish`]: {
      id: `node-s${num}-skirmish`,
      type: 'combat',
      title: `Outer Picket Clash`,
      location: `${chapter.region} · Outer Approach`,
      encounter: {
        id: `enc-s${num}-skirmish`,
        title: `${chapter.title} · Outer Picket`,
        subtitle: `${chapter.region} · Moderate Encounter`,
        severity: 'Moderate',
        xpReward: 80,
        description: `Hostile lookouts and bruisers move to seal the approach into ${chapter.region}. Break their perimeter line!`,
        gridWidth: 24,
        gridHeight: 30,
        ambientLight: theme.ambientLight,
        backgroundMapUrl: skirmishMapUrl,
        terrainTiles: buildFlipMatTerrain(num),
        pcSpawns: [
          { x: 9, y: 24 },
          { x: 11, y: 24 },
          { x: 13, y: 24 },
          { x: 15, y: 24 },
        ],
        enemies: [
          buildScaledEnemy({
            id: `s${num}-picket-1`,
            name: `${theme.scoutName} A`,
            level: Math.max(0, lvl - 1),
            traits: theme.scoutTraits,
            tactics: 'ranged_skirmisher',
            weaponName: theme.scoutWeapon,
            damageType: 'piercing',
            isRanged: true,
            spawnX: 8,
            spawnY: 11,
            tokenColor: '#B84A39',
          }),
          buildScaledEnemy({
            id: `s${num}-picket-2`,
            name: `${theme.scoutName} B`,
            level: Math.max(0, lvl - 1),
            traits: theme.scoutTraits,
            tactics: 'melee_flanker',
            weaponName: theme.scoutWeapon,
            damageType: 'slashing',
            spawnX: 15,
            spawnY: 12,
            tokenColor: '#9E3D32',
          }),
          buildScaledEnemy({
            id: `s${num}-picket-3`,
            name: theme.bruiserName,
            level: Math.max(0, lvl - 2),
            traits: theme.bruiserTraits,
            tactics: 'brute',
            weaponName: theme.bruiserWeapon,
            damageType: 'bludgeoning',
            spawnX: 12,
            spawnY: 10,
            tokenColor: '#7C4D3A',
          }),
        ],
        lootDrops: [
          {
            name: `${skirmishCash} gp Enemy Field Purse`,
            gpValue: skirmishCash,
            description: 'Stamped trade coin carried by the outer picket.',
          },
        ],
        flagEffects: [
          {
            flag: `s${num}_caught_off_guard`,
            description: 'Your perimeter recon catches the sentries flat-footed (Off-Guard Round 1).',
            effectType: 'enemies_off_guard_round1',
          },
          {
            flag: `s${num}_archive_briefing`,
            description: 'Archival timing grants +2 circumstance bonus to squad Initiative.',
            effectType: 'pc_bonus_initiative',
          },
        ],
      },
      victoryFlag: `s${num}_picket_cleared`,
      victoryNarration: `The outer picket collapses, opening the inner route into the heart of ${chapter.region}. Your squad catches its breath and presses onward.`,
      allowPostCombatRecovery: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Inner guards will notice the missing picket soon — up to 20 minutes (2 short rests) to treat wounds and refocus.',
      nextNodeId: `node-s${num}-gauntlet`,
    },

    [`node-s${num}-gauntlet`]: {
      id: `node-s${num}-gauntlet`,
      type: 'combat',
      title: `Inner Guardhouse Breach`,
      location: `${chapter.region} · Inner Vault Perimeter`,
      encounter: {
        id: `enc-s${num}-gauntlet`,
        title: `${chapter.title} · Inner Guardhouse`,
        subtitle: `${chapter.region} · Moderate Encounter`,
        severity: 'Moderate',
        xpReward: 80,
        description: `Elite defenders and an arcane specialist rally inside the inner perimeter to hold the vault doors shut!`,
        gridWidth: 24,
        gridHeight: 30,
        ambientLight: theme.ambientLight,
        backgroundMapUrl: mapUrl,
        terrainTiles: buildFlipMatTerrain(num + 1),
        pcSpawns: [
          { x: 9, y: 24 },
          { x: 11, y: 25 },
          { x: 13, y: 25 },
          { x: 15, y: 24 },
        ],
        enemies: [
          buildScaledEnemy({
            id: `s${num}-guard-1`,
            name: `${theme.bruiserName} Captain`,
            level: lvl,
            traits: theme.bruiserTraits,
            tactics: 'brute',
            weaponName: theme.bruiserWeapon,
            damageType: 'slashing',
            spawnX: 11,
            spawnY: 11,
            tokenColor: '#993B3B',
          }),
          buildScaledEnemy({
            id: `s${num}-guard-2`,
            name: theme.casterName,
            level: lvl,
            traits: theme.casterTraits,
            tactics: 'caster_support',
            weaponName: theme.casterWeapon,
            damageType: 'force',
            isRanged: true,
            spawnX: 14,
            spawnY: 9,
            tokenColor: '#6D4C9E',
            specialName: 'Harmonic Disruption',
            specialDesc: 'Sends a discordant pulse through the room to rattle advancing Pathfinders.',
          }),
        ],
        lootDrops: [mainLoot],
      },
      victoryFlag: `s${num}_guardhouse_cleared`,
      victoryNarration: isActFinale
        ? `With the inner guardhouse silenced, your squad secures a fortified staging chamber ahead of the sanctum core. Take an overnight bivouac before confronting the Act Finale!`
        : `With the inner guardhouse silenced, the sealed chamber doors groan open—revealing the operation’s commander preparing a final harmonic discharge!`,
      allowPostCombatRecovery: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: isActFinale
        ? 'You can patch up here briefly before securing the pre-climax camp ahead.'
        : 'The commander is charging their final harmonic array — up to 20 minutes (2 short rests) before breaching.',
      nextNodeId: isActFinale ? `node-s${num}-camp` : `node-s${num}-climax`,
    },

    ...(isActFinale
      ? {
          [`node-s${num}-camp`]: {
            id: `node-s${num}-camp`,
            type: 'exploration' as const,
            title: `Pre-Climax Bivouac: Eve of ${chapter.title}`,
            location: `${chapter.region} · Sheltered Staging Camp`,
            narration: `With the inner guardhouse cleared and the sanctum’s outer wards locked from your side, ${chapter.ventureCaptain}’s field team holds the perimeter through the night. Use the Rest drawer for an 8-hour Long Rest (Daily Preparations) to restore full HP, spells, and daily abilities before facing the Extreme Act Finale!`,
            allowExplorationActivityPick: true,
            travelMinutes: 30,
            restAvailability: 'full' as const,
            recommendLongRest: true,
            restReason: 'Secured forward camp ahead of the Act Finale — take an 8-hour Long Rest (Daily Preparations) to enter the Extreme clash at full strength.',
            minHotspotsRequired: 0,
            hotspots: [
              {
                id: `hs-s${num}-camp-prep`,
                label: 'Study Sanctum Harmonic Patterns Before Dawn',
                description: 'Review your captured cipher notes and calibrate your squad’s wayfinders for the final clash.',
                skill: 'arcana' as const,
                dc,
                setFlagOnSuccess: `s${num}_archive_briefing`,
                outcomes: {
                  success: 'You pinpoint the sanctum’s resonant cycle, granting crisp timing (+2 Initiative) in the Extreme finale!',
                  failure: 'The frequency drifts overnight, though your squad still enters well-rested and ready.',
                },
              },
            ],
            nextNodeId: `node-s${num}-climax`,
            nextLabel: `Assault the Sanctum Core (Extreme Act Finale · 160 XP)`,
          },
        }
      : {}),

    [`node-s${num}-climax`]: {
      id: `node-s${num}-climax`,
      type: 'combat',
      title: isActFinale ? `Act Finale: ${chapter.title}` : `Climax: ${chapter.title}`,
      location: `${chapter.region} · Sanctum Core`,
      encounter: {
        id: `enc-s${num}-climax`,
        title: `${chapter.title} · Final Confrontation`,
        subtitle: isActFinale
          ? `${chapter.region} · Extreme Act Finale (160 XP)`
          : `${chapter.region} · Severe Climax (120 XP)`,
        severity: isActFinale ? 'Extreme' : 'Severe',
        xpReward: isActFinale ? 160 : 120,
        description: `${theme.bossName} stands at the heart of the operation, flanked by loyal bodyguards. Defeat them and secure the evidence!`,
        gridWidth: 24,
        gridHeight: 30,
        ambientLight: theme.ambientLight,
        backgroundMapUrl: climaxMapUrl,
        terrainTiles: buildFlipMatTerrain(num + 2),
        pcSpawns: [
          { x: 9, y: 24 },
          { x: 11, y: 24 },
          { x: 13, y: 24 },
          { x: 15, y: 24 },
        ],
        enemies: [
          buildScaledEnemy({
            id: `s${num}-boss`,
            name: theme.bossName,
            level: Math.min(22, isActFinale ? lvl + 2 : lvl + 1),
            traits: theme.bossTraits,
            tactics: 'brute',
            weaponName: theme.bossWeapon,
            damageType: 'piercing',
            spawnX: 12,
            spawnY: 9,
            tokenColor: '#D4A24C',
            isBoss: true,
            specialName: theme.bossSpecialName,
            specialDesc: theme.bossSpecialDesc,
          }),
          buildScaledEnemy({
            id: `s${num}-boss-guard-1`,
            name: isActFinale ? `${theme.scoutName} Vanguard` : `${theme.scoutName} Guard`,
            level: Math.max(0, isActFinale ? lvl : lvl - 1),
            traits: theme.scoutTraits,
            tactics: 'melee_flanker',
            weaponName: theme.scoutWeapon,
            damageType: 'slashing',
            spawnX: 9,
            spawnY: 11,
            tokenColor: '#B84A39',
          }),
          buildScaledEnemy({
            id: `s${num}-boss-guard-2`,
            name: isActFinale ? `${theme.casterName} Lieutenant` : `${theme.casterName} Attendant`,
            level: Math.max(0, isActFinale ? lvl : lvl - 1),
            traits: theme.casterTraits,
            tactics: 'ranged_skirmisher',
            weaponName: theme.casterWeapon,
            damageType: 'force',
            isRanged: true,
            spawnX: 15,
            spawnY: 11,
            tokenColor: '#6D4C9E',
          }),
        ],
        lootDrops: [
          {
            name: `${Math.round(skirmishCash * 1.5)} gp Sealed Operations Coffer`,
            gpValue: Math.round(skirmishCash * 1.5),
            description: 'Encrypted ledgers and trade bullion secured from the commander’s vault.',
          },
        ],
        flagEffects: [
          {
            flag: `s${num}_archive_briefing`,
            description: 'Dawn harmonic calibration grants +2 circumstance bonus to squad Initiative.',
            effectType: 'pc_bonus_initiative',
          },
        ],
      },
      victoryFlag: `s${num}_climax_victory`,
      victoryNarration: `${theme.bossName} falls, and the harmonic instrumentation powers down in a fading chime. Your squad secures the records, tends its wounds, and prepares the report for ${chapter.ventureCaptain}.`,
      noticesSeedOnVictoryId: seedId,
      allowPostCombatRecovery: false,
      nextNodeId: `node-s${num}-debrief`,
    },

    [`node-s${num}-debrief`]: {
      id: `node-s${num}-debrief`,
      type: 'debrief',
      title: `Chronicle Complete: ${chapter.title}`,
      location: `${chapter.region} · Pathfinder Debrief`,
      baseSummary: `${chapter.ventureCaptain} receives your secured ledgers and field testimony from ${chapter.region}. ${chapter.continuityHooks.join(' ')}`,
      xpAward: 500,
      goldAwardPerPc: debriefGoldPerPc,
      reputationAward: 4,
      factionAffected: theme.faction,
      nextArcTeaser: nextChapter
        ? `Next in the Starstone Echoes Chronicle: Session ${nextChapter.sessionNumber} — ${nextChapter.title} (${nextChapter.region}, Level ${nextChapter.levelRange.min}).`
        : 'Your squad stands among the highest-ranking legends of the Pathfinder Society, having carried the Starstone Echoes chronicle to its triumphant end.',
    },
  };

  const rawSession: SessionModule = {
    id: chapter.linkedSessionId ?? `session-${String(num).padStart(2, '0')}-roadmap`,
    schemaVersion: 1,
    sessionNumber: num,
    title: chapter.title,
    subtitle: chapter.sideStoryTag
      ? `${chapter.sideStoryTag} · ${chapter.region}`
      : `Starstone Echoes · Session ${num}`,
    golarionRegion: chapter.region,
    levelRange: chapter.levelRange,
    ventureCaptain: chapter.ventureCaptain,
    summary: chapter.premise,
    continuityNotes: chapter.continuityHooks.join(' '),
    foreshadowingSeeds: seeds,
    reflectionQuestions: [
      {
        id: `ref-s${num}-default`,
        question: `After what you uncovered during ${chapter.title}, what still lingers in your character’s thoughts as you head toward the next lead?`,
        priority: 1,
      },
    ],
    startNodeId: `node-s${num}-briefing`,
    nodes,
    authoredBy: 'builtin',
    createdAt: new Date().toISOString(),
  };

  const activeParty = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));
  return prepareSessionAndPartyTokens(activeParty, rawSession).preparedSession;
}
