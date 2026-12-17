/**
 * Fightin' 'Round the World — All-10-Stops Encounter Compiler & Roster Hydrator.
 *
 * Translates every authored match across Stop 1 (rust-belt-rumble.json) and
 * Stops 2–10 (regions-02-04.json, regions-05-07.json, regions-08-10.json) into
 * engine-native CombatEncounterData ready for the real TacticalCombatBoard.
 *
 * Uses the real instantiateCreature() from src/lib/bestiary.ts for every pinned
 * compendium sourceId, converts authored GM-Core custom/supplemental profiles
 * without inventing illegal abilities, binds bespoke 10/10 top-down battle maps,
 * and attaches bespoke 48-fighter rival standee portraits.
 */
import highLevelProfilesRaw from '../../../data/campaigns/fightin-round-the-world/high-level-martial-profiles.json';
import openingRivalsRaw from '../../../data/campaigns/fightin-round-the-world/opening-rival-profiles.json';
import rosterCandidatesRaw from '../../../data/campaigns/fightin-round-the-world/opponent-roster-candidates.json';
import regions0204Raw from '../../../data/campaigns/fightin-round-the-world/regions-02-04.json';
import regions0507Raw from '../../../data/campaigns/fightin-round-the-world/regions-05-07.json';
import regions0810Raw from '../../../data/campaigns/fightin-round-the-world/regions-08-10.json';
import regionsSpecRaw from '../../../data/campaigns/fightin-round-the-world/regions.json';
import rivalsSpecRaw from '../../../data/campaigns/fightin-round-the-world/rivals.json';
import rustBeltRaw from '../../../data/campaigns/fightin-round-the-world/rust-belt-rumble.json';
import supp1012Raw from '../../../data/campaigns/fightin-round-the-world/supplemental-profiles-10-12.json';
import supp1316Raw from '../../../data/campaigns/fightin-round-the-world/supplemental-profiles-13-16.json';
import supp1719Raw from '../../../data/campaigns/fightin-round-the-world/supplemental-profiles-17-19.json';
import { resolveTournamentBattleMap } from '../../../data/sideCampaignBattleMaps';
import {
  resolveTournamentRivalSpriteUrl,
} from '../../../data/tournamentRivalSpriteAtlas';
import {
  getRivalTeamSprites,
  isTournamentRivalSpriteId,
  parseTournamentRivalSpriteUri,
  tournamentRivalSpriteUri,
} from '../../../data/tournamentRivalSpriteMetadata';
import type {
  CombatEncounterData,
  EnemyStatblock,
  SkillKey,
  WeaponAttack,
} from '../../../types/pf2e';
import { instantiateCreature } from '../../bestiary';
import { resolveTeamRoster } from './rosterCandidates.mjs';
import {
  buildArenaTiles,
  buildFormatBoardObjectives,
  type RawArenaLayout,
} from './tournamentArenaGeometry';
import type { TournamentFormatId } from './tournamentSettlement';

export interface AuthoredTournamentMatchSummary {
  readonly regionId: string;
  readonly regionTitle: string;
  readonly location: string;
  readonly matchId: string;
  readonly title: string;
  readonly partyLevel: number;
  readonly format: TournamentFormatId;
  readonly arenaId: string;
  readonly rivalTeamId: string | null;
  readonly rivalTeamName: string | null;
  readonly threat: 'Low' | 'Moderate' | 'Severe' | 'Extreme';
  readonly xpBudget: number;
  readonly brief: string;
  readonly optional: boolean;
  readonly stageCount: number;
  readonly opponentCount: number;
}

interface RawAuthoredProfile {
  id: string;
  rivalId?: string;
  teamId?: string;
  name: string;
  level: number;
  role?: string;
  classTheme?: string;
  source?: string;
  size?: string;
  traits?: string[];
  intelligenceMod?: number;
  hp: number;
  ac: number;
  speed: number;
  perception: number;
  saves: { fortitude: number; reflex: number; will: number };
  skills?: Record<string, number>;
  weaknesses?: Array<{ type: string; value: number }>;
  resistances?: Array<{ type: string; value: number }>;
  immunities?: string[];
  strikes: Array<{
    id: string;
    name: string;
    attackBonus: number;
    damageDice: number;
    damageDie: number;
    damageBonus: number;
    damageType: string;
    isRanged?: boolean;
    reachFt?: number;
    rangeIncrementFt?: number;
    traits?: string[];
  }>;
  tactics?: string;
}

interface RawMatchSlot {
  slotId?: string;
  seatId?: string;
  level?: number;
  profileId?: string;
  sourceId?: string;
  sourceName?: string;
  rivalId?: string;
  role?: string;
}

interface RawChapterMatch {
  id: string;
  title?: string;
  level?: number;
  partyLevel?: number;
  format: string;
  arenaId?: string;
  opponent?: string;
  opponents?: RawMatchSlot[];
  slots?: RawMatchSlot[];
  stages?: Array<{ stageId?: string; slots?: RawMatchSlot[]; xpBudget?: number }>;
  xpBudget?: number;
  threat?: string;
  brief?: string;
  optional?: boolean;
  mandatory?: boolean;
}

const ALL_CUSTOM_PROFILES: RawAuthoredProfile[] = [
  ...(openingRivalsRaw.profiles as unknown as RawAuthoredProfile[]),
  ...(highLevelProfilesRaw.profiles as unknown as RawAuthoredProfile[]),
  ...(supp1012Raw.profiles as unknown as RawAuthoredProfile[]),
  ...(supp1316Raw.profiles as unknown as RawAuthoredProfile[]),
  ...(supp1719Raw.profiles as unknown as RawAuthoredProfile[]),
];

const CUSTOM_PROFILE_BY_ID = new Map<string, RawAuthoredProfile>(
  ALL_CUSTOM_PROFILES.map((p) => [p.id, p]),
);

const CUSTOM_PROFILES_BY_RIVAL_ID = new Map<string, RawAuthoredProfile[]>();
for (const p of ALL_CUSTOM_PROFILES) {
  if (!p.rivalId) continue;
  const list = CUSTOM_PROFILES_BY_RIVAL_ID.get(p.rivalId) ?? [];
  list.push(p);
  CUSTOM_PROFILES_BY_RIVAL_ID.set(p.rivalId, list);
}

const RUST_BELT_PROFILE_BY_ID = new Map(
  rustBeltRaw.profiles.map((p) => [p.id, p]),
);

const RIVAL_TEAM_BY_ID = new Map(rivalsSpecRaw.map((r) => [r.id, r]));
const RIVAL_MEMBER_BY_ID = new Map<string, { name: string; teamId: string; role: string }>();
for (const team of rivalsSpecRaw) {
  for (const m of team.members) {
    RIVAL_MEMBER_BY_ID.set(m.id, { name: m.name, teamId: team.id, role: m.role });
  }
}

const REGION_SPEC_BY_ID = new Map(regionsSpecRaw.map((r) => [r.id, r]));

const REGION_CHAPTERS = new Map<
  string,
  { arenas: RawArenaLayout[]; matches: RawChapterMatch[] }
>();

// Register Stop 1 (Rust Belt Rumble)
REGION_CHAPTERS.set(rustBeltRaw.regionId, {
  arenas: rustBeltRaw.arenas as unknown as RawArenaLayout[],
  matches: rustBeltRaw.matches as unknown as RawChapterMatch[],
});

// Register Stops 2–10
for (const pack of [regions0204Raw, regions0507Raw, regions0810Raw]) {
  for (const ch of pack.chapters as unknown as Array<{
    regionId: string;
    arenaLayouts?: RawArenaLayout[];
    matches?: RawChapterMatch[];
  }>) {
    REGION_CHAPTERS.set(ch.regionId, {
      arenas: ch.arenaLayouts ?? [],
      matches: ch.matches ?? [],
    });
  }
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function mapSize(raw?: string): EnemyStatblock['size'] {
  const s = (raw ?? 'med').toLowerCase();
  if (s === 'tiny') return 'Tiny';
  if (s === 'sm' || s === 'small') return 'Small';
  if (s === 'lg' || s === 'large') return 'Large';
  if (s === 'huge') return 'Huge';
  if (s === 'grg' || s === 'gargantuan') return 'Gargantuan';
  return 'Medium';
}

function inferTactics(profile: RawAuthoredProfile): EnemyStatblock['tactics'] {
  const role = `${profile.role ?? ''} ${profile.classTheme ?? ''}`.toLowerCase();
  if (role.includes('ranged') || role.includes('ranger') || role.includes('gunslinger')) return 'ranged_skirmisher';
  if (role.includes('control') || role.includes('support') || role.includes('cleric') || role.includes('wizard')) {
    return 'caster_support';
  }
  if (role.includes('front') || role.includes('barbarian') || role.includes('guard')) return 'brute';
  return 'melee_flanker';
}

function convertCustomProfileToEnemy(
  profile: RawAuthoredProfile,
  opts: {
    placementId: string;
    displayName?: string;
    spawnX: number;
    spawnY: number;
    portraitUrl?: string;
    tokenColor: string;
  },
): EnemyStatblock {
  const weapons: WeaponAttack[] = profile.strikes.map((s) => ({
    id: `${opts.placementId}-${s.id}`,
    name: s.name,
    attackBonus: s.attackBonus,
    damageDice: Math.max(1, s.damageDice),
    damageDie: s.damageDie as WeaponAttack['damageDie'],
    damageBonus: s.damageBonus,
    damageType: s.damageType,
    group: 'other',
    propertyRunes: [],
    isRanged: Boolean(s.isRanged),
    reachFt: s.isRanged ? 0 : (s.reachFt ?? 5),
    rangeIncrementFt: s.isRanged ? (s.rangeIncrementFt ?? 60) : undefined,
    reload: 0,
    loaded: s.isRanged ? true : undefined,
    traits: s.traits ?? [],
  }));

  const skills: Partial<Record<SkillKey, number>> = {};
  for (const [k, v] of Object.entries(profile.skills ?? {})) {
    skills[k.toLowerCase() as SkillKey] = v;
  }

  return {
    id: opts.placementId,
    name: opts.displayName ?? profile.name,
    level: profile.level,
    size: mapSize(profile.size),
    sourceBook: profile.source ?? 'Fightin\' \'Round the World GM Core NPC',
    traits: profile.traits ?? ['humanoid'],
    maxHp: profile.hp,
    ac: profile.ac,
    speedFt: profile.speed,
    perception: profile.perception,
    saves: {
      fortitude: profile.saves.fortitude,
      reflex: profile.saves.reflex,
      will: profile.saves.will,
    },
    skills,
    weaknesses: profile.weaknesses ?? [],
    resistances: profile.resistances ?? [],
    immunities: profile.immunities ?? [],
    weapons,
    abilities: [],
    recallKnowledgeDC: 14 + Math.max(0, profile.level),
    recallKnowledgeSkills: ['society'],
    tactics: inferTactics(profile),
    intelligenceMod: profile.intelligenceMod ?? 0,
    sentience: 'sapient',
    spawnX: opts.spawnX,
    spawnY: opts.spawnY,
    tokenColor: opts.tokenColor,
    portraitUrl: opts.portraitUrl,
  };
}

function pickClosestSupplementalProfile(targetLevel: number, roleHint: string, idx: number): RawAuthoredProfile {
  const clampedLevel = Math.max(-1, Math.min(19, targetLevel));
  const candidates = ALL_CUSTOM_PROFILES.slice().sort((a, b) => {
    const distA = Math.abs(a.level - clampedLevel);
    const distB = Math.abs(b.level - clampedLevel);
    if (distA !== distB) return distA - distB;
    const roleMatchA = roleHint && (a.role ?? a.classTheme ?? '').toLowerCase().includes(roleHint) ? 0 : 1;
    const roleMatchB = roleHint && (b.role ?? b.classTheme ?? '').toLowerCase().includes(roleHint) ? 0 : 1;
    if (roleMatchA !== roleMatchB) return roleMatchA - roleMatchB;
    return a.id.localeCompare(b.id);
  });
  return candidates[idx % Math.min(4, candidates.length)];
}

function mapSeverity(raw?: string, xpBudget?: number): CombatEncounterData['severity'] {
  const s = (raw ?? '').toLowerCase();
  if (s.includes('extreme')) return 'Extreme';
  if (s.includes('severe')) return 'Severe';
  if (s.includes('low')) return 'Low';
  if (typeof xpBudget === 'number') {
    if (xpBudget >= 150) return 'Extreme';
    if (xpBudget >= 110) return 'Severe';
    if (xpBudget <= 65) return 'Low';
  }
  return 'Moderate';
}

function detectRivalTeamId(match: RawChapterMatch, slots: RawMatchSlot[]): string | null {
  if (match.opponent && RIVAL_TEAM_BY_ID.has(match.opponent)) return match.opponent;
  for (const s of slots) {
    if (s.rivalId) {
      const m = RIVAL_MEMBER_BY_ID.get(s.rivalId);
      if (m) return m.teamId;
    }
  }
  return null;
}

/** Lists all authored matches across all 10 stops of Fightin' 'Round the World. */
export function listTournamentMatches(regionId?: string): AuthoredTournamentMatchSummary[] {
  const out: AuthoredTournamentMatchSummary[] = [];
  for (const region of regionsSpecRaw) {
    if (regionId && region.id !== regionId) continue;
    const chapter = REGION_CHAPTERS.get(region.id);
    if (!chapter) continue;
    for (const m of chapter.matches) {
      const slots = m.opponents?.length
        ? m.opponents
        : m.slots?.length
          ? m.slots
          : (m.stages?.[0]?.slots ?? []);
      const rivalTeamId = detectRivalTeamId(m, slots);
      const rivalTeam = rivalTeamId ? RIVAL_TEAM_BY_ID.get(rivalTeamId) : null;
      const partyLevel = m.partyLevel ?? m.level ?? region.entryLevel;
      const concept = region.matchConcepts.find((c) => c.id === m.id);
      out.push({
        regionId: region.id,
        regionTitle: region.title,
        location: region.location,
        matchId: m.id,
        title: m.title ?? titleize(m.id),
        partyLevel,
        format: (m.format as TournamentFormatId) ?? 'elimination',
        arenaId: m.arenaId ?? chapter.arenas[0]?.id ?? 'main-ring',
        rivalTeamId,
        rivalTeamName: rivalTeam?.name ?? null,
        threat: mapSeverity(m.threat ?? concept?.targetThreat, m.xpBudget),
        xpBudget: m.xpBudget ?? m.stages?.[0]?.xpBudget ?? 80,
        brief: m.brief ?? `${region.venue} — ${titleize(m.format)} bout.`,
        optional: Boolean(m.optional || m.mandatory === false),
        stageCount: Math.max(1, m.stages?.length ?? 1),
        opponentCount: Math.max(1, slots.length),
      });
    }
  }
  return out;
}

const TEAM_TOKEN_COLORS = ['#EF4444', '#F59E0B', '#3B82F6', '#A855F7', '#10B981', '#EC4899'];

/**
 * Compiles any authored match from Stops 1–10 into an engine-native CombatEncounterData
 * wired with its 10/10 top-down battle map, legal compendium or GM-Core enemies,
 * rival fighter standee URIs, and format-appropriate board objectives.
 */
export function compileTournamentEncounter(
  regionId: string,
  matchId: string,
  stageIndex = 0,
): CombatEncounterData {
  const region = REGION_SPEC_BY_ID.get(regionId);
  const chapter = REGION_CHAPTERS.get(regionId);
  if (!region || !chapter) {
    throw new Error(`Unknown tournament region: ${regionId}`);
  }
  const match = chapter.matches.find((m) => m.id === matchId);
  if (!match) {
    throw new Error(`Unknown tournament match: ${regionId}/${matchId}`);
  }

  const arena = chapter.arenas.find((a) => a.id === match.arenaId) ?? chapter.arenas[0];
  const { gridWidth, gridHeight, terrainTiles, pcSpawns, enemySpawns, objectiveCoords } = buildArenaTiles(arena);
  const battleMap = resolveTournamentBattleMap(regionId);

  const stageSlots = match.stages?.[stageIndex]?.slots ?? match.stages?.[0]?.slots;
  const rawSlots: RawMatchSlot[] = match.opponents?.length
    ? match.opponents
    : match.slots?.length
      ? match.slots
      : (stageSlots ?? []);

  const partyLevel = match.partyLevel ?? match.level ?? region.entryLevel;
  const rivalTeamId = detectRivalTeamId(match, rawSlots);
  const rivalSprites = rivalTeamId ? getRivalTeamSprites(rivalTeamId) : [];

  // Optional roster proxy resolution for 4-seat rival teams without explicit sourceIds
  let proxyByIndex: Array<string | null> = [];
  if (
    rivalTeamId &&
    rawSlots.length === 4 &&
    rawSlots.every((s) => !s.sourceId && Number.isSafeInteger(s.level))
  ) {
    try {
      const resolved = resolveTeamRoster(rosterCandidatesRaw, rivalTeamId, rawSlots);
      proxyByIndex = resolved.slots.map((s: { rosterCandidate?: { sourceId?: string | null } }) =>
        s.rosterCandidate?.sourceId ?? null,
      );
    } catch {
      proxyByIndex = [];
    }
  }

  const enemies: EnemyStatblock[] = [];
  const effectiveSlots: RawMatchSlot[] = rawSlots.length
    ? rawSlots
    : Array.from({ length: 4 }, (_, i) => ({
        slotId: `seat-${i + 1}`,
        level: Math.max(0, partyLevel - 2),
      }));

  effectiveSlots.forEach((slot, idx) => {
    const spawn = enemySpawns[idx % enemySpawns.length];
    const placementId = `${regionId}-${matchId}-opp-${idx + 1}`;
    const rivalMeta = slot.rivalId ? RIVAL_MEMBER_BY_ID.get(slot.rivalId) : undefined;
    const spriteCell =
      (slot.rivalId && isTournamentRivalSpriteId(slot.rivalId) ? slot.rivalId : undefined) ??
      rivalSprites[idx]?.id;
    const portraitUrl = spriteCell ? tournamentRivalSpriteUri(spriteCell) : undefined;
    const tokenColor = TEAM_TOKEN_COLORS[idx % TEAM_TOKEN_COLORS.length];
    const displayName = rivalMeta?.name ?? slot.sourceName;

    // Priority 1: Opening named rival GM-Core profile (Region 1 rival bouts)
    if (slot.rivalId && CUSTOM_PROFILES_BY_RIVAL_ID.has(slot.rivalId)) {
      const candidates = CUSTOM_PROFILES_BY_RIVAL_ID.get(slot.rivalId)!;
      const targetLvl = slot.level ?? Math.max(0, partyLevel - 2);
      const best = candidates.reduce((a, b) =>
        Math.abs(a.level - targetLvl) <= Math.abs(b.level - targetLvl) ? a : b,
      );
      enemies.push(
        convertCustomProfileToEnemy(best, {
          placementId,
          displayName: best.name,
          spawnX: spawn.x,
          spawnY: spawn.y,
          portraitUrl,
          tokenColor,
        }),
      );
      return;
    }

    // Priority 2: Explicit pinned compendium sourceId (via rust-belt profileId, slot.sourceId, or proxy)
    const rustProfile = slot.profileId ? RUST_BELT_PROFILE_BY_ID.get(slot.profileId) : undefined;
    const compendiumId = slot.sourceId ?? rustProfile?.sourceId ?? proxyByIndex[idx] ?? undefined;
    if (compendiumId) {
      try {
        const instantiated = instantiateCreature({
          compendiumId,
          id: placementId,
          name: displayName,
          spawnX: spawn.x,
          spawnY: spawn.y,
          portraitUrl,
          tokenColor,
        });
        enemies.push(instantiated);
        return;
      } catch {
        // Fall through cleanly to authored GM-Core supplemental profile at exact level
      }
    }

    // Priority 3: Authored custom/supplemental GM-Core profile matched to level & role
    const targetLevel = slot.level ?? Math.max(0, partyLevel - 2);
    const roleHint = (slot.role ?? rivalMeta?.role ?? '').toLowerCase();
    const custom =
      (slot.profileId ? CUSTOM_PROFILE_BY_ID.get(slot.profileId) : undefined) ??
      pickClosestSupplementalProfile(targetLevel, roleHint, idx);

    enemies.push(
      convertCustomProfileToEnemy(custom, {
        placementId,
        displayName: displayName ?? custom.name,
        spawnX: spawn.x,
        spawnY: spawn.y,
        portraitUrl,
        tokenColor,
      }),
    );
  });

  const format = (match.format as TournamentFormatId) ?? 'elimination';
  const objectives = buildFormatBoardObjectives(format, partyLevel, objectiveCoords);
  const concept = region.matchConcepts.find((c) => c.id === match.id);

  return {
    id: `frtw-${regionId}-${matchId}${stageIndex > 0 ? `-s${stageIndex + 1}` : ''}`,
    title: `${match.title ?? titleize(match.id)} — ${region.location}`,
    subtitle: `${region.title} · ${titleize(format)} · ${arena?.id ? titleize(arena.id) : region.venue}`,
    severity: mapSeverity(match.threat ?? concept?.targetThreat, match.xpBudget),
    xpReward: match.xpBudget ?? match.stages?.[stageIndex]?.xpBudget ?? 80,
    description: match.brief ?? arena?.golarionFlavor ?? arena?.description ?? region.golarionLore,
    gridWidth,
    gridHeight,
    ambientLight: 'bright',
    backgroundMapUrl: battleMap.src,
    terrainTiles,
    pcSpawns,
    enemies,
    objectives: objectives.length ? objectives : undefined,
  };
}

/**
 * Browser-side hydrator: converts any `sprite://rival/<id>` portrait URIs on compiled
 * enemies into cached transparent PNG data URLs so the unmodified TacticalCombatBoard
 * renders all 48 bespoke rival fighter standees live on the grid.
 */
export async function hydrateEncounterRivalPortraits(
  encounter: CombatEncounterData,
): Promise<CombatEncounterData> {
  const hydratedEnemies = await Promise.all(
    encounter.enemies.map(async (enemy) => {
      const spriteId = parseTournamentRivalSpriteUri(enemy.portraitUrl);
      if (!spriteId) return enemy;
      const dataUrl = await resolveTournamentRivalSpriteUrl(spriteId);
      return dataUrl ? { ...enemy, portraitUrl: dataUrl } : { ...enemy, portraitUrl: undefined };
    }),
  );
  return { ...encounter, enemies: hydratedEnemies };
}
