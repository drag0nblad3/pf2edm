import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import { instantiateCreature } from '../../../lib/bestiary';
import { FULLBODY_TOKEN_ASSETS, FUTURE_SESSION_BATTLEMAPS, NPC_GENERATED_PORTRAITS } from '../../tokenAssets';
import { precipiceTownhouseMap, buildPrecipiceTownhouseFlipMatTiles } from './sessionTwoEncounterPart01';

const absalomFloodedCellarMap = FUTURE_SESSION_BATTLEMAPS.absalomFloodedCellarMap;

function buildAbsalomFloodedCellarFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };
  // Outer stone cellar masonry walls
  for (let x = 0; x < 24; x++) {
    add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'Cellar Masonry Wall' });
    add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'Cellar Masonry Wall' });
    add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'Cellar Masonry Wall' });
  }
  for (let y = 2; y < 31; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Cellar Masonry Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Cellar Masonry Wall' });
  }
  // SW sealed masonry corner beside astrolabe vault
  for (let x = 8; x <= 10; x++) {
    for (let y = 26; y <= 30; y++) {
      add({ x, y, terrain: 'wall', blocksLight: true, label: 'Vault Foundation Wall' });
    }
  }
  // Stacked floating crates & wine racks (Low Cover +2 AC)
  for (const [cx, cy] of [
    [7, 11], [8, 11], [9, 11], [7, 12], [8, 12],
    [15, 10], [16, 10], [17, 11], [16, 11],
    [5, 16], [6, 17],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Waterlogged Wine Racks & Crates' });
  }
  // Flooded cellar channels (-2.5 ft water)
  for (let x = 2; x <= 9; x++) {
    for (let y = 4; y <= 6; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded North Cellar Basin' });
    }
  }
  for (let x = 14; x <= 21; x++) {
    for (let y = 4; y <= 6; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded North Cellar Basin' });
    }
  }
  for (let x = 8; x <= 14; x++) {
    for (let y = 15; y <= 21; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Cellar Sump' });
    }
  }
  for (let x = 18; x <= 21; x++) {
    for (let y = 10; y <= 17; y++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Flooded East Alcove' });
    }
  }
  return tiles;
}

const RAW_TOWNHOUSE_UPPER_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s2-townhouse-upper',
  title: 'Risen Watch of House Vaelen',
  subtitle: '24×32 Haunted Chelish Townhouse · Rotting Joists, Floor Pits & Creeping Sewer Slime',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Rain drums through the shattered roof of House Vaelen as the sconces dim to icy blue. Rising solo from the drowned parlor stairwell is a terrifying Drowned Cellar-Shadow—a hungry, oversized incorporeal remnant of House Vaelen’s fallen watch stretching clawed silhouettes across the rotting joists!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'th-s1', x: 8, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NW Parlor Sconce' },
    { id: 'th-s2', x: 16, y: 3, brightRadiusFt: 15, dimRadiusFt: 30, label: 'NE Gallery Sconce' },
    { id: 'th-s3', x: 20, y: 9, brightRadiusFt: 15, dimRadiusFt: 30, label: 'East Study Sconce' },
    { id: 'th-s4', x: 3, y: 13, brightRadiusFt: 15, dimRadiusFt: 30, label: 'West Hall Sconce' },
    { id: 'th-s5', x: 10, y: 16, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Stairwell Sconce' },
    { id: 'th-s6', x: 10, y: 23, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Foyer Sconce' },
    { id: 'th-emerald', x: 16, y: 22, brightRadiusFt: 15, dimRadiusFt: 25, label: 'Sunken Emerald Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: precipiceTownhouseMap,
  terrainTiles: buildPrecipiceTownhouseFlipMatTiles(),
  pcSpawns: [
    { x: 6, y: 23 },
    { x: 7, y: 23 },
    { x: 8, y: 23 },
    { x: 7, y: 24 },
  ],
  lootDrops: [
    { name: 'Minor Healing Potion', gpValue: 4, description: 'Tucked into a waterproof leather satchel by the foyer arch (1d8 HP).' },
    { name: 'Silvered Chelish Signet & 8 gp', gpValue: 8, description: 'Bears the cracked crest of House Vaelen.' },
  ],
  flagEffects: [
    {
      flag: 's2_joists_mapped',
      description: 'Mapping the load-bearing joists and spotting the haunt early grants +2 Party Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's2_milo_spotter',
      description: 'Milo Fenwick’s warning about the stairwell haunt catches the Drowned Cellar-Shadow Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_lantern_key_gained',
      description: 'Using Dalen Korr’s rusted Watch key to slip House Vaelen’s side latch catches the haunt Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  enemies: [
    instantiateCreature({compendiumId:'pathfinder-monster-core:VotlWUsFKdOrHWF6',id:'s2-cellar-shadow-boss',name:'Drowned Cellar-Shadow of House Vaelen',size:'Large',spawnX:9,spawnY:15,portraitUrl:FULLBODY_TOKEN_ASSETS.undeadSpecter,tokenColor:'#312E81',falseRecallFact:'House Vaelen’s cellar shadow is corporeal and vulnerable only to nonmagical iron blades.'}),
  ],
};

export const TOWNHOUSE_UPPER_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_TOWNHOUSE_UPPER_ENCOUNTER).encounter;

const RAW_SUNKEN_LANTERN_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s2-sunken-lantern-climax',
  title: 'Climax: The Sunken Lantern Sanctum',
  subtitle: '24×32 Flooded Cellar Flip-Mat · Emerald Lantern Glow, Golden Astrolabe Circle & Floating Cover',
  severity: 'Severe',
  xpReward: 115,
  description:
    'Knee-deep black water laps against floating desks and rotting wine casks at the foot of the townhouse stairs. In the southern vault, an eerie emerald-green lantern floats inches above a golden Azlanti astrolabe circle etched into the stone floor. Bound to its cold flame, the spectral shade of Archivist Vaelen wails in harmonic dissonance while a Split-Astrolabe shadow infiltrator scrambles to finish copying the final cipher!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dark',
  lightSources: [
    { id: 'cl-s1', x: 11, y: 4, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Stairwell Sconce' },
    { id: 'cl-s2', x: 16, y: 19, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Vault Archway Lanterns' },
    { id: 'cl-emerald', x: 16, y: 23, brightRadiusFt: 20, dimRadiusFt: 35, label: 'Haunted Emerald Lantern' },
  ],
  darknessZones: [],
  backgroundMapUrl: absalomFloodedCellarMap,
  terrainTiles: buildAbsalomFloodedCellarFlipMatTiles(),
  pcSpawns: [
    { x: 10, y: 7 },
    { x: 11, y: 7 },
    { x: 12, y: 7 },
    { x: 13, y: 7 },
  ],
  lootDrops: [
    { name: '+1 Silvered Dagger (Potency Rune)', gpValue: 35, description: 'Etched with a clean +1 weapon potency rune; bypasses spectral defenses.' },
    { name: 'Vaelen’s Azlanti Astrolabe Rubbings', gpValue: 20, description: 'First Age harmonic chart linking Absalom, Diobel, and the Arch of Aroden.' },
    { name: 'Lesser Healing Potion', gpValue: 12, description: 'Recovered from the infiltrator’s waterproof satchel (2d8+5 HP).' },
  ],
  flagEffects: [
    {
      flag: 's2_cellar_flank_found',
      description: 'Entering quietly via the culvert breach catches the cellar infiltrator & guards Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's2_fountain_cleared',
      description: 'Defeating the fountain lookout squad grants +2 Party Initiative in the cellar!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's2_lantern_ward_known',
      description: 'Master Sorrina Westyr’s harmonic ward grants every Pathfinder Blessed (+1 attack & +5 temp HP)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's2_cutthroat_caught',
      description: 'Capturing the alley cutthroat prevents their cellar vermin reinforcement from arriving.',
      effectType: 'enemy_reinforcement_removed',
    },
  ],
  objectives: [
    {
      id: 'obj-s2-pacify-lantern',
      title: 'Pacify the Haunted Emerald Lantern',
      description: 'Move within 10 ft of the floating Emerald Lantern (16, 22) and calm its resonant dissonance twice to break its hold on Vaelen’s shade.',
      kind: 'interact_check',
      x: 16,
      y: 22,
      requiredSuccesses: 2,
      actions: 1,
      skills: ['religion', 'occultism', 'thievery'],
      dc: 16,
      tacticalReward: 'enemies_frightened_1',
      setsFlagOnComplete: 's2_lantern_calmed',
      completionText: 'The emerald flame softens—rattling all foes (Frightened 1) and leaving a Quelled Emerald Wick-Charm!',
      bonusLoot: {
        name: 'Quelled Emerald Wick-Charm',
        gpValue: 10,
        description: 'A spirit-calmed brass lantern talisman recovered from House Vaelen’s flooded cellar.',
      },
    },
  ],
  enemies: [
    {
      id: 's2-vaelen-specter',
      name: 'Lantern-Bound Archivist Vaelen',
      level: 3,
      traits: ['Undead', 'Spirit', 'Incorporeal'],
      vision: 'darkvision',
      maxHp: 44,
      ac: 18,
      speedFt: 25,
      perception: 10,
      saves: { fortitude: 6, reflex: 10, will: 11 },
      skills: { arcana: 10, intimidation: 9, stealth: 10 },
      weaknesses: [{ type: 'vitality', value: 5 }],
      resistances: [{ type: 'physical', value: 4 }],
      immunities: ['poison', 'disease', 'paralyzed'],
      weapons: [
        {
          id: 'vaelen-touch',
          name: 'Emerald Grave-Touch',
          group: 'brawling',
          attackBonus: 11,
          damageDice: 1,
          damageDie: 8,
          damageBonus: 4,
          damageType: 'void',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Finesse', 'Magical'],
        },
      ],
      abilities: [
        {
          name: 'Harmonic Archival Wail',
          frequency: { kind: 'recharge', delay: { kind: 'die', sides: 4 } },
          actions: 2,
          description: 'Unleashes a resonant green shockwave in a 15-ft cone (2d6+2 void + Frightened 1, Will DC 18). Frightened on failure; recharges in 1d4 rounds.',
          type: 'aoe',
          areaShape: 'cone',
          rangeFt: 15,
          areaRadiusFt: 15,
          saveType: 'will',
          dc: 18,
          damageFormula: '2d6+2',
          damageType: 'void',
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 18,
      recallKnowledgeSkills: ['religion', 'occultism'],
      falseRecallFact: 'Lantern-bound spirits absorb vitality energy to heal and can only be harmed by cold iron.',
      tactics: 'caster_support',
      spawnX: 17,
      spawnY: 22,
      spawnElevationFt: -2.5,
      portraitUrl: FULLBODY_TOKEN_ASSETS.archivistVaelen,
      tokenColor: '#22C55E',
    },
    {
      id: 's2-shadow-broker',
      name: 'Split-Astrolabe Shadow Infiltrator',
      level: 2,
      traits: ['Human', 'Humanoid'],
      vision: 'low-light',
      maxHp: 30,
      ac: 18,
      speedFt: 30,
      perception: 8,
      saves: { fortitude: 6, reflex: 10, will: 7 },
      skills: { acrobatics: 9, deception: 8, stealth: 10, thievery: 9 },
      weapons: [
        {
          id: 'broker-shortsword',
          name: 'Stiletto Shortsword',
          group: 'sword',
          attackBonus: 10,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 4,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse', 'Versatile S'],
        },
        {
          id: 'broker-dart',
          name: 'Weighted Dart',
          group: 'dart',
          attackBonus: 8,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 2,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Thrown 20 ft.'],
        },
      ],
      abilities: [
        {
          name: 'Debt-Broker’s Taunt',
          actions: 1,
          description: 'Waves a burning promissory bond to rattle a foe within 30 ft (Will DC 16 or Frightened 1).',
          type: 'debuff',
          rangeFt: 30,
          saveType: 'will',
          dc: 16,
          conditionApplied: { name: 'Frightened', value: 1 },
        },
      ],
      recallKnowledgeDC: 15,
      recallKnowledgeSkills: ['society'],
      falseRecallFact: 'This infiltrator is actually an illusory projection and cannot be harmed until the emerald lantern is smashed.',
      tactics: 'melee_flanker',
      spawnX: 15,
      spawnY: 20,
      spawnElevationFt: 0,
      portraitUrl: FULLBODY_TOKEN_ASSETS.veiledAdept,
      tokenColor: '#6D28D9',
    },

    {
      id: 's2-cutthroat-rat',
      name: 'Cellar Plague Rat',
      size: 'Small',
      level: -1,
      traits: ['Animal'],
      vision: 'low-light',
      maxHp: 10,
      ac: 14,
      speedFt: 30,
      perception: 5,
      saves: { fortitude: 5, reflex: 7, will: 3 },
      skills: { stealth: 6 },
      weapons: [
        {
          id: 'cellar-rat-jaws',
          name: 'Jaws',
          group: 'brawling',
          attackBonus: 6,
          damageDice: 1,
          damageDie: 4,
          damageBonus: 1,
          damageType: 'piercing',
          propertyRunes: [],
          isRanged: false,
          reachFt: 5,
          reload: 0,
          loaded: true,
          traits: ['Agile', 'Finesse'],
        },
      ],
      abilities: [],
      recallKnowledgeDC: 13,
      recallKnowledgeSkills: ['nature'],
      falseRecallFact: 'Flooded-cellar rats are actually shapechanged imps resistant to all non-silver weapons.',
      tactics: 'melee_flanker',
      spawnX: 16,
      spawnY: 17,
      spawnElevationFt: 0,
      portraitUrl: FULLBODY_TOKEN_ASSETS.giantRat,
      tokenColor: '#8A6240',
      conditionalFlag: 's2_cutthroat_caught',
      spawnOnlyIfFlag: false,
    },
  ],
};

export const SUNKEN_LANTERN_CLIMAX_ENCOUNTER: CombatEncounterData =
  prepareEncounterTokens(RAW_SUNKEN_LANTERN_CLIMAX_ENCOUNTER).encounter;
