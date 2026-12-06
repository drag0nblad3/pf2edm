import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import { diobelCoveMap, salvageBrigDeckMap, buildDiobelCoveFlipMatTiles, buildSalvageBrigDeckFlipMatTiles, RAW_WHARF_SHAKEDOWN_ENCOUNTER, RAW_CUSTOMS_LOCKUP_ENCOUNTER } from './sessionFiveEncounterPart01';

const signalCliffMap = FUTURE_SESSION_BATTLEMAPS.signalCliffMap;

/**
 * 24x32 (3:4 portrait) Diobel Signal Cliff Overlook & Anchorage Channel Flip-Mat.
 * Aligned to signal_cliff_battlemap artwork (24 columns x 32 rows).
 */
function buildSignalCliffFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Wooden smuggler jetty jutting out over the anchorage channel (x=3..10, y=14..16)
  for (let x = 3; x <= 10; x++) {
    for (let y = 14; y <= 16; y++) {
      add({ x, y, terrain: 'open', elevationFt: 0, label: 'Weathered Timber Cove Jetty' });
    }
  }

  // Western anchorage channel water (x=0..9)
  for (let y = 0; y <= 31; y++) {
    const maxWaterX = y <= 13 ? 8 : y <= 24 ? 9 : 8;
    for (let x = 0; x <= maxWaterX; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Diobel Anchorage Channel' });
    }
  }

  // Carved limestone cliff steps rising from cove beach up to signal overlook
  for (const [sx, sy, elev] of [
    [14, 14, 2.5], [15, 14, 2.5], [14, 13, 2.5], [15, 13, 2.5],
    [14, 12, 5], [15, 12, 5], [14, 11, 5], [15, 11, 5],
    [14, 10, 7.5], [15, 10, 7.5], [14, 9, 7.5], [15, 9, 7.5],
    [15, 8, 10], [15, 7, 10], [15, 6, 10],
  ] as Array<[number, number, number]>) {
    add({ x: sx, y: sy, terrain: 'open', elevationFt: elev, label: `Carved Cliff Steps (+${elev} ft)` });
  }

  // Elevated NE Limestone Signal Cliff Overlook (+10 ft; x=16..23, y=1..10)
  // Shutter-lantern beacon tower & timber sniper barricades (Cover on +10 ft ledge)
  for (const [cx, cy, label] of [
    [18, 4, 'Brass Shutter-Lantern Beacon'], [19, 4, 'Brass Shutter-Lantern Beacon'], [20, 4, 'Brass Shutter-Lantern Beacon'],
    [18, 5, 'Brass Shutter-Lantern Beacon'], [19, 5, 'Brass Shutter-Lantern Beacon'], [20, 5, 'Brass Shutter-Lantern Beacon'],
    [17, 7, 'Timber Sniper Barricade'], [17, 8, 'Timber Sniper Barricade'],
    [18, 9, 'Timber Sniper Barricade'], [19, 9, 'Timber Sniper Barricade'],
    [20, 9, 'Timber Sniper Barricade'], [21, 9, 'Timber Sniper Barricade'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', elevationFt: 10, blocksLight: false, label });
  }
  for (let x = 16; x <= 23; x++) {
    for (let y = 0; y <= 10; y++) {
      add({ x, y, terrain: 'open', elevationFt: 10, label: 'Limestone Signal Cliff Ledge (+10 ft)' });
    }
  }

  // Steep impassable limestone cliff faces flanking the stairs & SE cove wall
  for (let y = 0; y <= 10; y++) {
    for (let x = 11; x <= 13; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sheer Limestone Cliff Face' });
    }
  }
  for (let y = 11; y <= 15; y++) {
    for (let x = 16; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Sheer Limestone Cliff Face' });
    }
  }
  for (let y = 21; y <= 31; y++) {
    for (let x = 21; x <= 23; x++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'SE Cove Cliff Bluff' });
    }
  }

  // Cove driftwood logs, canvas cargo tents & smuggler crates (Cover)
  for (const [cx, cy, label] of [
    [13, 19, 'Beached Driftwood Log'], [14, 19, 'Beached Driftwood Log'],
    [17, 17, 'Smuggler Cargo Stack'], [18, 17, 'Smuggler Cargo Stack'], [19, 18, 'Tarped Supply Tent'], [20, 18, 'Tarped Supply Tent'],
    [17, 23, 'Beached Driftwood Log'], [18, 22, 'Beached Driftwood Log'],
    [19, 23, 'Smuggler Crates'], [20, 23, 'Smuggler Crates'],
    [17, 27, 'Tarped Supply Crates'], [18, 27, 'Tarped Supply Crates'], [16, 28, 'Salt-Brine Barrels'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Tidal beach rock pools & wet shingle (Difficult Terrain)
  for (const [dx, dy] of [
    [12, 21], [13, 21], [12, 22], [13, 22], [16, 20], [14, 24], [11, 29], [12, 29],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Slick Tidal Rock Pool' });
  }

  return tiles;
}

const RAW_COVE_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-cove-ambush',
  title: 'Smuggler Cove Tide-Ambush',
  subtitle: 'Diobel Coast · Limestone Surge Cove (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  isAmbush: true,
  description:
    'Half-submerged Azlanti prism runoff has awakened the cove’s own surf! A towering living waterfall surges up from the cliffside tide-pool, flanked by two shimmering brine sharks darting through the midnight swell around the smuggler jetty.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-cove-1', x: 10, y: 16, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Jetty Pitch-Brazier' },
    { id: 'ls-s5-cove-2', x: 19, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Cliff Signal Lantern' },
  ],
  backgroundMapUrl: diobelCoveMap,
  terrainTiles: buildDiobelCoveFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 15, y: 26 },
  ],
  flagEffects: [
    {
      flag: 's5_chase_won',
      description: 'Outrunning the oyster-flat skiffs gives your squad +2 Initiative against the cove tide-ambush!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's5_gozreh_omen',
      description: 'Gozreh’s sea-blessing steadies your strikes against the surging tide (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:1AZoRkLec47xrTqY',
      id: 's5-cove-waterfall-1',
      name: 'Prism-Stirred Living Waterfall',
      spawnX: 9,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.waterElemental,
      tokenColor: '#0284c7',
      falseRecallFact: 'Living waterfalls take double damage from fire spells and shatter immediately when struck by lightning.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-cove-shark-1',
      name: 'Cove Brine Shark (North)',
      spawnX: 5,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brineShark,
      tokenColor: '#0369a1',
      falseRecallFact: 'Brine sharks cannot leave water deeper than 10 feet and flee from loud sonic thunder.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's5-cove-shark-2',
      name: 'Cove Brine Shark (South)',
      spawnX: 5,
      spawnY: 20,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brineShark,
      tokenColor: '#0369a1',
    }),
  ],
  lootDrops: [
    {"name":"Obsidian Goggles","gpValue":150,"description":"+1 item bonus to Perception checks involving sight; see the published activation for darkvision.","equipmentSourceId":"equipment:K7VHhUamFz3kTnm5"},
    {
      name: 'Moderate Frost Vial (x2)',
      gpValue: 20,
      description: 'Alchemical cold bombs dealing 2d6 cold damage, 2 splash, and imposing a -10 ft speed penalty.',
    },
    {
      name: 'Salvaged Black-Pearl Pouch (35 gp)',
      gpValue: 35,
      description: 'Lustrous Kortos oyster pearls recovered from a sunken smuggler net.',
    },
  ],
};

/**
 * ENCOUNTER 4 (Phase II — Moderate 80 XP for Level 5 Party, BYPASSABLE via s5_cove_bypass_ready)
 * L5 Sniper (40 XP) + L5 Giant Moray Eel (40 XP) = 80 XP
 */
const RAW_COVE_PICKET_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-cove-picket',
  title: 'Signal Cliff Picket & Anchorage Channel',
  subtitle: 'Diobel Coast · Smuggler Signal Ledge (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Perched on the elevated limestone signal ledge, an Aspis marksman sights down an iron-stocked arquebus over the cove jetty while a massive, chum-fed moray eel lunges out of the anchorage channel to drag boarders beneath the pier!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-picket-1', x: 19, y: 5, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Shutter-Lantern Beacon' },
    { id: 'ls-s5-picket-2', x: 4, y: 15, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Jetty Mooring Lamp' },
  ],
  backgroundMapUrl: signalCliffMap,
  terrainTiles: buildSignalCliffFlipMatTiles(),
  pcSpawns: [
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 15, y: 26 },
    { x: 14, y: 28 },
  ],
  flagEffects: [
    {
      flag: 's5_semaphore_code',
      description: 'Knowing the Aspis lantern-shutter pattern catches the cliff picket Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:liMzj39g48s8ZtIf',
      id: 's5-picket-sniper-1',
      name: 'Aspis Signal-Cliff Sniper',
      spawnX: 19,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.alkenstarSaboteur,
      tokenColor: '#991b1b',
      falseRecallFact: 'Aspis cliff snipers fire purely silent darts that deal nonlethal poison damage rather than concussive force.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:WamGnH8v0QHz8NFr',
      id: 's5-picket-eel-1',
      name: 'Chum-Fed Giant Moray Eel',
      spawnX: 6,
      spawnY: 19,
      portraitUrl: FULLBODY_TOKEN_ASSETS.giantMorayEel,
      tokenColor: '#065f46',
      falseRecallFact: 'Giant moray eels have venomous bites but cannot grapple or swallow Medium-sized prey whole.',
    }),
  ],
  lootDrops: [
    {
      name: 'Moderate Ghost Charge & Alchemical Oil Set',
      gpValue: 35,
      description: 'Two alchemical flasks packed in waterproof oilskin.',
    },
    {
      name: 'Signal-Officer’s Brass Spyglass & Coin (30 gp)',
      gpValue: 30,
      description: 'Etched maritime spyglass plus 30 gp in Aspis bronze-badge hazard pay.',
    },
  ],
};

/**
 * ENCOUNTER 5 (Phase III Climax — Severe 120 XP Naval Boarding Brawl for Level 5 Party, 5 foes)
 * L6 Ship Captain (60 XP) + L4 Weak Watchmage (30 XP) + 3x L1 Guard Boarding Deckhands (10 + 10 + 10 = 30 XP) = 120 XP
 */
const RAW_GILDED_BARNACLE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s5-gilded-barnacle',
  title: 'Boarding the Gilded Barnacle: The Cracked Tuning Prism',
  subtitle: 'Diobel Anchorage · Salvage Brig Main & Quarterdeck (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Grappling hooks bite into the rail of the Aspis salvage brig "Gilded Barnacle"! Amidships, a cracked Azlanti tuning prism hums inside a salt-crusted iron cage, pulsing waves of sonic static across the wet deck as three armed boarding deckhands charge the waist. On the raised stern quarterdeck, Captain Merek Varnish draws twin boarding sabers beside Consortium Tide Arcanist Veyra!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s5-brig-1', x: 11, y: 15, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Cracked Azlanti Tuning Prism' },
    { id: 'ls-s5-brig-2', x: 11, y: 5, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Stern Quarterdeck Binnacle Lamp' },
    { id: 'ls-s5-brig-3', x: 11, y: 26, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Forecastle Bow Lantern' },
  ],
  backgroundMapUrl: salvageBrigDeckMap,
  terrainTiles: buildSalvageBrigDeckFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
    { x: 14, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's5_crew_divided',
      description: 'Rumors planted at the Barnacle & Bell rattled Captain Varnish’s crew—the enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's5_prism_attuned',
      description: 'Your occult harmonic dampening steadies your footing (+2 Initiative on the boarding deck)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's5_cove_bypass_ready',
      description: 'Slipping past the cove picket unnoticed lets you board with Gozreh’s wind at your backs (+1 Blessed attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s5-stabilize-prism',
      kind: 'interact_check',
      title: 'Stabilize the Cracked Tuning Prism',
      description:
        'Move adjacent to the humming prism cage amidships (11,15) and dampen its sonic fracture twice before Round 5 to neutralize all deck hazards and claim a crystal sliver.',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'occultism', 'thievery'],
      dc: 21,
      actions: 1,
      requiredSuccesses: 2,
      maxRound: 5,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's5_prism_stabilized_midfight',
      bonusLoot: {
        name: 'Resonant Azlanti Prism Sliver',
        gpValue: 30,
        description: 'A thumb-sized crystal shard humming with clean harmonic resonance.',
      },
      completionText: 'The cracked prism’s jagged static smooths into a pure sea-blue chime—all sonic deck hazards neutralize immediately!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:bMKM6SKTBN8M4I8K',
      id: 's5-boss-captain-varnish',
      name: 'Captain Merek Varnish (Aspis Corsair)',
      spawnX: 11,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.salvageCaptain,
      tokenColor: '#9f1239',
      falseRecallFact: 'Captain Varnish fights solely with two-handed boarding pikes and can never disarm opponents.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:SK7BA4K7ALWtfNBe',
      id: 's5-boss-tide-arcanist',
      name: 'Tide Arcanist Veyra',
      spawnX: 14,
      spawnY: 7,
      template: 'weak',
      portraitUrl: FULLBODY_TOKEN_ASSETS.tideArcanist,
      tokenColor: '#1d4ed8',
      falseRecallFact: 'Consortium tide arcanists cannot fight in melee and lose their spells if a target moves adjacent.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-1',
      name: 'Gilded Barnacle Deckhand (Port)',
      spawnX: 9,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.barnacleDeckhand,
      tokenColor: '#64748b',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-2',
      name: 'Gilded Barnacle Deckhand (Starboard)',
      spawnX: 14,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.barnacleDeckhand,
      tokenColor: '#64748b',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
      id: 's5-boss-deckhand-3',
      name: 'Gilded Barnacle Deckhand (Waist)',
      spawnX: 10,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.barnacleDeckhand,
      tokenColor: '#64748b',
    }),
  ],
  lootDrops: [
    {
      name: 'Ring of the Ram (Level 6 Permanent)',
      gpValue: 220,
      description: 'Invested iron ram-head ring that blasts foes with telekinetic force damage and shoves them across decks.',
    },
    {
      name: '+1 Striking Boarding Cutlass',
      gpValue: 100,
      description: 'Well-balanced Aspis officer’s saber etched with +1 Potency and Striking runes (2d6 slashing).',
    },
    {
      name: 'Gilded Barnacle Prize Chest (55 gp)',
      gpValue: 55,
      description: 'Gold Chelish sails, Absalom bullion, and Consortium salvage warrants bound for Escadar.',
    },
  ],
};

export const S5_WHARF_SHAKEDOWN_ENCOUNTER = prepareEncounterTokens(RAW_WHARF_SHAKEDOWN_ENCOUNTER).encounter;
export const S5_CUSTOMS_LOCKUP_ENCOUNTER = prepareEncounterTokens(RAW_CUSTOMS_LOCKUP_ENCOUNTER).encounter;
export const S5_COVE_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_COVE_AMBUSH_ENCOUNTER).encounter;
export const S5_COVE_PICKET_ENCOUNTER = prepareEncounterTokens(RAW_COVE_PICKET_ENCOUNTER).encounter;
export const S5_GILDED_BARNACLE_ENCOUNTER = prepareEncounterTokens(RAW_GILDED_BARNACLE_ENCOUNTER).encounter;
