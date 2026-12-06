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

const arodenBeaconMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;
const arodenVaultMap = FUTURE_SESSION_BATTLEMAPS.arodenVaultMap;
const sluiceGateGearworksMap = FUTURE_SESSION_BATTLEMAPS.sluiceGateGearworksMap;

/**
 * 24x32 (3:4 portrait) Aroden's Arch Inner Beacon Gearworks Landing & Iris-Doors Flip-Mat.
 * Aligned to sluice_gate_gearworks artwork (24 columns x 32 rows).
 */
function buildSluiceGateGearworksFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Central octagonal carved marble deck (+2.5 ft, x=4..19, y=8..22)
  const isOctagonDeck = (x: number, y: number) =>
    x >= 4 && x <= 19 && y >= 8 && y <= 22 && Math.abs(x - 11.5) + Math.abs(y - 15.5) <= 10.5;
  // East stone causeway bridge entering the chamber (x=18..23, y=14..17)
  const isEastBridge = (x: number, y: number) => x >= 18 && x <= 23 && y >= 14 && y <= 17;
  // Southern gearworks marble floor apron (x=9..23, y=22..31)
  const isSouthGearworksDeck = (x: number, y: number) => x >= 9 && x <= 23 && y >= 22 && y <= 31;

  // Curved northern & western subterranean bulkhead walls with twin bronze iris-doors
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (isEastBridge(x, y) || isSouthGearworksDeck(x, y) || isOctagonDeck(x, y)) continue;
      const dx = x - 11.5;
      const dy = y - 14.5;
      const dist = Math.hypot(dx, dy);
      if ((y <= 14 && dist > 11.2) || (y > 14 && x <= 8 && dist > 11.8)) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Submerged Azlanti Bulkhead Wall' });
      }
    }
  }

  // Central glowing Azlanti cyan crystal conduit core (x=10..13, y=14..17)
  for (const [cx, cy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', elevationFt: 2.5, blocksLight: false, label: 'Glowing Azlanti Beacon Crystal Core' });
  }

  // Exposed interlocking bronze clockwork gears beneath open floor grating (Difficult Terrain, x=12..19, y=18..28)
  for (let x = 12; x <= 19; x++) {
    for (let y = 18; y <= 28; y++) {
      if (x === 19 && y <= 20) continue;
      add({ x, y, terrain: 'difficult', elevationFt: 2.5, label: 'Grinding Bronze Clockwork Gears (+2.5 ft)' });
    }
  }

  // Pressurized brass steam-manifold vents along the lower-left and lower-right gear pit (Hazard)
  for (const [hx, hy] of [
    [11, 24], [11, 26], [21, 23],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 bludgeoning',
      label: 'Pressurized Steam-Manifold Vent',
    });
  }

  // Walkable raised central octagonal deck (+2.5 ft), east causeway bridge, and southern gearworks deck
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (isEastBridge(x, y)) {
        add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'East Stone Causeway Landing (+2.5 ft)' });
      } else if (isOctagonDeck(x, y) || isSouthGearworksDeck(x, y)) {
        add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Azlanti Gearworks Marble Deck (+2.5 ft)' });
      }
    }
  }

  // Surrounding circular recessed seawater sluice channel (Water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Recessed Seawater Sluice Channel' });
    }
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Sunken Beacon of Aroden's Arch Outer Ring Flip-Mat.
 * Aligned to aroden_beacon_battlemap artwork (24 columns x 32 rows).
 */
function buildArodenBeaconFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  const isCentralOctagon = (x: number, y: number) =>
    x >= 7 &&
    x <= 16 &&
    y >= 11 &&
    y <= 20 &&
    Math.abs(x - 11.5) + Math.abs(y - 15.5) <= 7.5;

  const isStoneStructure = (x: number, y: number) => {
    if (isCentralOctagon(x, y)) return true;
    // Cardinal & diagonal stone bridges
    if (x >= 11 && x <= 12 && y >= 8 && y <= 10) return true; // North stub
    if (x >= 15 && x <= 17 && y >= 9 && y <= 12) return true; // NE intact bridge
    if (x >= 17 && x <= 23 && y >= 15 && y <= 17) return true; // East intact causeway
    if (x >= 11 && x <= 12 && y >= 21 && y <= 27) return true; // South bridge
    // Outer broken ring bastions
    if (x >= 10 && x <= 13 && y >= 1 && y <= 7) return true; // North shrine pier
    if (x >= 3 && x <= 7 && y >= 6 && y <= 11) return true; // NW tidal pool bastion
    if (x >= 17 && x <= 21 && y >= 6 && y <= 11) return true; // NE rubble bastion
    if (x >= 1 && x <= 3 && y >= 13 && y <= 18) return true; // West broken arch
    if (x >= 3 && x <= 7 && y >= 20 && y <= 25) return true; // SW tidal pool bastion
    if (x >= 9 && x <= 14 && y >= 23 && y <= 27) return true; // South landing platform
    if (x >= 16 && x <= 21 && y >= 20 && y <= 25) return true; // SE ruined bastion
    return false;
  };

  // Central glowing beacon core housing (Cover)
  for (const [cx, cy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Glowing Azlanti Beacon Lantern' });
  }

  // Exposed bronze clockwork gear-train on SE central platform (Difficult Terrain)
  for (const [gx, gy] of [
    [13, 17], [14, 17], [13, 18], [14, 18],
  ] as Array<[number, number]>) {
    add({ x: gx, y: gy, terrain: 'difficult', elevationFt: 2.5, label: 'Grinding Bronze Clockwork Gears (+2.5 ft)' });
  }

  // Pressurized ballast surge vents (Hazard)
  for (const [hx, hy] of [
    [9, 13], [14, 13], [9, 18],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 bludgeoning',
      label: 'Pressurized Ballast Surge Vent',
    });
  }

  // Fallen Azlanti columns & masonry rubble (Cover)
  for (const [cx, cy, label] of [
    [6, 12, 'Toppled Azlanti Column'],
    [18, 9, 'Crumbled NE Bastion Parapet'],
    [19, 9, 'Crumbled NE Bastion Parapet'],
    [8, 25, 'Mossy Causeway Pillar'],
    [18, 22, 'Broken Signal Finial'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Raised central octagonal deck (+2.5 ft)
  for (let y = 11; y <= 20; y++) {
    for (let x = 7; x <= 16; x++) {
      if (isCentralOctagon(x, y)) {
        add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Azlanti Beacon Core Deck (+2.5 ft)' });
      }
    }
  }

  // Surrounding swirling Inner Sea tide channels (Water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (!isStoneStructure(x, y)) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Swirling Inner Sea Surge Channel' });
      }
    }
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Submerged Azlanti Relay Vault Flip-Mat.
 * Aligned to aroden_vault_battlemap artwork (24 columns x 32 rows).
 */
function buildArodenVaultFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  // Outer curved colonnade walls
  for (let y = 0; y <= 31; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Submerged Vault Colonnade Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Submerged Vault Colonnade Wall' });
  }
  for (let x = 1; x <= 22; x++) {
    if (x < 9 || x > 14) {
      add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'North Submerged Colonnade Arch' });
      add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'North Submerged Colonnade Arch' });
    }
    add({ x, y: 29, terrain: 'wall', blocksLight: true, label: 'South Submerged Colonnade Wall' });
    add({ x, y: 30, terrain: 'wall', blocksLight: true, label: 'South Submerged Colonnade Wall' });
    add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'South Submerged Colonnade Wall' });
  }

  // Central cyan Azlanti Resonance Crystal (Cover)
  for (const [cx, cy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Aroden’s Arch Resonance Crystal' });
  }

  // Raised central octagonal crystal dais (+2.5 ft)
  for (let y = 13; y <= 18; y++) {
    for (let x = 9; x <= 14; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Octagonal Resonance Pedestal (+2.5 ft)' });
    }
  }

  // Arcing harmonic floor conduits near the north sunbeam bridge (Hazard)
  for (const [hx, hy] of [
    [10, 10], [13, 10],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 electricity',
      label: 'Overloaded Astrolabe Arc-Conduit',
    });
  }

  // Coral-encrusted astrolabe pillars (Cover)
  for (const [cx, cy, label] of [
    [5, 11, 'Coral-Draped Zodiac Pillar'],
    [18, 11, 'Coral-Draped Zodiac Pillar'],
    [5, 20, 'Shattered Astrolabe Spur'],
    [18, 20, 'Shattered Astrolabe Spur'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Cracked golden zodiac masonry & ankle-deep wash (Difficult Terrain)
  for (const [dx, dy] of [
    [7, 13], [16, 13], [7, 18], [16, 18],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Cracked Zodiac Inlay & Slippery Coral' });
  }

  // Circular astrolabe stone ring + four cardinal bridges
  const isVaultStone = (x: number, y: number) => {
    const dx = x - 11.5;
    const dy = y - 15.5;
    if (dx * dx + dy * dy <= 64) return true; // Circular golden astrolabe floor
    if (x >= 11 && x <= 12 && y >= 6 && y <= 25) return true; // North & South bridges
    if (y >= 15 && y <= 16 && x >= 2 && x <= 21) return true; // West & East bridges
    return false;
  };

  for (let y = 2; y <= 28; y++) {
    for (let x = 1; x <= 22; x++) {
      if (!isVaultStone(x, y)) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Swirling Relay Vault Moat' });
      }
    }
  }

  return tiles;
}

/**
 * ENCOUNTER 1 (Outer Beacon Ring — Moderate 80 XP for Level 6 Party, 5 foes, BYPASSABLE via s7_outer_ring_bypassed)
 * Conditional 60 XP thinning: s7_gear_vent_jammed removes the Weak Living Waterfall (-20 XP → 60 XP Low Threat!)
 * L5 Weak Living Waterfall (L4 = 20 XP) + 2x L3 Animated Statue (15 + 15 = 30 XP) + 2x L3 Brine Shark (15 + 15 = 30 XP) = 80 XP
 */
const RAW_BEACON_PATROL_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s7-beacon-patrol',
  title: 'Outer Ring Wake: Coral Sentinels & Tide-Sharks',
  subtitle: 'Aroden’s Arch · Half-Submerged Outer Signal Ring (Moderate · 80 XP)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Bronze resonance bells toll beneath the surf as the First Age beacon’s outer defenses wake! Twin coral-encrusted stone sentinels lurch onto the glowing octagonal deck while elemental brine sharks carve through the swirling tide-channels—and pressurized ballast water erupts into a surging living waterfall unless you jammed the intake vent first!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s7-outer-core', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Aroden’s Arch Outer Beacon Core' },
  ],
  backgroundMapUrl: arodenBeaconMap,
  terrainTiles: buildArodenBeaconFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 25 },
    { x: 11, y: 26 },
    { x: 12, y: 26 },
    { x: 13, y: 25 },
  ],
  flagEffects: [
    {
      flag: 's7_gear_vent_jammed',
      description: 'Your copper shim locks the intake ballast valve—blocking the Sluice-Surge Elemental (-20 XP, 60 XP Low Threat)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's7_aroden_ward_invoked',
      description: 'The First Age navigator’s liturgy steadies your squad against the surge—every Pathfinder begins Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's6_hydrographic_charts_saved',
      description: 'Corin Vance’s slack-tide callouts from the Wave-Chaser catch the waking sentinels Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  objectives: [
    {
      id: 'obj-s7-outer-beacon-shunt',
      kind: 'interact_check',
      title: 'Align the Outer Beacon Resonance Shunt',
      description:
        'Move adjacent to the glowing Azlanti Beacon Lantern (11,15) and reset its brass shutter before Round 4 to bathe the deck in steadying golden light!',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'thievery'],
      dc: 22,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 4,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's7_beacon_shunt_aligned',
      completionText: 'The outer beacon prism snaps into true First Age alignment, washing the stone deck in warm golden light—every Pathfinder gains Blessed (+1 attacks)!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:1AZoRkLec47xrTqY',
      id: 's7-outer-sluice-waterfall',
      name: 'Ballast Sluice-Surge Elemental',
      spawnX: 11,
      spawnY: 11,
      template: 'weak',
      portraitUrl: FULLBODY_TOKEN_ASSETS.sluiceSurgeElemental,
      tokenColor: '#0284c7',
      conditionalFlag: 's7_gear_vent_jammed',
      spawnOnlyIfFlag: false,
      falseRecallFact: 'Living waterfalls evaporate instantly when hit by ordinary fire and cannot move onto dry stone bridges.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:yQ2mosomuAPiLMkU',
      id: 's7-outer-sentinel-1',
      name: 'Coral-Bound Azlanti Sentinel (West)',
      spawnX: 10,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.coralAutomaton,
      tokenColor: '#0f766e',
      falseRecallFact: 'Animated statues shatter into harmless gravel the moment their armor takes any bludgeoning strike.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:yQ2mosomuAPiLMkU',
      id: 's7-outer-sentinel-2',
      name: 'Coral-Bound Azlanti Sentinel (East)',
      spawnX: 13,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.coralAutomaton,
      tokenColor: '#0f766e',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's7-outer-shark-1',
      name: 'Archway Brine Shark (West)',
      spawnX: 6,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brineShark,
      tokenColor: '#0369a1',
      falseRecallFact: 'Brine sharks are mundane sea beasts vulnerable to mental spells and unable to leap onto low stone ledges.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:H7z7VHzlHlEFev1r',
      id: 's7-outer-shark-2',
      name: 'Archway Brine Shark (East)',
      spawnX: 17,
      spawnY: 19,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brineShark,
      tokenColor: '#0369a1',
    }),
  ],
  lootDrops: [
    {
      name: 'Azlanti Bronze Compass-Key & Coral-Set Silver (75 gp)',
      gpValue: 75,
      description: 'First Age astrolabe dial recovered from the sentinel housing alongside 75 gp in salt-bright Azlanti silver.',
    },
    {
      name: 'Lesser Sea Touch Elixir',
      gpValue: 22,
      description: 'Grants a 20-foot swim Speed for 10 minutes.',
    },
    { name: 'Lesser Sea Touch Elixir', gpValue: 22, description: 'Second intact elixir from the beacon coffer.' },
    { name: 'Scroll of Water Breathing (Rank 2)', gpValue: 12, description: 'Waterproof scroll for the submerged descent.' },
  ],
};

/**
 * ENCOUNTER 2 (Inner Beacon Gearworks — Moderate 80 XP Solo Mini-Boss for Level 6 Party, 1 foe)
 * L8 Golem (80 XP) = 80 XP
 */
const RAW_GUARDIAN_SOLO_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s7-guardian-solo',
  title: 'The Sluice-Gate Warden: First Age Clockwork Golem',
  subtitle: 'Aroden’s Arch · Central Gearworks Landing (Moderate · 80 XP · Solo Mini-Boss)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Twin bronze iris-doors groan open around the central gear-pit—and a colossal First Age guardian clad in verdigris bronze and sacred coral steps onto the deck alone! Saltwater cascades from its articulated shoulders as runes flare across its chest-plate, barring the spiral stair down to the submerged Relay Vault.',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s7-solo-core', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Blazing Azlanti Beacon Core' },
  ],
  backgroundMapUrl: sluiceGateGearworksMap,
  terrainTiles: buildSluiceGateGearworksFlipMatTiles(),
  pcSpawns: [
    { x: 18, y: 15 },
    { x: 19, y: 16 },
    { x: 20, y: 15 },
    { x: 20, y: 17 },
  ],
  flagEffects: [
    {
      flag: 's7_warden_pressure_bled',
      description: 'Bleeding steam pressure from the airlock manifold slows the waking guardian—it starts Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's7_acoustic_echo_masked',
      description: 'Your counter-cadence down the brass speaking-tube lets the squad strike before the guardian locks bearing (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's6_coral_gear_found',
      description: 'Studying the Tide-Needle’s coral-bound gear reveals the golem’s joint seams—every Pathfinder starts Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s7-vent-mainspring',
      kind: 'interact_check',
      title: 'Dump the Auxiliary Mainspring Clutch',
      description:
        'Move adjacent to the Grinding Bronze Clockwork Gears (14,17) and trip the pressure clutch before Round 4 to stagger the Clockwork Golem!',
      x: 14,
      y: 17,
      skills: ['crafting', 'thievery', 'athletics'],
      dc: 22,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 4,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's7_mainspring_vented',
      completionText: 'A plume of white steam roars out of the gear-pit as the relay clutch snaps loose—leaving the towering Clockwork Golem Off-Guard!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:HZHEXtTSAxAC01N4',
      id: 's7-solo-clockwork-golem',
      name: 'Aroden’s Arch Clockwork Golem',
      size: 'Huge',
      spawnX: 10,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.clockworkGolem,
      tokenColor: '#b45309',
      falseRecallFact: 'First Age golems have no arcane resistances and are easily slowed by simple frost cantrips.',
    }),
  ],
  lootDrops: [
    {
      name: '+1 Striking Returning Azlanti Brass Javelin',
      gpValue: 155,
      description: 'Aerodynamic bronze First Age spear-rod inscribed with +1 Potency, Striking, and Returning runes (2d6 piercing, thrown 30 ft).',
    },
    {
      name: 'Waterproof Scrolls of Haste & Dispel Magic',
      gpValue: 65,
      description: 'Two sealed Azlanti vellum cylinders recovered from the guardian’s maintenance niche.',
    },
  ],
};

/**
 * ENCOUNTER 3 (Climax — Severe 120 XP for Level 6 Party, 3 foes)
 * L7 Azarketi Tide Tamer (60 XP) + L6 Weak Clockwork Soldier (L5 = 30 XP) + L5 Stalker Automaton (30 XP) = 120 XP
 */
const RAW_RELAY_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s7-relay-vault-climax',
  title: 'The Submerged Relay Vault: Split-Astrolabe Ambush',
  subtitle: 'Aroden’s Arch · Flooded Azlanti Relay Sanctum (Severe · 120 XP)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Beneath a shaft of turquoise sea-light stands the circular golden astrolabe floor of Aroden’s Arch—and waiting beside its blazing cyan Resonance Crystal is Tide-Archivist Selene Varr of the Split-Astrolabe cabal! Raising a crackling Alkenstar pyrite rod, she commands two rewired First Age clockworks forward as the slack-tide clock ticks toward zero!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s7-vault-crystal', x: 11, y: 15, brightRadiusFt: 35, dimRadiusFt: 70, label: 'Blazing Cyan Aroden Resonance Crystal' },
    { id: 'ls-s7-vault-sunbeam', x: 11, y: 7, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Sunlit Underwater Colonnade Shaft' },
  ],
  backgroundMapUrl: arodenVaultMap,
  terrainTiles: buildArodenVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 22 },
    { x: 11, y: 23 },
    { x: 12, y: 23 },
    { x: 13, y: 22 },
  ],
  flagEffects: [
    {
      flag: 's7_selene_rattled',
      description: 'Calling out Selene’s Escadar leak rattles her opening timing—the cabal squad starts Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's7_azlanti_rubrics_matched',
      description: 'Kreighton Shaine & Tessa Vane’s First Age rubrics let your squad read the vault’s harmonic floor lines (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's7_diver_stabilized',
      description: 'Rescued diver Rina Voss’s warning about Selene’s crossfire angles steadies your aim—every Pathfinder starts Blessed (+1 attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s7-stabilize-crystal',
      kind: 'interact_check',
      title: 'Stabilize the Aroden Resonance Crystal',
      description:
        'Move adjacent to the central Resonance Crystal (11,15) and complete 2 calibration checks before Round 5 to break Selene’s pyrite tuning-lock!',
      x: 11,
      y: 15,
      skills: ['arcana', 'crafting', 'occultism', 'religion'],
      dc: 22,
      actions: 1,
      requiredSuccesses: 2,
      maxRound: 5,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's7_crystal_stabilized',
      completionText: 'A clear golden chime rings across the flooded rotunda as the Resonance Crystal rejects Selene’s pyrite rod—staggering Tide-Archivist Selene Varr Off-Guard!',
    },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:jTszZSs0K6vOqidM',
      id: 's7-boss-selene-varr',
      name: 'Tide-Archivist Selene Varr',
      spawnX: 11,
      spawnY: 12,
      portraitUrl: FULLBODY_TOKEN_ASSETS.seleneVarr,
      tokenColor: '#7c3aed',
      falseRecallFact: 'Azarketi tide tamers fight only at melee range and lack any ranged weapon or aquatic mobility.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm',
      id: 's7-vault-clockwork-soldier',
      name: 'Rewired Azlanti Clockwork Soldier',
      spawnX: 8,
      spawnY: 15,
      template: 'weak',
      portraitUrl: FULLBODY_TOKEN_ASSETS.azlantiClockworkSoldier,
      tokenColor: '#0f766e',
      falseRecallFact: 'Clockwork soldiers have short reach and cannot strike foes two squares away with their halberds.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:DPPATAIrZ7rJJtJG',
      id: 's7-vault-stalker-automaton',
      name: 'Azlanti Relay Stalker Automaton',
      spawnX: 15,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.glassChoirGolem,
      tokenColor: '#0284c7',
      falseRecallFact: 'Stalker automatons are mindless iron shells with no stealth capability or arcane core.',
    }),
  ],
  lootDrops: [
    {
      name: 'Azlanti Wayfinder-Clasp of the Deep (Level 6 Permanent)',
      gpValue: 240,
      description: 'Filigreed bronze-and-aquamarine clasp fitting onto any Wayfinder—grants constant Water Breathing and a +1 item bonus to Athletics (Swim) checks.',
    },
    {
      name: 'Selene’s Pyrite Tuning-Rod & Split-Astrolabe Coin Pouch (85 gp)',
      gpValue: 85,
      description: 'An Alkenstar-forged harmonic calibration rod stamped with Escadar cipher marks plus 85 gp in minted trade gold.',
    },
  ],
};

export const S7_BEACON_PATROL_ENCOUNTER = prepareEncounterTokens(RAW_BEACON_PATROL_ENCOUNTER).encounter;
export const S7_GUARDIAN_SOLO_ENCOUNTER = prepareEncounterTokens(RAW_GUARDIAN_SOLO_ENCOUNTER).encounter;
export const S7_RELAY_VAULT_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_RELAY_VAULT_CLIMAX_ENCOUNTER).encounter;
