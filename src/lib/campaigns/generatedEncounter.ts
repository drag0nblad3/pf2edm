import type { EnemyStatblock, GridTile } from '../../types/pf2e';
import { resolveGeneratedTokenUrl } from '../../data/tokenAssets';

// PF2e Remastered Level-Based DCs (Levels 0..20)
const PF2E_LEVEL_DC: Record<number, number> = {
  0: 14, 1: 15, 2: 16, 3: 18, 4: 19, 5: 20,
  6: 22, 7: 23, 8: 24, 9: 26, 10: 27, 11: 28,
  12: 30, 13: 31, 14: 32, 15: 34, 16: 35, 17: 36,
  18: 38, 19: 39, 20: 40,
};

export function levelDc(level: number): number {
  const clamped = Math.max(0, Math.min(20, Math.round(level)));
  return PF2E_LEVEL_DC[clamped] ?? 16;
}

// PF2e Remastered Creature Building baseline stats scaled smoothly across Levels 1..22
export function buildScaledEnemy(params: {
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

export function buildFlipMatTerrain(seedOffset: number): GridTile[] {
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
