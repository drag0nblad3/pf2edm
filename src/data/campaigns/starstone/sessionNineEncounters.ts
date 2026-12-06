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

const alkenstarSlagFlumeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagFlumeMap;
const alkenstarLedgerVaultMap = FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap;
const alkenstarSlagBridgeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagBridgeMap;
const alkenstarCrucibleOverlookMap = FUTURE_SESSION_BATTLEMAPS.alkenstarCrucibleOverlookMap;
const alkenstarGunworksMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGunworksMap;

function buildSlagFlumeFlipMatTiles(): GridTile[] {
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
      if (y <= 4 || y >= 27) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Copper Pressure-Pipe Masonry Wall' });
      }
    }
  }

  for (const [cx, cy] of [
    [19, 9], [20, 9], [2, 19], [3, 19], [1, 22], [21, 18], [22, 18],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', label: 'Vitrified Mana-Wastes Slag Boulder' });
  }

  for (let x = 0; x <= 23; x++) {
    for (let y = 14; y <= 16; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Riveted Iron Slag-Flume Catwalk (+5 ft)' });
    }
  }
  for (let x = 0; x <= 9; x++) {
    add({ x, y: 6, terrain: 'open', elevationFt: 2.5, label: 'North Grated Pipe-Walk' });
    add({ x, y: 24, terrain: 'open', elevationFt: 2.5, label: 'South Grated Pipe-Walk' });
    add({ x, y: 25, terrain: 'open', elevationFt: 2.5, label: 'South Grated Pipe-Walk' });
  }

  for (let y = 5; y <= 26; y++) {
    for (let x = 0; x <= 23; x++) {
      const onNorthBank = y >= 5 && y <= 8;
      const onNeBank = x >= 17 && y >= 5 && y <= 13;
      const onSwBank = x <= 12 && y >= 17 && y <= 26;
      const onSeBank = x >= 19 && y >= 17 && y <= 20;
      const onSouthLip = y >= 24 && y <= 26 && x <= 14;
      if (onNorthBank || onNeBank || onSwBank || onSeBank || onSouthLip) {
        add({ x, y, terrain: 'open', label: 'Cracked Sandstone Canal Bank' });
      }
    }
  }

  for (let y = 5; y <= 26; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'difficult', elevationFt: -2.5, label: 'Bubbling Black Tar & Alchemical Slag Channel' });
    }
  }

  return tiles;
}

function buildLedgerVaultFlipMatTiles(): GridTile[] {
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
      if (x === 0 || x === 23 || y <= 1 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Reinforced Vault Stone Wall' });
      }
    }
  }
  for (const [wx, wy] of [
    [15, 2], [15, 3], [15, 4], [15, 7], [15, 8], [16, 8], [17, 8], [18, 8], [19, 8], [20, 8], [21, 8], [22, 8],
  ] as Array<[number, number]>) {
    add({ x: wx, y: wy, terrain: 'wall', blocksLight: true, label: 'Inner Strongbox Masonry Partition' });
  }

  for (const [cx, cy, label] of [
    [6, 5, 'Vault Factor’s Ledger Desk'],
    [7, 5, 'Vault Factor’s Ledger Desk'],
    [8, 5, 'Vault Factor’s Ledger Desk'],
    [9, 5, 'Vault Factor’s Ledger Desk'],
    [18, 3, 'Gilded Foundry Safe'],
    [19, 3, 'Gilded Foundry Safe'],
    [20, 3, 'Gilded Foundry Safe'],
    [18, 4, 'Gilded Foundry Safe'],
    [19, 4, 'Gilded Foundry Safe'],
    [20, 4, 'Gilded Foundry Safe'],
    [14, 17, 'Stamped Alkenstar Crate Stack'],
    [16, 17, 'Stamped Alkenstar Crate Stack'],
    [16, 20, 'Stamped Alkenstar Crate Stack'],
    [16, 22, 'Stamped Alkenstar Crate Stack'],
    [16, 24, 'Stamped Alkenstar Crate Stack'],
    [8, 21, 'Iron-Bound Pyrite Strongbox'],
    [10, 21, 'Iron-Bound Pyrite Strongbox'],
    [8, 23, 'Iron-Bound Pyrite Strongbox'],
    [10, 23, 'Iron-Bound Pyrite Strongbox'],
    [20, 17, 'Wall-Side Shipping Chest'],
    [20, 20, 'Wall-Side Shipping Chest'],
    [20, 22, 'Wall-Side Shipping Chest'],
    [20, 24, 'Wall-Side Shipping Chest'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 9; y <= 11; y++) {
    for (let x = 2; x <= 22; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Timber Vault Mezzanine Walkway (+5 ft)' });
    }
  }
  for (let y = 12; y <= 20; y++) {
    for (let x = 2; x <= 4; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'West Timber Gallery (+5 ft)' });
    }
  }
  for (let y = 12; y <= 15; y++) {
    for (let x = 7; x <= 12; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Mezzanine Timber Stairway (+2.5 ft)' });
    }
  }

  for (let y = 2; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({ x, y, terrain: 'open', label: 'Reinforced Vault Flagstone Floor' });
    }
  }

  return tiles;
}

function buildSlagBridgeFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (const [cx, cy, label] of [
    [8, 7, 'Iron Coal Hopper'],
    [9, 7, 'Iron Coal Hopper'],
    [8, 8, 'Iron Coal Hopper'],
    [9, 8, 'Iron Coal Hopper'],
    [16, 8, 'East Brass Crane Stanchion'],
    [17, 8, 'East Brass Crane Stanchion'],
    [16, 9, 'East Brass Crane Stanchion'],
    [17, 9, 'East Brass Crane Stanchion'],
    [8, 12, 'Riveted Powder Crates'],
    [8, 13, 'Riveted Powder Crates'],
    [8, 15, 'Heavy Cable Winch'],
    [8, 16, 'Heavy Cable Winch'],
    [8, 19, 'Riveted Powder Crates'],
    [15, 15, 'Mid-Span Coal Hopper'],
    [16, 15, 'Mid-Span Coal Hopper'],
    [15, 16, 'Mid-Span Coal Hopper'],
    [16, 16, 'Mid-Span Coal Hopper'],
    [6, 22, 'West Brass Crane Stanchion'],
    [7, 22, 'West Brass Crane Stanchion'],
    [6, 23, 'West Brass Crane Stanchion'],
    [7, 23, 'West Brass Crane Stanchion'],
    [15, 22, 'South Coal Hopper'],
    [16, 22, 'South Coal Hopper'],
    [15, 23, 'South Coal Hopper'],
    [16, 23, 'South Coal Hopper'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 5; x <= 18; x++) {
      add({
        x,
        y,
        terrain: 'open',
        label: x === 5 || x === 18 ? 'Grated Viaduct Maintenance Walk' : 'Riveted Iron Slag-Viaduct Deck',
      });
    }
  }

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({
        x,
        y,
        terrain: 'hazard',
        elevationFt: -15,
        hazardDC: 25,
        hazardDamage: '2d8 fire',
        label: 'Molten Slag Chasm Drop-Off',
      });
    }
  }

  return tiles;
}

function buildCrucibleOverlookFlipMatTiles(): GridTile[] {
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
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Soot-Darkened Crucible Masonry Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [2, 2, 'NW Smelting Furnace'],
    [6, 2, 'North Smelting Furnace'],
    [17, 2, 'North Smelting Furnace'],
    [21, 2, 'NE Smelting Furnace'],
    [6, 24, 'Stacked Skymetal Ingots'],
    [7, 24, 'Stacked Skymetal Ingots'],
    [6, 25, 'Stacked Skymetal Ingots'],
    [16, 24, 'Stacked Skymetal Ingots'],
    [17, 24, 'Stacked Skymetal Ingots'],
    [17, 25, 'Stacked Skymetal Ingots'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 7; y <= 24; y++) {
    add({ x: 11, y, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
    add({ x: 12, y, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
  }
  for (let x = 4; x <= 19; x++) {
    add({ x, y: 15, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
    add({ x, y: 16, terrain: 'open', elevationFt: 2.5, label: 'Riveted Steel Crucible Gantry (+2.5 ft)' });
  }

  for (let y = 11; y <= 20; y++) {
    for (let x = 7; x <= 16; x++) {
      if (Math.hypot(x - 11.5, y - 15.5) <= 4.1) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -5,
          hazardDC: 25,
          hazardDamage: '2d10 fire',
          label: 'Sunken Molten Adamantine Crucible Vat',
        });
      }
    }
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({ x, y, terrain: 'open', label: 'Crucible Hall Flagstone & Iron Deck' });
    }
  }

  return tiles;
}

function buildGunworksFoundryFlipMatTiles(): GridTile[] {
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
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Grand Gunworks Exterior Wall' });
      }
    }
  }

  for (const [hx, hy] of [
    [3, 9], [4, 9], [3, 12], [4, 12], [3, 15], [4, 15], [3, 18], [4, 18], [3, 21], [4, 21],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 25,
      hazardDamage: '2d8 fire',
      label: 'Glowing Foundry Smelting Crucible',
    });
  }

  for (const [cx, cy, label] of [
    [11, 6, 'Rifling Workbench'],
    [12, 6, 'Rifling Workbench'],
    [13, 6, 'Rifling Workbench'],
    [11, 11, 'Heavy Gear-Press Machine'],
    [12, 11, 'Heavy Gear-Press Machine'],
    [13, 11, 'Heavy Gear-Press Machine'],
    [11, 12, 'Heavy Gear-Press Machine'],
    [12, 12, 'Heavy Gear-Press Machine'],
    [13, 12, 'Heavy Gear-Press Machine'],
    [11, 13, 'Heavy Gear-Press Machine'],
    [12, 13, 'Heavy Gear-Press Machine'],
    [13, 13, 'Heavy Gear-Press Machine'],
    [11, 17, 'Gunsmith Assembly Bench'],
    [12, 17, 'Gunsmith Assembly Bench'],
    [11, 21, 'Munitions Packing Table'],
    [12, 21, 'Munitions Packing Table'],
    [12, 22, 'Munitions Packing Table'],
    [17, 7, 'Steel Blast Partition'],
    [18, 7, 'Steel Blast Partition'],
    [17, 13, 'Steel Blast Partition'],
    [18, 13, 'Steel Blast Partition'],
    [20, 20, 'Brass Lens-Grinding Lathe'],
    [21, 20, 'Brass Lens-Grinding Lathe'],
    [20, 25, 'Brass Lens-Grinding Lathe'],
    [21, 25, 'Brass Lens-Grinding Lathe'],
    [11, 29, 'South Armorers Bench'],
    [12, 29, 'South Armorers Bench'],
    [13, 29, 'South Armorers Bench'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({ x, y, terrain: 'open', label: 'Grand Gunworks Flagstone & Iron Grate Floor' });
    }
  }

  return tiles;
}

// 1. FIGHT 1: MANA WASTES SLAG-FLUME INTAKE (Moderate 80 XP · 3 Enemies)
const RAW_S9_SLAG_FLUME_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-slag-flume',
  title: 'Mana Wastes Runoff: Tar & Magic-Eaters',
  subtitle: 'Alkenstar · Subterranean Gunworks Slag-Flume (Level 8 Moderate · 3 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Riveted iron catwalks span a bubbling canal of black tar and amber alchemical slag where a Huge Living Tar ooze and two magic-hungry Mana Wastes Dweomercats stalk intruders!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s9-flume-1', x: 11, y: 12, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Glowing Amber Slag Pool' },
    { id: 'ls-s9-flume-2', x: 14, y: 20, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Lower Slag Runoff Glow' },
  ],
  backgroundMapUrl: alkenstarSlagFlumeMap,
  terrainTiles: buildSlagFlumeFlipMatTiles(),
  pcSpawns: [
    { x: 3, y: 14 },
    { x: 5, y: 14 },
    { x: 3, y: 15 },
    { x: 5, y: 15 },
    { x: 3, y: 16 },
    { x: 5, y: 16 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:EWYXtfIQYhUbWK4R',
      id: 's9-flume-living-tar',
      name: 'Slag-Channel Living Tar',
      spawnX: 11,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sewerOoze,
      falseRecallFact: 'Living Tar oozes freeze solid and shatter when struck by ordinary slashing blades.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Of7WVNrWgvkwctfE',
      id: 's9-flume-dweomercat-alpha',
      name: 'Mana-Wastes Dweomercat Stalker',
      spawnX: 17,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dweomercat,
      falseRecallFact: 'Dweomercats flee whenever targeted by arcane or primal spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:Of7WVNrWgvkwctfE',
      id: 's9-flume-dweomercat-mate',
      name: 'Slag-Runoff Dweomercat',
      template: 'weak',
      spawnX: 18,
      spawnY: 7,
      portraitUrl: FULLBODY_TOKEN_ASSETS.dweomercat,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-flume-valve',
      title: 'Crank the Copper Coolant Relief Valve',
      description: 'Turn the heavy brass valve wheel on the north bank at (14,6) to flush cool water over the tar channel and free a jammed Split-Astrolabe crate!',
      kind: 'interact_check',
      x: 14,
      y: 6,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'survival'],
      dc: 24,
      requiredSuccesses: 2,
      tacticalReward: 'pc_blessed',
      setsFlagOnComplete: 's9_flume_manifest_recovered',
      completionText: 'Coolant bursts through the flume! You hook out a scorched pyrite-sealed foundry crate listing the night-shift vault guard schedule!',
    },
  ],
  lootDrops: [
    {"name":"Sturdy Shield (Lesser)","gpValue":360,"description":"Reinforced dwarven steel shield.","equipmentSourceId":"equipment:nDZX25OwoN0Imrq6"},
    {"name":"Stabilized Alchemical Reagents","gpValue":180,"description":"Foundry-grade alchemical materials recovered from the pyrite crate."},
  ],
};

// 2. FIGHT 2: ALKENSTAR LEDGER VAULT BROKERS (Moderate 80 XP · 2 Enemies)
const RAW_S9_LEDGER_VAULT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-ledger-vault',
  title: 'The Pyrite Ledger Vault: Planar Auditors',
  subtitle: 'Alkenstar · Grand Gunworks Restricted Vault (Level 8 Moderate · 2 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Inside the timber-mezzanined Restricted Ledger Vault, a contract-bound Axiomite monitor and a silk-veiled Denizen of Leng broker audit crates stamped with the Split-Astrolabe’s pyrite seal!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-vault-1', x: 7, y: 3, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Vault Desk Lamp' },
    { id: 'ls-s9-vault-2', x: 20, y: 13, brightRadiusFt: 20, dimRadiusFt: 40, label: 'East Brazier' },
    { id: 'ls-s9-vault-3', x: 20, y: 27, brightRadiusFt: 20, dimRadiusFt: 40, label: 'SE Brazier' },
  ],
  backgroundMapUrl: alkenstarLedgerVaultMap,
  terrainTiles: buildLedgerVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 12, y: 28 },
    { x: 14, y: 28 },
    { x: 10, y: 29 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7v1gykqjBO1YHDfu',
      id: 's9-vault-axiomite',
      name: 'Contract-Bound Axiomite Auditor',
      spawnX: 11,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
      falseRecallFact: 'Axiomites are simple clockwork constructs vulnerable to rust and electricity.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:RLpV0XLGZJWjtEYT',
      id: 's9-vault-denizen-leng',
      name: 'Silk-Veiled Denizen of Leng Broker',
      spawnX: 11,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.osirianCultist,
      falseRecallFact: 'Denizens of Leng are frail human merchants relying solely on hired guards.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-vault-safe',
      title: 'Crack the Brass Foundry Strongbox',
      description: 'Bypass the triple-tumbler brass vault box on the upper landing at (17,5) to extract the syndicate’s master shipping ledger!',
      kind: 'interact_check',
      x: 17,
      y: 5,
      rangeFt: 10,
      skills: ['thievery', 'crafting', 'society'],
      dc: 25,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's9_master_ledger_secured',
      completionText: 'Tumblers click open! Inside lies the complete pyrite-coin audit tying Alkenstar’s Grand Gunworks straight to a Nexian envoy and a desert canyon test-site!',
    },
  ],
  flagEffects: [
    {
      flag: 's8_counter_signal_sent',
      description: 'Your Session 8 counter-harmonic pulse scrambled the vault’s pyrite receiving chime—the planar brokers start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's9_infiltration_clean',
      description: 'Slipping past the Gunworks security rings undetected grants your entire squad +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {"name":"Denizen’s Planar Silk","gpValue":430,"description":"Rare iridescent Leng-woven silk recovered from the broker."},
    {"name":"Cindergrass Cloak","gpValue":250,"description":"Grants fire resistance 5; use the published cloak activation.","equipmentSourceId":"equipment:99B5wzvBZ8jZ4Ie7"},
    {
      name: 'Stamped Alkenstar Platinum Ingots & Vault Bonds',
      gpValue: 340,
      description: 'Cleanly minted Grand Duchy bullion seized from the syndicate’s laundered strongbox.',
    },
  ],
};

// 3. FIGHT 3: SLAG-BRIDGE VIADUCT APPROACH (Moderate 80 XP · 5 Enemies)
const RAW_S9_SLAG_BRIDGE_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-slag-bridge',
  title: 'Span of Fire: The Slag-Bridge Viaduct',
  subtitle: 'Alkenstar · High Foundry Slag-Chasm Bridge (Level 8 Moderate · 5 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Orange molten glare rises from deep slag trenches on either side of the riveted iron viaduct where a three-headed Chimera and four soot-crusted Gargoyles block the approach to the Skymetal Crucible!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-bridge-1', x: 4, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'West Molten Slag Chasm' },
    { id: 'ls-s9-bridge-2', x: 19, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'East Molten Slag Chasm' },
  ],
  backgroundMapUrl: alkenstarSlagBridgeMap,
  terrainTiles: buildSlagBridgeFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 10, y: 29 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:bVn0EUj4xrOWjtna',
      id: 's9-bridge-chimera',
      name: 'Smog-Touched Viaduct Chimera',
      spawnX: 11,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.viaductChimera,
      falseRecallFact: 'Chimeras can only attack with one head per round and lack flight.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-1',
      name: 'Soot-Crusted Gargoyle (North Hopper)',
      spawnX: 10,
      spawnY: 6,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-2',
      name: 'Soot-Crusted Gargoyle (East Crane)',
      spawnX: 14,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-3',
      name: 'Soot-Crusted Gargoyle (Mid Hopper)',
      spawnX: 13,
      spawnY: 17,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:cvfIkEF6xmWn2soN',
      id: 's9-bridge-gargoyle-4',
      name: 'Soot-Crusted Gargoyle (West Crates)',
      spawnX: 10,
      spawnY: 18,
      portraitUrl: FULLBODY_TOKEN_ASSETS.sootGargoyle,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-bridge-crane',
      title: 'Swing the Brass Gantry Crane Boom',
      description: 'Release the clutch on the west brass crane at (9,22) to swing a heavy slag-bucket right through the foundry’s locked blast shutter!',
      kind: 'interact_check',
      x: 9,
      y: 22,
      rangeFt: 10,
      skills: ['athletics', 'crafting', 'acrobatics'],
      dc: 24,
      requiredSuccesses: 2,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's9_blast_shutter_breached',
      completionText: 'BOOM! The counterweight bucket slams the crucible doors wide open—rattling the bridge beasts and granting direct high-ground entry into the Skymetal Crucible!',
    },
  ],
  lootDrops: [
    {"name":"Weapon Potency (+1)","gpValue":35,"description":"Fundamental weapon runestone.","equipmentSourceId":"equipment:DKWuJb2rSgiotOG7"},
    {"name":"Striking","gpValue":65,"description":"Fundamental weapon runestone.","equipmentSourceId":"equipment:DxCuJKynlnMQZHgp"},
    {"name":"Shock","gpValue":500,"description":"Published shock property rune.","equipmentSourceId":"equipment:NVst7e69agGG9Qwd"},
    {"name":"Weapon-Grade Alchemical Oils","gpValue":20,"description":"Two sealed foundry oil flasks."},
  ],
};

// 4. FIGHT 4: SKYMETAL CRUCIBLE OVERLOOK (Severe 120 XP · 4 Enemies)
const RAW_S9_CRUCIBLE_OVERLOOK_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-crucible-overlook',
  title: 'The Skymetal Crucible: Wyrm of Adamantine',
  subtitle: 'Alkenstar · Grand Gunworks Crucible Hall (Level 8 Severe · 4 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Four steel gantries bridge a sunken vat of glowing molten adamantine where a skymetal-fed Young Adamantine Dragon and three blazing Striding Fires guard the path to Furnace Hall Seven!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-cruc-1', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Molten Adamantine Crucible Vat' },
  ],
  backgroundMapUrl: alkenstarCrucibleOverlookMap,
  terrainTiles: buildCrucibleOverlookFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
    { x: 10, y: 29 },
    { x: 12, y: 29 },
    { x: 14, y: 29 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:CXoAvRxBt3bJ5IZQ',
      id: 's9-cruc-adamantine-dragon',
      name: 'Skymetal-Fed Young Adamantine Dragon',
      spawnX: 11,
      spawnY: 8,
      portraitUrl: FULLBODY_TOKEN_ASSETS.adamantineDragon,
      falseRecallFact: 'Adamantine Dragons are soft-scaled spellcasters vulnerable to non-magical bludgeoning blows.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
      id: 's9-cruc-striding-fire-west',
      name: 'Crucible Striding Fire (West Gantry)',
      spawnX: 5,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
      id: 's9-cruc-striding-fire-east',
      name: 'Crucible Striding Fire (East Gantry)',
      spawnX: 18,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:qdelXqVZKfk1MlAB',
      id: 's9-cruc-striding-fire-north',
      name: 'Crucible Striding Fire (North Rim)',
      spawnX: 15,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.arcaneElemental,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-crucible-hood',
      title: 'Drop the Cast-Iron Crucible Damper Hood',
      description: 'Trip the foundry chain-lock on the east furnace wall at (19,11) to cap the glowing skymetal flare and claim an unmelted adamantine tuning bar!',
      kind: 'interact_check',
      x: 19,
      y: 11,
      rangeFt: 10,
      skills: ['athletics', 'arcana', 'nature'],
      dc: 25,
      requiredSuccesses: 2,
      tacticalReward: 'disable_hazards',
      setsFlagOnComplete: 's9_adamantine_bar_claimed',
      completionText: 'The heavy iron hood clangs down, capping the molten vat hazard and dropping a pure skymetal bar straight into your hands for Master Bruga’s dampener!',
    },
  ],
  flagEffects: [
    {
      flag: 's9_blast_shutter_breached',
      description: 'Breaching the blast shutter from the Slag-Bridge caught the crucible guardians mid-smelt—your squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {"name":"Unmelted Skymetal Resonator Ingot","gpValue":40,"description":"Rare adamantine-alloy resonance bar."},
    {"name":"Arboreal Boots (Greater)","gpValue":700,"description":"Greater scout boots; +2 item bonus to Acrobatics, plant terrain benefit and climb Speed.","equipmentSourceId":"equipment:rRAx62TLPTZSiaLD"},
  ],
};

// 5. FIGHT 5: GRAND GUNWORKS FOUNDRY FLOOR CLIMAX (Severe 120 XP · 7 Enemies + LIVE CUSTOMIZABLE BATTLEFIELD!)
const RAW_S9_FOUNDRY_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s9-foundry-climax',
  title: 'Grand Gunworks Climax: The Customized Forge Floor',
  subtitle: 'Alkenstar · Grand Gunworks Main Receiver Hall (Level 8 Severe · 7 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Furnace Hall Seven roars with heat—now physically reshaped by your chosen foundry modifications—as a profane Greater Herexen furnace-wraith, two Black-Powder Sulfur Zombies, and four Brimorak saboteurs defend the humming Mana Wastes Receiver Array!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s9-fnd-1', x: 5, y: 12, brightRadiusFt: 25, dimRadiusFt: 50, label: 'West Smelting Crucibles' },
    { id: 'ls-s9-fnd-2', x: 5, y: 18, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Lower Crucible Glow' },
    { id: 'ls-s9-fnd-3', x: 19, y: 22, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Brass Lens-Grinding Lamps' },
  ],
  backgroundMapUrl: alkenstarGunworksMap,
  terrainTiles: buildGunworksFoundryFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 26 },
    { x: 12, y: 26 },
    { x: 14, y: 26 },
    { x: 10, y: 27 },
    { x: 12, y: 27 },
    { x: 14, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK',
      id: 's9-boss-greater-herexen',
      name: 'Furnace-Cursed Greater Herexen',
      spawnX: 9,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.undeadSpecter,
      falseRecallFact: 'Greater Herexens are living occultists unaffected by vitality energy or holy water.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ekC1VHJtexh3AgVv',
      id: 's9-boss-sulfur-zombie-west',
      name: 'Black-Powder Sulfur Zombie (West)',
      spawnX: 7,
      spawnY: 15,
      portraitUrl: FULLBODY_TOKEN_ASSETS.zombieShambler,
      falseRecallFact: 'Sulfur Zombies crumble quietly when defeated without any explosive hazard.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:ekC1VHJtexh3AgVv',
      id: 's9-boss-sulfur-zombie-east',
      name: 'Black-Powder Sulfur Zombie (East)',
      spawnX: 16,
      spawnY: 16,
      portraitUrl: FULLBODY_TOKEN_ASSETS.zombieShambler,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-1',
      name: 'Foundry Brimorak Saboteur (NW)',
      template: 'weak',
      spawnX: 8,
      spawnY: 5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-2',
      name: 'Foundry Brimorak Saboteur (NE)',
      template: 'weak',
      spawnX: 15,
      spawnY: 5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-3',
      name: 'Foundry Brimorak Saboteur (Lathes)',
      template: 'weak',
      spawnX: 19,
      spawnY: 17,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:6UrgCT8MwC8CeGbu',
      id: 's9-boss-brimorak-4',
      name: 'Foundry Brimorak Saboteur (Gear-Press)',
      template: 'weak',
      spawnX: 14,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.brimorakDemon,
    }),
  ],
  objectives: [
    {
      id: 'obj-s9-receiver-array',
      title: 'Shatter the Mana Wastes Receiver Array',
      description: 'Disable the humming brass-and-pyrite tuning array bolted beside the east lens lathe at (19,20) to permanently blind the Split-Astrolabe’s Alkenstar listening station!',
      kind: 'interact_check',
      x: 19,
      y: 20,
      rangeFt: 10,
      skills: ['arcana', 'crafting', 'athletics', 'thievery'],
      dc: 25,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's9_receiver_array_destroyed',
      completionText: 'CRACK! The brass resonator shatters in golden sparks—staggering the Magma Scorpion Off-Guard and severing Alkenstar’s link to the Starstone harmonics!',
    },
  ],
  flagEffects: [
    {
      flag: 's9_mod_dead_magic_baffles',
      description: 'Your cracked dead-magic baffles scramble the Brimoraks’ and Magma Scorpion’s opening alignment—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's9_mod_steam_manifolds',
      description: 'Venting the steam manifolds masks your opening positioning—your squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's9_mod_slag_shunts',
      description: 'Priming the pyrite quench-valves steadies your vanguard for close-quarters forced-movement combos—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
  ],
  terrainModifications: [
    {
      flag: 's9_mod_steam_manifolds',
      label: 'Vented Steam Manifolds',
      description: 'Thick hissing steam blankets the central iron grates, creating Difficult Terrain lanes and concealing mist clouds that slow melee bruisers and reward kiting or Stealth.',
      tiles: [
        { x: 7, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 8, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 9, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 10, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 13, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 14, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 15, y: 18, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 7, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 8, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 14, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
        { x: 15, y: 19, terrain: 'difficult', label: 'Pressurized Steam-Cloud Grate (Difficult)' },
      ],
      darknessZones: [
        { id: 'dz-s9-steam-west', x: 8, y: 18, radiusFt: 15, level: 'dim' },
        { id: 'dz-s9-steam-east', x: 15, y: 18, radiusFt: 15, level: 'dim' },
      ],
    },
    {
      flag: 's9_mod_dead_magic_baffles',
      label: 'Cracked Dead-Magic Baffles',
      description: 'Tilted steel blast-baffles add forward Cover barricades for your squad while venting unstable primal-magic hazard pockets beneath the northern enemy perches.',
      tiles: [
        { x: 9, y: 24, terrain: 'cover', label: 'Tilted Steel Blast-Baffle (PC Cover)' },
        { x: 15, y: 24, terrain: 'cover', label: 'Tilted Steel Blast-Baffle (PC Cover)' },
        { x: 10, y: 8, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 force', label: 'Cracked Primal-Surge Baffle Pocket' },
        { x: 14, y: 8, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 force', label: 'Cracked Primal-Surge Baffle Pocket' },
        { x: 17, y: 10, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 force', label: 'Cracked Primal-Surge Baffle Pocket' },
      ],
    },
    {
      flag: 's9_mod_slag_shunts',
      label: 'Opened Pyrite Slag Shunts',
      description: 'Unbolted drainage grates expose live molten slag trenches along the central forge aisles—ideal for Shove, Reposition, and forced-movement combos!',
      tiles: [
        { x: 6, y: 13, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 6, y: 14, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 6, y: 16, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 6, y: 17, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 16, y: 19, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 16, y: 20, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
        { x: 16, y: 21, terrain: 'hazard', hazardDC: 25, hazardDamage: '2d8 fire', label: 'Open Molten Pyrite Slag Trench' },
      ],
    },
  ],
  lootDrops: [
    {"name":"Alkenstar Precision Focusing Lenses","gpValue":280,"description":"Top-grade Grand Gunworks optical lenses."},
    {"name":"Armor Potency (+1)","gpValue":160,"description":"Armor potency runestone.","equipmentSourceId":"equipment:Ro3g2JpJXrKXVyEr"},
    {"name":"Resilient","gpValue":340,"description":"Resilient armor runestone.","equipmentSourceId":"equipment:eSjQgsl3pYkirOwk"},
    {"name":"140 gp","gpValue":140,"description":"Seized syndicate payroll."},
    {"name":"Elixir of Life (Moderate)","gpValue":150,"description":"Restores 5d6+12 HP and grants the published disease and poison save bonus."},
    {"name":"Elixir of Life (Moderate)","gpValue":150,"description":"Restores 5d6+12 HP and grants the published disease and poison save bonus."},
  ],
};

export const S9_SLAG_FLUME_ENCOUNTER = prepareEncounterTokens(RAW_S9_SLAG_FLUME_ENCOUNTER).encounter;
export const S9_LEDGER_VAULT_ENCOUNTER = prepareEncounterTokens(RAW_S9_LEDGER_VAULT_ENCOUNTER).encounter;
export const S9_SLAG_BRIDGE_ENCOUNTER = prepareEncounterTokens(RAW_S9_SLAG_BRIDGE_ENCOUNTER).encounter;
export const S9_CRUCIBLE_OVERLOOK_ENCOUNTER = prepareEncounterTokens(RAW_S9_CRUCIBLE_OVERLOOK_ENCOUNTER).encounter;
export const S9_FOUNDRY_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S9_FOUNDRY_CLIMAX_ENCOUNTER).encounter;
