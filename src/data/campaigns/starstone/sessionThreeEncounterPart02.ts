import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { puddlesTransferMap, buildPuddlesTransferFlipMatTiles } from './sessionThreeEncounterPart01';

const alkenstarLedgerVaultMap = FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap;

function buildAlkenstarLedgerVaultFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };
  // Perimeter masonry walls
  for (let x = 0; x < 24; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Vault Stone Wall' });
    add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'Vault Stone Wall' });
  }
  for (let y = 1; y < 31; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Vault Stone Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Vault Stone Wall' });
  }
  // NE Brass Strongbox Alcove walls (open south archway at x=16..17, y=7..8)
  for (let y = 1; y <= 7; y++) {
    add({ x: 15, y, terrain: 'wall', blocksLight: true, label: 'Strongroom Partition' });
  }
  for (let x = 16; x <= 22; x++) {
    add({ x, y: 8, terrain: 'wall', blocksLight: true, label: 'Strongroom Partition' });
  }
  // Mahogany Ledger Desk (cover)
  for (let x = 6; x <= 9; x++) {
    add({ x, y: 5, terrain: 'cover', blocksLight: false, label: 'Factor’s Ledger Desk' });
  }
  // Elevated Wooden Mezzanine Catwalk (+5 ft) along north and west galleries
  for (let x = 2; x <= 22; x++) {
    for (let y = 9; y <= 11; y++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'Upper Mezzanine Catwalk' });
    }
  }
  for (let y = 12; y <= 20; y++) {
    for (let x = 2; x <= 4; x++) {
      add({ x, y, terrain: 'open', elevationFt: 5, label: 'West Mezzanine Gallery' });
    }
  }
  // Wooden Staircase connecting floor to mezzanine
  for (let x = 7; x <= 12; x++) {
    for (let y = 12; y <= 15; y++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Mezzanine Timber Stairs' });
    }
  }
  // Brass-bound Alkenstar Pyrite Crates & Iron Strongboxes (Low Cover +2 AC)
  for (let x = 8; x <= 11; x++) {
    for (let y = 20; y <= 24; y++) {
      add({ x, y, terrain: 'cover', blocksLight: false, label: 'Pyrite-Sealed Cargo Crates' });
    }
  }
  for (let x = 14; x <= 17; x++) {
    for (let y = 17; y <= 24; y++) {
      add({ x, y, terrain: 'cover', blocksLight: false, label: 'Alkenstar Iron Strongboxes' });
    }
  }
  for (let y = 16; y <= 24; y++) {
    add({ x: 20, y, terrain: 'cover', blocksLight: false, label: 'Wallside Supply Crates' });
    add({ x: 21, y, terrain: 'cover', blocksLight: false, label: 'Wallside Supply Crates' });
  }
  return tiles;
}

export const RAW_WAREHOUSE_BREACH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-warehouse-breach',
  title: 'Breaching Transfer House Four',
  subtitle: '24×32 Puddles Transfer House Flip-Mat · Cargo Floor, Mezzanine Stairs & Iron Vault Door',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Inside the salt-stained warehouse, pyrite-sealed crates stack high beside puddles of black harbor runoff. An Aspis Transfer Captain bars the mezzanine staircase beside a ledger-toting Consortium Arcanist who snaps open a crackling scroll of warding—while a chittering swarm of Puddles bilge-rats boils out from beneath the flooded cargo pallets!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'wh-l1', x: 10, y: 14, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Office Brazier Glow' },
    { id: 'wh-l2', x: 20, y: 21, brightRadiusFt: 20, dimRadiusFt: 35, label: 'Cargo Floor Lantern' },
  ],
  backgroundMapUrl: puddlesTransferMap,
  terrainTiles: buildPuddlesTransferFlipMatTiles(),
  pcSpawns: [
    { x: 18, y: 28 },
    { x: 19, y: 28 },
    { x: 20, y: 28 },
    { x: 19, y: 27 },
  ],
  lootDrops: [
    {
      name: 'Sturdy Shield (Minor)',
      equipmentSourceId: 'equipment:f9ygr5Cjrmop8LWV',
      gpValue: 100,
      description: 'Level 4 reinforced steel shield (Hardness 8, HP 64, BT 32)—a premier defensive upgrade for your frontline.',
    },
    {
      name: 'Wand of 1st-Rank Heal',
      gpValue: 60,
      description: 'Level 3 carved cedar wand allowing a divine or primal caster to cast 1st-rank Heal once per day.',
    },
    {
      name: 'Barkskin Potion',
      gpValue: 15,
      description: 'Level 4 potion granting resistance 2 to bludgeoning and piercing damage for 10 minutes.',
    },
  ],
  flagEffects: [
    {
      flag: 's3_floorplan_secured',
      description: 'Quartermaster Breena’s cargo floorplan gives your squad crisp sightlines (+2 Party Initiative).',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's3_guard_bribed',
      description: 'A sympathetic dockhand unlatches the rear shutter, catching the warehouse defenders flat-footed (Off-Guard Round 1).',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    {
      id: 's3-transfer-captain',
      name: 'Aspis Transfer Captain',
      level: 4,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 64,
      ac: 21,
      speedFt: 25,
      perception: 11,
      saves: { fortitude: 12, reflex: 11, will: 9 },
      skills: { athletics: 12, intimidation: 11 },
      weapons: [
        {
          id: 's3-tc-saber',
          name: '+1 Boarding Saber',
          group: 'sword',
          attackBonus: 14,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 6,
          damageType: 'slashing',
          propertyRunes: [],
          traits: ['Sweep', 'Forceful'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Hold the Mezzanine!',
          actions: 1,
          description: 'Rallies Consortium guards with sharp tactical orders (DC 20 Will save vs target within 30 ft or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 20,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 19,
      recallKnowledgeSkills: ['society'],
      tactics: 'brute',
      spawnX: 16,
      spawnY: 21,
      tokenColor: '#B84A39',
      portraitUrl: FULLBODY_TOKEN_ASSETS.transferCaptain,
    },
    {
      id: 's3-ledger-arcanist',
      name: 'Aspis Ledger Arcanist',
      level: 3,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 40,
      ac: 18,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 7, reflex: 9, will: 11 },
      skills: { arcana: 11, society: 10, occultism: 9 },
      weapons: [
        {
          id: 's3-la-bolt',
          name: 'Force Bolt',
          group: 'bow',
          attackBonus: 11,
          damageDice: 2,
          damageDie: 4,
          damageBonus: 2,
          damageType: 'force',
          propertyRunes: [],
          traits: ['Range 60 ft.'],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Pyrite Ward Pulse',
          actions: 2,
          description: 'Triggers a defensive glyph burst (30 ft range, 10-ft burst, DC 19 Will save, 2d6 mental + Frightened 1).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'will',
          dc: 19,
          damageFormula: '2d6',
          damageType: 'mental',
          conditionApplied: { name: 'Frightened', value: 1 },
          saveOutcomes: {
            criticalSuccess: { damageMultiplier: 0, conditions: [] },
            success: { damageMultiplier: 0.5, conditions: [] },
            failure: { damageMultiplier: 1, conditions: [{ name: 'Frightened', value: 1 }] },
            criticalFailure: { damageMultiplier: 2, conditions: [{ name: 'Frightened', value: 1 }] },
          },
        },
      ],
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['arcana', 'society'],
      tactics: 'caster_support',
      spawnX: 18,
      spawnY: 17,
      tokenColor: '#6D4C9E',
      portraitUrl: FULLBODY_TOKEN_ASSETS.ledgerArcanist,
    },
    {
      id: 's3-warehouse-rat-swarm',
      compendiumId: 'pathfinder-monster-core:6wPW2dvpt86Ou6bL',
      sourceBook: 'Pathfinder Monster Core',
      name: 'Puddles Bilge-Rat Swarm',
      size: 'Large',
      level: 1,
      traits: ['animal', 'swarm'],
      intelligenceMod: -4,
      vision: 'low-light',
      maxHp: 14,
      ac: 14,
      speedFt: 30,
      perception: 5,
      saves: { fortitude: 2, reflex: 7, will: 4 },
      skills: { acrobatics: 8, athletics: 4, stealth: 6 },
      weaknesses: [
        { type: 'area-damage', value: 3 },
        { type: 'splash-damage', value: 3 },
      ],
      resistances: [],
      immunities: ['precision', 'swarm-mind'],
      manualReview: [
        'Review resistance: physical 6 (conditional or broad defense).',
        'Alternate movement modes require adjudication.',
        'Special abilities are reference-only; manual adjudication required.',
      ],
      weapons: [],
      abilities: [
        {
          name: 'Swarm Mind',
          ruleSlug: 'swarm-mind',
          actions: 'free',
          traits: [],
          type: 'passive',
          description: 'Published rule (manual unless separately automated): [Reference: SwarmMind]',
        },
        {
          name: 'Putrid Plague',
          ruleSlug: 'putrid-plague',
          actions: 'free',
          traits: ['disease'],
          type: 'passive',
          description:
            'Published rule (manual unless separately automated): Fortitude DC 14 disease; Sickened and Unconscious from putrid plague do not improve until cured (Stage 1 carrier 1d4 hours; Stage 2 Sickened 1 for 1 day; Stage 3 Sickened 1 and Slowed 1 for 1 day; Stage 4 Unconscious for 1 day; Stage 5 dead).',
        },
        {
          name: 'Swarming Bites',
          ruleSlug: 'swarming-bites',
          actions: 1,
          traits: [],
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 5,
          areaRadiusFt: 5,
          saveType: 'reflex',
          dc: 17,
          damageFormula: '1d6',
          damageType: 'piercing',
          description:
            'Each enemy in the swarm’s space takes 1d6 piercing damage (DC 17 basic Reflex save) and is exposed to putrid plague on a failed save (swarm space-sharing and disease progression remain manual until swarm combat mechanics are automated).',
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['nature'],
      recallLoreSubjects: { specific: ['Rat Swarm'] },
      falseRecallFact: 'Bilge-rat swarms ignore fire and splash flasks and take extra damage from precision sneak attacks.',
      tactics: 'melee_flanker',
      spawnX: 12,
      spawnY: 22,
      tokenColor: '#8A6240',
      portraitUrl: FULLBODY_TOKEN_ASSETS.ratSwarm,
    },
  ],
};

/**
 * Encounter 4 (Mandatory Climax — Severe Boss, 120 XP for Level 3 PCs):
 * Factor's Office & Pyrite Vault (L5 Overseer Vexen [80] + L3 Clockwork Warden [40] = 120 XP).
 */
export const RAW_VAULT_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s3-vault-climax',
  title: 'Climax: The Alkenstar Ledger Vault',
  subtitle: '24×32 Alkenstar Ledger Vault Flip-Mat · Iron Vault Strongroom, Mezzanine Catwalk & Pyrite Crates',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Inside the fortified Alkenstar Ledger Vault, a brass-masked syndicate commander stands on the elevated mezzanine catwalk overlooking a roaring charcoal brazier, feeding pyrite-sealed shipping manifests toward the flames! “You are too late, Pathfinders!” snarls Split-Astrolabe Overseer Vexen, leveling a rune-etched repeating musket as a gleaming Clockwork Warden steps in front of the timber stairs!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'vc-l1', x: 20, y: 14, brightRadiusFt: 25, dimRadiusFt: 45, label: 'Blazing Ledger Brazier' },
    { id: 'vc-l2', x: 8, y: 3, brightRadiusFt: 20, dimRadiusFt: 35, label: 'Ledger Desk Lantern' },
    { id: 'vc-l3', x: 20, y: 29, brightRadiusFt: 20, dimRadiusFt: 35, label: 'South Vault Brazier' },
  ],
  backgroundMapUrl: alkenstarLedgerVaultMap,
  terrainTiles: buildAlkenstarLedgerVaultFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 28 },
    { x: 11, y: 28 },
    { x: 12, y: 28 },
    { x: 13, y: 28 },
  ],
  lootDrops: [
    {
      name: 'Striking Rune (Transferable)',
      equipmentSourceId: 'equipment:DxCuJKynlnMQZHgp',
      gpValue: 65,
      description: 'Level 4 fundamental Striking runestone pried from Vexen’s repeating musket—etch onto any squad weapon at the Grand Lodge Rune Forge (no transfer fee from a runestone)!',
    },
    {
      name: 'Lesser Healing Potion',
      gpValue: 12,
      description: 'Recovered from Overseer Vexen’s field satchel (2d8+5 HP).',
    },
    {
      name: 'Alkenstar Pyrite Bullion Coffer & 26 gp',
      gpValue: 26,
      description: 'Stamped Alkenstar gold trade bars and intact shipping bills pointing straight to Diobel.',
    },
  ],
  flagEffects: [
    {
      flag: 's3_foundry_blueprints',
      description: 'Your Clockwork Quarter schematics expose the Vault Warden’s casing seams (construct resistance removed).',
      effectType: 'remove_construct_resistance',
    },
    {
      flag: 's3_vault_cipher_known',
      description: 'Archive harmonic counter-tones rattle Vexen’s astrolabe focus (Enemies start Off-Guard Round 1).',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_lantern_sealed',
      description: 'Vigilant Seal counter-wards from Session 2 steady your squad (Party starts Blessed).',
      effectType: 'pc_start_blessed',
    },
  ],
  objectives: [
    {
      id: 'obj-s3-ledger-brazier',
      title: 'Extinguish the Ledger Brazier',
      description: 'Reach Factor Vexen’s blazing east brazier (20, 14) within 4 rounds and overturn or douse the flames twice to save every page of the Alkenstar Ledger!',
      kind: 'interact_check',
      x: 20,
      y: 14,
      requiredSuccesses: 2,
      maxRound: 4,
      actions: 1,
      skills: ['athletics', 'crafting', 'arcana', 'survival'],
      dc: 19,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's3_ledger_saved_unburnt',
      completionText: 'The embers hiss dead—leaving Overseer Vexen Off-Guard in panic and saving an Unscorched Credit Folio!',
      bonusLoot: {
        name: 'Unscorched Alkenstar Credit Folio',
        gpValue: 18,
        description: 'Pristine financial vouchers saved before the brazier flames reached them.',
      },
    },
  ],
  enemies: [
    {
      id: 's3-overseer-vexen',
      name: 'Split-Astrolabe Overseer Vexen',
      level: 5,
      traits: ['Human', 'Humanoid'],
      vision: 'normal',
      maxHp: 78,
      ac: 22,
      speedFt: 25,
      perception: 13,
      saves: { fortitude: 11, reflex: 14, will: 13 },
      skills: { deception: 13, crafting: 13, intimidation: 12, arcana: 11 },
      weapons: [
        {
          id: 's3-vx-musket',
          name: 'Runed Repeating Musket',
          group: 'firearm',
          attackBonus: 15,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 5,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Range Increment 60', 'Concussive'],
          isRanged: true,
          rangeIncrementFt: 60,
          reachFt: 5,
          reload: 0,
        },
        {
          id: 's3-vx-rapier',
          name: 'Pyrite-Etched Rapier',
          group: 'sword',
          attackBonus: 14,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 5,
          damageType: 'piercing',
          propertyRunes: [],
          traits: ['Deadly d8', 'Finesse'],
          isRanged: false,
          reachFt: 5,
          reload: 0,
        },
      ],
      abilities: [
        {
          name: 'Split-Astrolabe Flashbang',
          actions: 2,
          description: 'Detonates a pyrite-sealed alchemical resonator (30 ft range, 10-ft burst, DC 21 Reflex, 3d6 force + Frightened 1 on fail).',
          type: 'aoe',
          areaShape: 'burst',
          rangeFt: 30,
          areaRadiusFt: 10,
          saveType: 'reflex',
          dc: 21,
          damageFormula: '3d6',
          damageType: 'force',
          conditionApplied: { name: 'Frightened', value: 1 },
          saveOutcomes: {
            criticalSuccess: { damageMultiplier: 0, conditions: [] },
            success: { damageMultiplier: 0.5, conditions: [] },
            failure: { damageMultiplier: 1, conditions: [{ name: 'Frightened', value: 1 }] },
            criticalFailure: { damageMultiplier: 2, conditions: [{ name: 'Frightened', value: 1 }] },
          },
        },
      ],
      hasReactiveStrike: true,
      recallKnowledgeDC: 20,
      recallKnowledgeSkills: ['society', 'crafting'],
      falseRecallFact: 'Vexen’s brass half-mask makes him immune to all visual and mental effects.',
      tactics: 'ranged_skirmisher',
      spawnX: 12,
      spawnY: 10,
      spawnElevationFt: 5,
      tokenColor: '#D4A24C',
      portraitUrl: FULLBODY_TOKEN_ASSETS.cabalOverseer,
    },
    {
      id: 's3-vault-warden',
      name: 'Vault Clockwork Warden',
      size: 'Large',
      level: 3,
      traits: ['Construct', 'Clockwork', 'Mindless'],
      vision: 'darkvision',
      maxHp: 48,
      ac: 20,
      speedFt: 25,
      perception: 9,
      saves: { fortitude: 11, reflex: 8, will: 6 },
      skills: { athletics: 11 },
      resistances: [{ type: 'physical', value: 3 }],
      weaknesses: [{ type: 'electricity', value: 5 }],
      immunities: ['mental', 'poison', 'bleed'],
      weapons: [
        {
          id: 's3-vw-halberd',
          name: 'Brass Halberd',
          group: 'polearm',
          attackBonus: 12,
          damageDice: 1,
          damageDie: 10,
          damageBonus: 5,
          damageType: 'slashing',
          propertyRunes: [],
          traits: ['Reach', 'Versatile S'],
          isRanged: false,
          reachFt: 10,
          reload: 0,
        },
      ],
      abilities: [],
      hasReactiveStrike: true,
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['crafting', 'arcana'],
      tactics: 'brute',
      spawnX: 12,
      spawnY: 16,
      tokenColor: '#A67C52',
      portraitUrl: FULLBODY_TOKEN_ASSETS.vaultClockworkWarden,
    },

  ],
};
