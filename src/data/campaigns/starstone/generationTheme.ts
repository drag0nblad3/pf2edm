import type { CampaignChapterSlot, CombatEncounterData, PfsFaction } from '../../../types/pf2e';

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

export function selectChapterTheme(chapter: CampaignChapterSlot): ChapterTheme {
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
    const isVaultOfKeys = chapter.sessionNumber === 21 || titleAndRegion.includes('vault of keys');
    const isMaze = chapter.sessionNumber === 22 || titleAndRegion.includes('maze of the open road') || title.includes('fallen pathfinders');
    const isAxis = chapter.sessionNumber === 23 || region.includes('axis') || title.includes('axis');
    const isChasm = chapter.sessionNumber === 25 || titleAndRegion.includes('chasm') || title.includes('descent into the starstone');
    return {
      mapHint: isMaze
        ? 'maze_open_road'
        : isVaultOfKeys
        ? 'vault_of_keys'
        : isAxis
        ? 'axis_conjunction'
        : isRiftAssault
        ? 'ascendant_court'
        : isChasm
        ? 'starstone_chasm'
        : 'starstone_nexus',
      ambientLight: 'bright',
      faction: 'Vigilant Seal',
      scoutName: isVaultOfKeys ? 'Split-Astrolabe Siege Agent' : isMaze ? 'Fallen Pathfinder Echo' : isRiftAssault ? 'Planar Rift Fiend' : 'Axiomite Arbiter Scout',
      scoutTraits: isVaultOfKeys ? ['Human', 'Humanoid'] : isMaze ? ['Spirit', 'Planar'] : isRiftAssault ? ['Fiend', 'Planar'] : ['Monitor', 'Axiomite', 'Planar'],
      scoutWeapon: isVaultOfKeys ? 'Runed Siege Spear' : isMaze ? 'Echo-Forged Spear' : isRiftAssault ? 'Infernal Rift Greatsword' : 'Harmonic Starlight Spear',
      bruiserName: 'Starstone Echo Warden',
      bruiserTraits: ['Construct', 'Planar'],
      bruiserWeapon: 'Crystal Resonant Halberd',
      casterName: 'Planar Herald of Axis',
      casterTraits: ['Monitor', 'Planar'],
      casterWeapon: 'Axiomatic Lance',
      bossName: isCapstone
        ? 'Starstone Arcane Dragon'
        : isVaultOfKeys
        ? 'Split-Astrolabe Siege Commander'
        : isMaze
        ? 'Echo of a Fallen Venture-Captain'
        : isRiftAssault
        ? 'Overlord Planar Rift Fiend'
        : 'Ascended First Age Herald',
      bossTraits: isCapstone
        ? ['Dragon', 'Arcane']
        : isVaultOfKeys
        ? ['Human', 'Humanoid']
        : isMaze
        ? ['Spirit', 'Planar']
        : isRiftAssault
        ? ['Fiend', 'Planar']
        : ['Monitor', 'Axiomite', 'Planar'],
      bossWeapon: isCapstone
        ? 'Starlight Jaws & Arcane Claws'
        : isVaultOfKeys
        ? 'Harmonic Siege Halberd'
        : isMaze
        ? 'Chronicle-Bound Halberd'
        : isRiftAssault
        ? 'Flaming Rift Greatsword'
        : 'Crown-Forged Starlight Halberd',
      bossSpecialName: isCapstone
        ? 'First Age Starlight Breath'
        : isVaultOfKeys ? 'Siege Relay Discharge'
        : isMaze ? 'Echo of the Last Expedition'
        : 'Starstone Harmonic Convergence',
      bossSpecialDesc: isCapstone
        ? 'Unleashes a torrent of radiant First Age arcane starlight across the harmonic dais.'
        : isVaultOfKeys ? 'Channels stolen Lodge relay power in a jarring shockwave.'
        : isMaze ? 'Relives the final expedition in a burst of resonant memories.'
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
          : chapter.sessionNumber === 20 || titleAndRegion.includes('abyssal') || title.includes('alghollthu')
          ? 'azlant_abyssal_sanctum'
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

export function buildChapterRuneOrTreasure(level: number, chapterTitle: string): {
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
