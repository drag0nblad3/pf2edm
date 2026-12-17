/**
 * Fightin' 'Round the World — Arena Grid & Format Objective Compiler.
 * Converts authored arena walls/cover/terrainRects/markers into engine-native
 * GridTile[] and CombatObjective[] for TacticalCombatBoard.
 */
import type { CombatObjective, GridTile } from '../../../types/pf2e';
import type { TournamentFormatId } from './tournamentSettlement';

export interface RawArenaLayout {
  id: string;
  width: number;
  height: number;
  walls?: number[][];
  cover?: number[][];
  objectives?: number[][];
  markers?: number[][];
  terrainRects?: Array<{ x1: number; y1: number; x2: number; y2: number; kind: string }>;
  partyStarts?: number[][];
  opponentStarts?: number[][];
  description?: string;
  golarionFlavor?: string;
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildArenaTiles(arena: RawArenaLayout | undefined): {
  gridWidth: number;
  gridHeight: number;
  terrainTiles: GridTile[];
  pcSpawns: Array<{ x: number; y: number }>;
  enemySpawns: Array<{ x: number; y: number }>;
  objectiveCoords: Array<{ x: number; y: number }>;
} {
  const gridWidth = Math.max(12, Math.min(24, arena?.width ?? 18));
  const gridHeight = Math.max(10, Math.min(24, arena?.height ?? 14));
  const tileByKey = new Map<string, GridTile>();

  const setTile = (x: number, y: number, terrain: GridTile['terrain'], label?: string) => {
    if (x < 0 || y < 0 || x >= gridWidth || y >= gridHeight) return;
    tileByKey.set(`${x},${y}`, { x, y, terrain, label });
  };

  for (const [x, y] of arena?.walls ?? []) setTile(x, y, 'wall', 'Arena Wall');
  for (const [x, y] of arena?.cover ?? []) setTile(x, y, 'cover', 'Arena Cover');

  for (const rect of arena?.terrainRects ?? []) {
    const kind = rect.kind.toLowerCase();
    const terrain: GridTile['terrain'] =
      kind.includes('wall') || kind.includes('pillar')
        ? 'wall'
        : kind.includes('water') || kind.includes('river') || kind.includes('chasm')
          ? 'water'
          : kind.includes('hazard') || kind.includes('lava') || kind.includes('slag')
            ? 'hazard'
            : kind.includes('difficult') || kind.includes('ice') || kind.includes('rubble')
              ? 'difficult'
              : 'cover';
    for (let x = rect.x1; x <= rect.x2; x += 1) {
      for (let y = rect.y1; y <= rect.y2; y += 1) {
        setTile(x, y, terrain, titleize(rect.kind));
      }
    }
  }

  const pcSpawns = (arena?.partyStarts?.length
    ? arena.partyStarts
    : [[1, 4], [1, 5], [1, 6], [1, 7]]
  ).map(([x, y]) => ({
    x: Math.max(0, Math.min(gridWidth - 1, x)),
    y: Math.max(0, Math.min(gridHeight - 1, y)),
  }));

  const enemySpawns = (arena?.opponentStarts?.length
    ? arena.opponentStarts
    : [[gridWidth - 2, 4], [gridWidth - 2, 5], [gridWidth - 2, 6], [gridWidth - 2, 7]]
  ).map(([x, y]) => ({
    x: Math.max(0, Math.min(gridWidth - 1, x)),
    y: Math.max(0, Math.min(gridHeight - 1, y)),
  }));

  const rawObjectives = arena?.objectives?.length ? arena.objectives : (arena?.markers ?? []);
  const objectiveCoords = (rawObjectives.length
    ? rawObjectives
    : [[Math.floor(gridWidth / 2), Math.floor(gridHeight / 2)]]
  ).map(([x, y]) => ({
    x: Math.max(0, Math.min(gridWidth - 1, x)),
    y: Math.max(0, Math.min(gridHeight - 1, y)),
  }));

  return {
    gridWidth,
    gridHeight,
    terrainTiles: [...tileByKey.values()],
    pcSpawns,
    enemySpawns,
    objectiveCoords,
  };
}

export function buildFormatBoardObjectives(
  format: TournamentFormatId,
  partyLevel: number,
  coords: Array<{ x: number; y: number }>,
): CombatObjective[] {
  const dc = 14 + Math.max(1, partyLevel);
  if (format === 'relic-scramble') {
    return coords.slice(0, 3).map((pt, idx) => ({
      id: `relic-node-${idx + 1}`,
      title: `Secure Arena Relic #${idx + 1}`,
      description: 'Interact adjacent to the relic marker to claim and score it for your squad.',
      kind: 'interact_check',
      x: pt.x,
      y: pt.y,
      rangeFt: 5,
      skills: ['athletics', 'acrobatics', 'thievery'],
      dc: dc - 1,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 8,
      completionText: `Relic #${idx + 1} secured and locked into your squad's deposit chest!`,
    }));
  }
  if (format === 'territory' || format === 'three-way') {
    return coords.slice(0, 3).map((pt, idx) => ({
      id: `territory-zone-${idx + 1}`,
      title: `Claim Banner Zone ${idx + 1}`,
      description: 'Contest and plant your squad standard inside this scoring circle.',
      kind: 'interact_check',
      x: pt.x,
      y: pt.y,
      rangeFt: 10,
      skills: ['athletics', 'intimidation', 'performance'],
      dc,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 10,
      completionText: `Banner Zone ${idx + 1} flares in your squad's colors!`,
    }));
  }
  if (format === 'capture-flag') {
    const pt = coords[coords.length - 1] ?? { x: 10, y: 6 };
    return [
      {
        id: 'rival-flag-post',
        title: 'Seize Rival Standard',
        description: 'Interact with the opposing flag post to capture the rival banner.',
        kind: 'interact_check',
        x: pt.x,
        y: pt.y,
        rangeFt: 5,
        skills: ['acrobatics', 'athletics', 'stealth'],
        dc,
        actions: 1,
        requiredSuccesses: 2,
        maxRound: 8,
        endsCombatOnComplete: true,
        completionText: 'Flag captured and returned to your team gate — referee blows the horn!',
      },
    ];
  }
  if (format === 'hazard-course') {
    return coords.slice(0, 3).map((pt, idx) => ({
      id: `checkpoint-${idx + 1}`,
      title: `Clear Course Checkpoint ${idx + 1}`,
      description: 'Tag the checkpoint beacon in order while contesting enemy runners.',
      kind: 'interact_check',
      x: pt.x,
      y: pt.y,
      rangeFt: 5,
      skills: ['acrobatics', 'athletics', 'survival'],
      dc,
      actions: 1,
      requiredSuccesses: 1,
      maxRound: 10,
      completionText: `Checkpoint ${idx + 1} cleared!`,
    }));
  }
  if (format === 'siege') {
    const pt = coords[0] ?? { x: 12, y: 6 };
    return [
      {
        id: 'siege-objective',
        title: 'Breach Rival Bastion Core',
        description: 'Strike or sabotage the opposing reinforced target to win the Siege.',
        kind: 'interact_check',
        x: pt.x,
        y: pt.y,
        rangeFt: 5,
        skills: ['athletics', 'crafting', 'thievery'],
        dc: dc + 1,
        actions: 2,
        requiredSuccesses: 3,
        maxRound: 10,
        endsCombatOnComplete: true,
        completionText: 'Rival bastion core shattered — Siege victory!',
      },
    ];
  }
  return [];
}
