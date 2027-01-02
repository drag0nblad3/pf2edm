import { useEffect, useState } from 'react';
import frontierBannerSrc from '../assets/images/side_frontier_banner_1797021494315.webp';
import tournamentBannerSrc from '../assets/images/side_tournament_banner_1797021497754.webp';
import worldBeneathBannerSrc from '../assets/images/side_world_beneath_banner_1797021498783.webp';
import frontierBiomesSheetSrc from '../assets/images/side_frontier_biomes_1797021502417.webp';
import frontierBuildingsSheetSrc from '../assets/images/side_frontier_buildings_1797021903418.webp';
import frontierSiegesSheetSrc from '../assets/images/side_frontier_sieges_1797021904465.webp';
import frontierSpecialists1Src from '../assets/images/side_frontier_specialists_1_1797023584868.webp';
import frontierSpecialists2Src from '../assets/images/side_frontier_specialists_2_1797023588076.webp';
import frontierSpecialists3Src from '../assets/images/side_frontier_specialists_3_1797023591935.webp';
import frontierSpecialists4Src from '../assets/images/side_frontier_specialists_4_1797023595529.webp';
import frontierFactionsSheetSrc from '../assets/images/side_frontier_factions_1797023596303.webp';
import frontierThreatsEpiloguesSrc from '../assets/images/side_frontier_threats_epilogues_1797028771075.webp';
import tournamentEmblemsSheetSrc from '../assets/images/side_tournament_emblems_1797021507374.webp';
import tournamentSponsorsSheetSrc from '../assets/images/side_tournament_sponsors_1797023595735.webp';
import tournamentTrophiesSheetSrc from '../assets/images/side_tournament_trophies_1797028770661.webp';
import tournamentCoachesSheetSrc from '../assets/images/side_tournament_coaches_1797099318838.webp';
import tournamentArenasASheetSrc from '../assets/images/side_tournament_arenas_a_1797021893237.webp';
import tournamentArenasBSheetSrc from '../assets/images/side_tournament_arenas_b_1797021894301.webp';
import worldBeneathChambersSheetSrc from '../assets/images/side_world_beneath_chambers_1797021506192.webp';
import worldBeneathChambersBSheetSrc from '../assets/images/side_world_beneath_chambers_b_1797028762285.webp';
import worldBeneathChambersCSheetSrc from '../assets/images/side_world_beneath_chambers_c_1797096276489.webp';
import worldBeneathCrossPuzzlesSheetSrc from '../assets/images/side_world_beneath_cross_puzzles_1797099320238.webp';
import worldBeneathFactionsSheetSrc from '../assets/images/side_world_beneath_factions_1797028762171.webp';
import worldBeneathNpcsASheetSrc from '../assets/images/side_world_beneath_npcs_a_1797028765710.webp';
import worldBeneathNpcsBSheetSrc from '../assets/images/side_world_beneath_npcs_b_1797028768896.webp';
import worldBeneathRelicsSheetSrc from '../assets/images/side_world_beneath_relics_1797021898039.webp';
import worldBeneathEndingsSheetSrc from '../assets/images/side_world_beneath_endings_1797021901837.webp';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';
import {
  FRONTIER_BIOME_GRID,
  FRONTIER_BIOME_PLATES,
  FRONTIER_BUILDING_CELLS,
  FRONTIER_BUILDING_GRID,
  FRONTIER_EPILOGUE_PLATES,
  FRONTIER_FACTION_EMBLEMS,
  FRONTIER_FACTION_GRID,
  FRONTIER_SIEGE_GRID,
  FRONTIER_SIEGE_PLATES,
  FRONTIER_SPECIALIST_GRID,
  FRONTIER_SPECIALIST_PORTRAITS,
  FRONTIER_THREAT_EPILOGUE_GRID,
  FRONTIER_THREAT_PLATES,
  SIDE_CAMPAIGN_BANNER_META,
  TOURNAMENT_ARENA_A_GRID,
  TOURNAMENT_ARENA_B_GRID,
  TOURNAMENT_ARENA_PLATES,
  TOURNAMENT_EMBLEM_CELLS,
  TOURNAMENT_EMBLEM_GRID,
  TOURNAMENT_EMBLEM_LIST,
  TOURNAMENT_SPONSOR_EMBLEMS,
  TOURNAMENT_SPONSOR_GRID,
  TOURNAMENT_COACH_GRID,
  TOURNAMENT_COACH_PORTRAITS,
  TOURNAMENT_TROPHY_CELLS,
  TOURNAMENT_TROPHY_GRID,
  WORLD_BENEATH_CHAMBER_C_GRID,
  WORLD_BENEATH_CHAMBER_GRID,
  WORLD_BENEATH_CHAMBER_PLATES,
  WORLD_BENEATH_CROSS_PUZZLE_GRID,
  WORLD_BENEATH_CROSS_PUZZLE_PLATES,
  WORLD_BENEATH_ENDING_GRID,
  WORLD_BENEATH_ENDING_PLATES,
  WORLD_BENEATH_FACTION_EMBLEMS,
  WORLD_BENEATH_FACTION_GRID,
  WORLD_BENEATH_NPC_A_GRID,
  WORLD_BENEATH_NPC_B_GRID,
  WORLD_BENEATH_NPC_PORTRAITS,
  WORLD_BENEATH_RELIC_CELLS,
  WORLD_BENEATH_RELIC_GRID,
  resolveTournamentEmblemCell,
  type SideCampaignId,
} from './sideCampaignArtMetadata';

export {
  FRONTIER_BIOME_PLATES,
  FRONTIER_BUILDING_CELLS,
  FRONTIER_EPILOGUE_PLATES,
  FRONTIER_FACTION_EMBLEMS,
  FRONTIER_SIEGE_PLATES,
  FRONTIER_SPECIALIST_PORTRAITS,
  FRONTIER_THREAT_PLATES,
  SIDE_CAMPAIGN_BANNER_META,
  TOURNAMENT_ARENA_PLATES,
  TOURNAMENT_COACH_PORTRAITS,
  TOURNAMENT_EMBLEM_CELLS,
  TOURNAMENT_EMBLEM_LIST,
  TOURNAMENT_SPONSOR_EMBLEMS,
  TOURNAMENT_TROPHY_CELLS,
  WORLD_BENEATH_CHAMBER_PLATES,
  WORLD_BENEATH_CROSS_PUZZLE_PLATES,
  WORLD_BENEATH_ENDING_PLATES,
  WORLD_BENEATH_FACTION_EMBLEMS,
  WORLD_BENEATH_NPC_PORTRAITS,
  WORLD_BENEATH_RELIC_CELLS,
  resolveTournamentEmblemCell,
  type SideCampaignId,
};

export const SIDE_CAMPAIGN_BANNER_SRCS: Readonly<Record<SideCampaignId, string>> = {
  frontier: frontierBannerSrc,
  tournament: tournamentBannerSrc,
  'world-beneath': worldBeneathBannerSrc,
};

export const SIDE_CAMPAIGN_SHEET_SRCS = {
  frontierBiomes: frontierBiomesSheetSrc,
  frontierBuildings: frontierBuildingsSheetSrc,
  frontierSieges: frontierSiegesSheetSrc,
  frontierSpecialists1: frontierSpecialists1Src,
  frontierSpecialists2: frontierSpecialists2Src,
  frontierSpecialists3: frontierSpecialists3Src,
  frontierSpecialists4: frontierSpecialists4Src,
  frontierFactions: frontierFactionsSheetSrc,
  frontierThreatsEpilogues: frontierThreatsEpiloguesSrc,
  tournamentEmblems: tournamentEmblemsSheetSrc,
  tournamentSponsors: tournamentSponsorsSheetSrc,
  tournamentTrophies: tournamentTrophiesSheetSrc,
  tournamentCoaches: tournamentCoachesSheetSrc,
  tournamentArenasA: tournamentArenasASheetSrc,
  tournamentArenasB: tournamentArenasBSheetSrc,
  worldBeneathChambers: worldBeneathChambersSheetSrc,
  worldBeneathChambersB: worldBeneathChambersBSheetSrc,
  worldBeneathChambersC: worldBeneathChambersCSheetSrc,
  worldBeneathCrossPuzzles: worldBeneathCrossPuzzlesSheetSrc,
  worldBeneathFactions: worldBeneathFactionsSheetSrc,
  worldBeneathNpcsA: worldBeneathNpcsASheetSrc,
  worldBeneathNpcsB: worldBeneathNpcsBSheetSrc,
  worldBeneathRelics: worldBeneathRelicsSheetSrc,
  worldBeneathEndings: worldBeneathEndingsSheetSrc,
} as const;

const SPECIALIST_SHEETS: Readonly<Record<1 | 2 | 3 | 4, string>> = {
  1: frontierSpecialists1Src,
  2: frontierSpecialists2Src,
  3: frontierSpecialists3Src,
  4: frontierSpecialists4Src,
};

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
const sliceCache = new Map<string, string>();
const sliceInflight = new Map<string, Promise<string | undefined>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

export interface AtlasSliceOptions {
  cacheKey: string;
  src: string;
  cols: number;
  rows: number;
  col: number;
  row: number;
  insetXRatio?: number;
  insetTopRatio?: number;
  insetBottomRatio?: number;
  transparentWhiteBackdrop?: boolean;
  outputMaxPx?: number;
}

async function sliceAtlasCell(opts: AtlasSliceOptions): Promise<string | undefined> {
  if (typeof window === 'undefined') return undefined;
  const cached = sliceCache.get(opts.cacheKey);
  if (cached) return cached;
  const inflight = sliceInflight.get(opts.cacheKey);
  if (inflight) return inflight;

  const task = (async () => {
    const img = await loadImage(opts.src);
    if (!img) return undefined;

    const cellW = img.width / opts.cols;
    const cellH = img.height / opts.rows;
    const ix = (opts.insetXRatio ?? 0) * cellW;
    const it = (opts.insetTopRatio ?? 0) * cellH;
    const ib = (opts.insetBottomRatio ?? 0) * cellH;

    const sx = opts.col * cellW + ix;
    const sy = opts.row * cellH + it;
    const sw = Math.max(1, cellW - ix * 2);
    const sh = Math.max(1, cellH - it - ib);

    const maxPx = opts.outputMaxPx ?? 560;
    const scale = Math.min(1, maxPx / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (opts.transparentWhiteBackdrop) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const dataUrl = opts.transparentWhiteBackdrop
      ? await removeBackdropToTransparentPng(canvas.toDataURL('image/png'), {
          maxDimension: maxPx,
          tolerance: 42,
          featherRange: 26,
        })
      : canvas.toDataURL('image/jpeg', 0.9);

    sliceCache.set(opts.cacheKey, dataUrl);
    return dataUrl;
  })()
    .catch(() => undefined)
    .finally(() => {
      sliceInflight.delete(opts.cacheKey);
    });

  sliceInflight.set(opts.cacheKey, task);
  return task;
}

export function useAtlasSliceCell(opts: AtlasSliceOptions | undefined): string | undefined {
  const key = opts?.cacheKey;
  const [loaded, setLoaded] = useState<{ key: string; url: string | undefined }>();
  const src = key ? sliceCache.get(key) ?? (loaded?.key === key ? loaded.url : undefined) : undefined;

  useEffect(() => {
    if (!opts || !key) {
      setLoaded(undefined);
      return;
    }
    const cached = sliceCache.get(key);
    if (cached) {
      setLoaded({ key, url: cached });
      return;
    }
    let alive = true;
    sliceAtlasCell(opts).then((url) => {
      if (alive) setLoaded({ key, url });
    });
    return () => {
      alive = false;
    };
  }, [key]);

  return src;
}

const useSlicedCell = useAtlasSliceCell;

export function useFrontierBiomePlate(regionId?: string): string | undefined {
  const cell = regionId ? FRONTIER_BIOME_PLATES[regionId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-biome:${cell.col},${cell.row}`,
          src: frontierBiomesSheetSrc,
          cols: FRONTIER_BIOME_GRID.cols,
          rows: FRONTIER_BIOME_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.018,
          insetTopRatio: 0.02,
          insetBottomRatio: 0.02,
          outputMaxPx: 640,
        }
      : undefined
  );
}

export function useFrontierBuildingIcon(familyId?: string): string | undefined {
  const cell = familyId ? FRONTIER_BUILDING_CELLS[familyId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-building:${cell.id}`,
          src: frontierBuildingsSheetSrc,
          cols: FRONTIER_BUILDING_GRID.cols,
          rows: FRONTIER_BUILDING_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.01,
          insetTopRatio: 0.01,
          insetBottomRatio: 0.01,
          transparentWhiteBackdrop: true,
          outputMaxPx: 300,
        }
      : undefined
  );
}

export function useFrontierSiegePlate(defenseId?: string): string | undefined {
  const cell = defenseId ? FRONTIER_SIEGE_PLATES[defenseId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-siege:${cell.id}`,
          src: frontierSiegesSheetSrc,
          cols: FRONTIER_SIEGE_GRID.cols,
          rows: FRONTIER_SIEGE_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.018,
          insetTopRatio: 0.02,
          insetBottomRatio: 0.02,
          outputMaxPx: 640,
        }
      : undefined
  );
}

export function useFrontierSpecialistPortrait(specialistId?: string): string | undefined {
  const cell = specialistId ? FRONTIER_SPECIALIST_PORTRAITS[specialistId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-specialist:${cell.id}`,
          src: SPECIALIST_SHEETS[cell.sheet],
          cols: FRONTIER_SPECIALIST_GRID.cols,
          rows: FRONTIER_SPECIALIST_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.018,
          insetTopRatio: 0.018,
          insetBottomRatio: cell.sheet === 2 ? 0.02 : 0.125,
          outputMaxPx: 360,
        }
      : undefined
  );
}

export function useFrontierFactionEmblem(factionId?: string): string | undefined {
  const cell = factionId ? FRONTIER_FACTION_EMBLEMS[factionId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-faction:${cell.id}`,
          src: frontierFactionsSheetSrc,
          cols: FRONTIER_FACTION_GRID.cols,
          rows: FRONTIER_FACTION_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.015,
          insetTopRatio: 0.015,
          insetBottomRatio: 0.015,
          transparentWhiteBackdrop: true,
          outputMaxPx: 300,
        }
      : undefined
  );
}

export function useTournamentArenaPlate(stopId?: string): string | undefined {
  const cell = stopId ? TOURNAMENT_ARENA_PLATES[stopId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `tournament-arena:${cell.id}`,
          src: cell.sheet === 'a' ? tournamentArenasASheetSrc : tournamentArenasBSheetSrc,
          cols: cell.sheet === 'a' ? TOURNAMENT_ARENA_A_GRID.cols : TOURNAMENT_ARENA_B_GRID.cols,
          rows: cell.sheet === 'a' ? TOURNAMENT_ARENA_A_GRID.rows : TOURNAMENT_ARENA_B_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.018,
          insetTopRatio: 0.02,
          insetBottomRatio: cell.sheet === 'a' ? 0.135 : 0.02,
          outputMaxPx: 640,
        }
      : undefined
  );
}

export function useTournamentSponsorEmblem(sponsorId?: string): string | undefined {
  const cell = sponsorId ? TOURNAMENT_SPONSOR_EMBLEMS[sponsorId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `tournament-sponsor:${cell.id}`,
          src: tournamentSponsorsSheetSrc,
          cols: TOURNAMENT_SPONSOR_GRID.cols,
          rows: TOURNAMENT_SPONSOR_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.015,
          insetTopRatio: 0.015,
          insetBottomRatio: 0.015,
          transparentWhiteBackdrop: true,
          outputMaxPx: 300,
        }
      : undefined
  );
}

export function useFrontierThreatPlate(threatId?: string): string | undefined {
  const cell = threatId ? FRONTIER_THREAT_PLATES[threatId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-threat:${cell.id}`,
          src: frontierThreatsEpiloguesSrc,
          cols: FRONTIER_THREAT_EPILOGUE_GRID.cols,
          rows: FRONTIER_THREAT_EPILOGUE_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.015,
          insetTopRatio: 0.018,
          insetBottomRatio: 0.018,
          outputMaxPx: 480,
        }
      : undefined
  );
}

export function useFrontierEpiloguePlate(epilogueId?: string): string | undefined {
  const cell = epilogueId ? FRONTIER_EPILOGUE_PLATES[epilogueId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `frontier-epilogue:${cell.id}`,
          src: frontierThreatsEpiloguesSrc,
          cols: FRONTIER_THREAT_EPILOGUE_GRID.cols,
          rows: FRONTIER_THREAT_EPILOGUE_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.015,
          insetTopRatio: 0.018,
          insetBottomRatio: 0.018,
          outputMaxPx: 560,
        }
      : undefined
  );
}

export function useTournamentTrophyIcon(accoladeId?: string): string | undefined {
  const cell = accoladeId ? TOURNAMENT_TROPHY_CELLS[accoladeId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `tournament-trophy:${cell.id}`,
          src: tournamentTrophiesSheetSrc,
          cols: TOURNAMENT_TROPHY_GRID.cols,
          rows: TOURNAMENT_TROPHY_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.01,
          insetTopRatio: 0.01,
          insetBottomRatio: 0.01,
          transparentWhiteBackdrop: true,
          outputMaxPx: 280,
        }
      : undefined
  );
}

export function useWorldBeneathChamberPlate(regionId?: string): string | undefined {
  const cell = regionId ? WORLD_BENEATH_CHAMBER_PLATES[regionId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `world-beneath-chamber:${cell.sheet}:${cell.col},${cell.row}`,
          src:
            cell.sheet === 'a'
              ? worldBeneathChambersSheetSrc
              : cell.sheet === 'b'
                ? worldBeneathChambersBSheetSrc
                : worldBeneathChambersCSheetSrc,
          cols: cell.sheet === 'c' ? WORLD_BENEATH_CHAMBER_C_GRID.cols : WORLD_BENEATH_CHAMBER_GRID.cols,
          rows: cell.sheet === 'c' ? WORLD_BENEATH_CHAMBER_C_GRID.rows : WORLD_BENEATH_CHAMBER_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: cell.sheet === 'a' ? 0.018 : cell.sheet === 'c' ? 0.02 : 0.04,
          insetTopRatio: cell.sheet === 'a' ? 0.02 : cell.sheet === 'c' ? 0.022 : 0.045,
          insetBottomRatio: cell.sheet === 'a' ? 0.135 : cell.sheet === 'c' ? 0.022 : 0.045,
          outputMaxPx: 640,
        }
      : undefined
  );
}

export function useWorldBeneathFactionEmblem(factionId?: string): string | undefined {
  const cell = factionId ? WORLD_BENEATH_FACTION_EMBLEMS[factionId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `world-beneath-faction:${cell.id}`,
          src: worldBeneathFactionsSheetSrc,
          cols: WORLD_BENEATH_FACTION_GRID.cols,
          rows: WORLD_BENEATH_FACTION_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.025,
          insetTopRatio: 0.025,
          insetBottomRatio: 0.145,
          transparentWhiteBackdrop: true,
          outputMaxPx: 300,
        }
      : undefined
  );
}

export function useWorldBeneathNpcPortrait(npcId?: string): string | undefined {
  const cell = npcId ? WORLD_BENEATH_NPC_PORTRAITS[npcId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `world-beneath-npc:${cell.id}`,
          src: cell.sheet === 'a' ? worldBeneathNpcsASheetSrc : worldBeneathNpcsBSheetSrc,
          cols: cell.sheet === 'a' ? WORLD_BENEATH_NPC_A_GRID.cols : WORLD_BENEATH_NPC_B_GRID.cols,
          rows: cell.sheet === 'a' ? WORLD_BENEATH_NPC_A_GRID.rows : WORLD_BENEATH_NPC_B_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: cell.sheet === 'a' ? 0.07 : 0.095,
          insetTopRatio: cell.sheet === 'a' ? 0.075 : 0.095,
          insetBottomRatio: cell.sheet === 'a' ? 0.075 : 0.095,
          outputMaxPx: 340,
        }
      : undefined
  );
}

export function useWorldBeneathRelicIcon(relicId?: string): string | undefined {
  const cell = relicId ? WORLD_BENEATH_RELIC_CELLS[relicId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `world-beneath-relic:${cell.id}`,
          src: worldBeneathRelicsSheetSrc,
          cols: WORLD_BENEATH_RELIC_GRID.cols,
          rows: WORLD_BENEATH_RELIC_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.015,
          insetTopRatio: 0.015,
          insetBottomRatio: 0.015,
          transparentWhiteBackdrop: true,
          outputMaxPx: 280,
        }
      : undefined
  );
}

export function useWorldBeneathEndingPlate(endingId?: string): string | undefined {
  const cell = endingId ? WORLD_BENEATH_ENDING_PLATES[endingId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `world-beneath-ending:${cell.id}`,
          src: worldBeneathEndingsSheetSrc,
          cols: WORLD_BENEATH_ENDING_GRID.cols,
          rows: WORLD_BENEATH_ENDING_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.018,
          insetTopRatio: 0.02,
          insetBottomRatio: 0.02,
          outputMaxPx: 560,
        }
      : undefined
  );
}

export function useTournamentTeamEmblem(teamIdOrName?: string): string | undefined {
  const cell = resolveTournamentEmblemCell(teamIdOrName);
  return useSlicedCell(
    cell
      ? {
          cacheKey: `tournament-emblem:${cell.teamId}`,
          src: tournamentEmblemsSheetSrc,
          cols: TOURNAMENT_EMBLEM_GRID.cols,
          rows: TOURNAMENT_EMBLEM_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.015,
          insetTopRatio: 0.015,
          insetBottomRatio: 0.015,
          transparentWhiteBackdrop: true,
          outputMaxPx: 320,
        }
      : undefined
  );
}

export function useTournamentCoachPortrait(coachId?: string): string | undefined {
  const cell = coachId ? TOURNAMENT_COACH_PORTRAITS[coachId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `tournament-coach:${cell.id}`,
          src: tournamentCoachesSheetSrc,
          cols: TOURNAMENT_COACH_GRID.cols,
          rows: TOURNAMENT_COACH_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.02,
          insetTopRatio: 0.02,
          insetBottomRatio: 0.02,
          outputMaxPx: 360,
        }
      : undefined
  );
}

export function useWorldBeneathCrossPuzzlePlate(puzzleId?: string): string | undefined {
  const cell = puzzleId ? WORLD_BENEATH_CROSS_PUZZLE_PLATES[puzzleId] : undefined;
  return useSlicedCell(
    cell
      ? {
          cacheKey: `world-beneath-cross-puzzle:${cell.id}`,
          src: worldBeneathCrossPuzzlesSheetSrc,
          cols: WORLD_BENEATH_CROSS_PUZZLE_GRID.cols,
          rows: WORLD_BENEATH_CROSS_PUZZLE_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.02,
          insetTopRatio: 0.022,
          insetBottomRatio: 0.022,
          outputMaxPx: 640,
        }
      : undefined
  );
}

