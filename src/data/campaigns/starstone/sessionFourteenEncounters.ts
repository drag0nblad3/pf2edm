import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const watiTombMap = FUTURE_SESSION_BATTLEMAPS.watiTombMap;
const watiCryptSanctumMap = FUTURE_SESSION_BATTLEMAPS.watiCryptSanctumMap;
const canopicCisternMap = FUTURE_SESSION_BATTLEMAPS.canopicCisternMap;

function buildWatiTombFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Hieroglyphic Sandstone Crypt Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 7, 'Carved Jackal Crypt Pillar'],
    [5, 7, 'Carved Jackal Crypt Pillar'],
    [18, 7, 'Carved Jackal Crypt Pillar'],
    [19, 7, 'Carved Jackal Crypt Pillar'],
    [4, 15, 'Sealed Sandstone Sarcophagus'],
    [5, 15, 'Sealed Sandstone Sarcophagus'],
    [18, 15, 'Sealed Sandstone Sarcophagus'],
    [19, 15, 'Sealed Sandstone Sarcophagus'],
    [4, 21, 'Bronze Resonance Brazier'],
    [5, 21, 'Bronze Resonance Brazier'],
    [18, 21, 'Bronze Resonance Brazier'],
    [19, 21, 'Bronze Resonance Brazier'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 19], [7, 19], [16, 19], [17, 19],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Shattered Canopic Pottery & Drifted Sand' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({ x, y, terrain: 'open', label: 'Wati Acoustic Tomb Flagstone Floor' });
    }
  }

  return tiles;
}

function buildWatiCryptSanctumFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Gilded Pharaonic Sanctum Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [4, 6, 'Turquoise Brazier Column'],
    [5, 6, 'Turquoise Brazier Column'],
    [18, 6, 'Turquoise Brazier Column'],
    [19, 6, 'Turquoise Brazier Column'],
    [4, 14, 'Recessed Sarcophagus Alcove'],
    [5, 14, 'Recessed Sarcophagus Alcove'],
    [18, 14, 'Recessed Sarcophagus Alcove'],
    [19, 14, 'Recessed Sarcophagus Alcove'],
    [4, 21, 'Acoustic Chime Pillar'],
    [5, 21, 'Acoustic Chime Pillar'],
    [18, 21, 'Acoustic Chime Pillar'],
    [19, 21, 'Acoustic Chime Pillar'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (const [dx, dy] of [
    [6, 18], [7, 18], [16, 18], [17, 18],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Recessed Amber Resonance Canal' });
  }

  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: x >= 8 && x <= 14 && y >= 13 && y <= 17 ? 2.5 : 0,
        label:
          x >= 8 && x <= 14 && y >= 13 && y <= 17
            ? 'Gilded Scarab Mosaic Dais (+2.5 ft)'
            : 'Wati Singing Scarab Sanctum Floor',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: HALL OF THE CANOPIC CISTERN (Level 12 Low · 60 XP · 1 Gargantuan Solo Boss · Pure Ooze)
const RAW_S14_CANOPIC_CISTERN_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s14-canopic-cistern',
  title: 'The Canopic Cistern: Primordial Embalming Blob',
  subtitle: 'Wati Necropolis · Alchemical Embalming Vault (Level 12 Low · 1 Gargantuan Solo Boss)',
  severity: 'Low',
  xpReward: 60,
  description:
    'Millennia of spilled alchemical embalming resin and natron salts have congealed inside the sunken western cistern into a Gargantuan, pulsing Carnivorous Blob—its translucent amber mass studded with tarnished gold scarab seals as it surges across the stone flagstones!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s14-cis-1', x: 5, y: 21, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Everflame Crypt Brazier (West)' },
    { id: 'ls-s14-cis-2', x: 18, y: 21, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Everflame Crypt Brazier (East)' },
  ],
  backgroundMapUrl: canopicCisternMap,
  terrainTiles: buildWatiTombFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:d8ePlvZTcfKCa6Fm',
      id: 's14-cistern-carnivorous-blob',
      name: 'Canopic Embalming Carnivorous Blob',
      spawnX: 10,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.carnivorousBlob,
      falseRecallFact: 'Carnivorous Blobs are slow acidic oozes that never split when cut with slashing weapons.',
    }),
  ],
  flagEffects: [
    {
      flag: 's14_cistern_resin_read',
      description: 'Tracing the acidic trail along the natron drain let your squad catch the blob coiled in the basin (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Boots of the Blight',
      gpValue: 1800,
      description: 'Alchemically preserved leather tomb-boots pulled clean from the dissolved ooze.',
      equipmentSourceId: 'equipment:KJoSUpK6kqLXi4K6',
    },
  ],
};

// 2. FIGHT 2: GALLERY OF THE CHANTING SCARABS (Level 12 Moderate · 80 XP · 6 Foes · Pure Undead #1)
const RAW_S14_SCARAB_GALLERY_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s14-scarab-gallery',
  title: 'Gallery of the Chanting Scarabs: The Awakened Choir',
  subtitle: 'Wati Necropolis · Eastern Resonance Gallery (Level 12 Moderate · 6 Undead Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'A hollow choral hum echoes down the carved sandstone hall as six bound guardians rise from the wall niches—a spectral Ghost Mage conducting twin gilded Mummy Pharaohs and three relentless Greater Herexen fanatics!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s14-gal-1', x: 11, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Resonant Scarab Lantern' },
  ],
  backgroundMapUrl: watiTombMap,
  terrainTiles: buildWatiTombFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6',
      id: 's14-gallery-ghost-mage',
      name: 'Gallery Choir Ghost Mage',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.ghostMage,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:Ro49rEZwBLkkoEKE',
      id: 's14-gallery-mummy-west',
      name: 'Gilded Mummy Pharaoh (West)',
      spawnX: 8,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianMummy,
      falseRecallFact: 'Mummy Pharaohs are immune to fire and carry no sandstorm curses.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:Ro49rEZwBLkkoEKE',
      id: 's14-gallery-mummy-east',
      name: 'Gilded Mummy Pharaoh (East)',
      spawnX: 15,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianMummy,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK',
      id: 's14-gallery-herexen-west',
      name: 'Crypt Greater Herexen (West)',
      spawnX: 7,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.greaterHerexen,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK',
      id: 's14-gallery-herexen-center',
      name: 'Crypt Greater Herexen (Center)',
      spawnX: 11,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.greaterHerexen,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK',
      id: 's14-gallery-herexen-east',
      name: 'Crypt Greater Herexen (East)',
      spawnX: 16,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.greaterHerexen,
    }),
  ],
  flagEffects: [
    {
      flag: 's14_tessa_acoustic_chart',
      description: 'Tessa Vane’s Sothis telemetry chart pinpointed the gallery’s dead-echo pockets—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Staff of the Desert Winds (Greater)',
      gpValue: 1750,
      description: 'Gold-banded cedar staff resting atop the eastern scarab plinth.',
      equipmentSourceId: 'equipment:uqbvXACABUJG0ifJ',
    },
  ],
};

// 3. FIGHT 3: ANTECHAMBER OF THE BURIED COURT (Level 12 Moderate · 80 XP · 3 Foes · Pure Undead #2 · Bypassable!)
const RAW_S14_BURIED_COURT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s14-buried-court',
  title: 'Antechamber of the Buried Court: Royal Tomb Watch',
  subtitle: 'Wati Necropolis · Northern Pharaonic Court (Level 12 Moderate · 3 Undead Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Turquoise braziers flare cold as the tomb’s royal honor guard steps down from their alcoves—twin wrathful Unrisen viziers flanked by an incorporeal Ghost Mage sworn to bar anyone who omits the ancient funerary greetings!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s14-crt-1', x: 11, y: 14, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Turquoise Funerary Brazier' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.buriedCourtAntechamberMap,
  terrainTiles: buildWatiCryptSanctumFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6',
      id: 's14-court-unrisen-west',
      name: 'Royal Tomb Unrisen (West)',
      spawnX: 8,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.tombUnrisen,
      falseRecallFact: 'Unrisen are frail skeletal scribes without bone-rending strength.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6',
      id: 's14-court-unrisen-east',
      name: 'Royal Tomb Unrisen (East)',
      spawnX: 15,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.tombUnrisen,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6',
      id: 's14-court-ghost-mage',
      name: 'Buried Court Ghost Mage',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.ghostMage,
    }),
  ],
  flagEffects: [
    {
      flag: 's14_tessa_funerary_seal',
      description: 'Tessa Vane’s Absalom archival seal slows the court guardians’ challenge (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Striking (Greater)',
      gpValue: 1065,
      description: 'Etched sun-steel Greater Striking runestone lifted from the royal offering chest.',
      equipmentSourceId: 'equipment:KCQRFvUgbyclvOGi',
    },
  ],
};

// 4. FIGHT 4: SINGING SCARAB SANCTUM CLIMAX (Level 12 Severe · 120 XP · 3 Foes · Pure Undead #3)
const RAW_S14_SINGING_SCARAB_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s14-singing-scarab-climax',
  title: 'Sanctum of the Singing Scarab: The Sage Who Remembers Earthfall',
  subtitle: 'Wati Necropolis · Inner Acoustic Dais (Level 12 Severe · 3 Undead Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Around the giant lapis-and-gold scarab mosaic hovers a Split-Astrolabe soul-binding censer forcing Sage-Pharaoh Akhet-Ra—an ancient, brilliant Lich who witnessed Earthfall—into agonized combat alongside a Huge shadow-wreathed Vanyver sovereign and a spectral Choir-Cantor Ghost Mage! Shatter the cabal’s binding censer to free the sage’s mind!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s14-clx-1', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Gilded Singing Scarab Dais' },
  ],
  backgroundMapUrl: watiCryptSanctumMap,
  terrainTiles: buildWatiCryptSanctumFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 24 },
    { x: 13, y: 24 },
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:smItqlbr0iuDJ8nL',
      id: 's14-boss-akhet-ra-lich',
      name: 'Sage-Pharaoh Akhet-Ra (Bound Lich)',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.lichPharaoh,
      falseRecallFact: 'Liches possess no paralyzing touch and are vulnerable to cold damage.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:eLoVtQhKwPBUDSRr',
      id: 's14-boss-tomb-vanyver',
      name: 'Tomb-Sovereign Vanyver',
      spawnX: 14,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.tombVanyver,
      falseRecallFact: 'Vanyvers are sluggish terrestrial undead that cannot unleash shadow energies.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6',
      id: 's14-boss-choir-cantor',
      name: 'Choir-Cantor Ghost Mage',
      spawnX: 7,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.ghostMage,
    }),
  ],
  objectives: [
    {
      id: 'obj-s14-shatter-cabal-binding',
      title: 'Shatter the Split-Astrolabe Soul-Binding Censer',
      description:
        'Disrupt the cabal’s brass binding censer bolted to the gilded scarab mosaic at (11,15) to break the compulsion gripping Sage-Pharaoh Akhet-Ra!',
      kind: 'interact_check',
      x: 11,
      y: 15,
      rangeFt: 10,
      skills: ['religion', 'arcana', 'occultism', 'thievery'],
      dc: 30,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's14_akhet_ra_freed',
      completionText:
        'CRACK! The brass soul-binding censer splits in half—releasing a wave of pure golden harmony that staggers the sanctum’s compulsion and leaves Akhet-Ra’s bound form Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's14_scarab_hymn_sung',
      description: 'Sounding the true Pre-Earthfall Scarab Hymn steadies your squad’s hearts—your party starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's14_buried_court_appeased',
      description: 'The appeased Royal Court whispers the sanctum’s echoing blind spots ahead of your entry (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Brilliant',
      gpValue: 2000,
      description: 'Luminous Osirian sun-crystal Brilliant weapon rune bestowed from the inner reliquary.',
      equipmentSourceId: 'equipment:LbdnZFlyLFdAE617',
    },
    {
      name: 'Staff of Healing (Major)',
      gpValue: 1800,
      description: 'Ankh-crowned Major Staff of Healing preserved intact beside the Singing Scarab dais.',
      equipmentSourceId: 'equipment:FTVap8IjoKgCexH7',
    },
  ],
};

export const S14_CANOPIC_CISTERN_ENCOUNTER = prepareEncounterTokens(RAW_S14_CANOPIC_CISTERN_ENCOUNTER).encounter;
export const S14_SCARAB_GALLERY_ENCOUNTER = prepareEncounterTokens(RAW_S14_SCARAB_GALLERY_ENCOUNTER).encounter;
export const S14_BURIED_COURT_ENCOUNTER = prepareEncounterTokens(RAW_S14_BURIED_COURT_ENCOUNTER).encounter;
export const S14_SINGING_SCARAB_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S14_SINGING_SCARAB_CLIMAX_ENCOUNTER).encounter;
