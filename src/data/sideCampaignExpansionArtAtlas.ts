import wbLeadersBossesSheetSrc from '../assets/images/side_wb_leaders_and_bosses_1797101334547.webp';
import tournamentGildedLedgerSheetSrc from '../assets/images/side_tournament_gilded_ledger_1797101335925.webp';
import tournamentPaddockIconsSheetSrc from '../assets/images/side_tournament_paddock_icons_1797101338970.webp';
import tournamentOutfitterGearSheetSrc from '../assets/images/side_tournament_outfitter_gear_1797101342736.webp';
import wbIconicBattleMapsSheetSrc from '../assets/images/side_map_sheet_wb_iconic_1797101342803.webp';
import frontierTerritoryBattleMapsSheetSrc from '../assets/images/side_map_sheet_frontier_territories_1797101344331.webp';
import { useAtlasSliceCell } from './sideCampaignArtAtlas';
import {
  TOURNAMENT_DRILL_ICONS,
  TOURNAMENT_GILDED_LEDGER_ACTS,
  TOURNAMENT_GILDED_LEDGER_GRID,
  TOURNAMENT_OUTFITTER_GRID,
  TOURNAMENT_OUTFITTER_ICONS,
  TOURNAMENT_PADDOCK_ICON_GRID,
  TOURNAMENT_PRESS_ICONS,
  WORLD_BENEATH_LEADER_BOSS_CELLS,
  WORLD_BENEATH_LEADER_BOSS_GRID,
} from './sideCampaignExpansionArtMetadata';

export const SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS = {
  worldBeneathLeadersBosses: wbLeadersBossesSheetSrc,
  tournamentGildedLedger: tournamentGildedLedgerSheetSrc,
  tournamentPaddockIcons: tournamentPaddockIconsSheetSrc,
  tournamentOutfitterGear: tournamentOutfitterGearSheetSrc,
  worldBeneathIconicBattleMaps: wbIconicBattleMapsSheetSrc,
  frontierTerritoryBattleMaps: frontierTerritoryBattleMapsSheetSrc,
} as const;

export function useWorldBeneathLeaderOrBossPortrait(id?: string): string | undefined {
  const cell = id ? WORLD_BENEATH_LEADER_BOSS_CELLS[id] : undefined;
  return useAtlasSliceCell(
    cell
      ? {
          cacheKey: `wb-leader-boss:${cell.id}`,
          src: wbLeadersBossesSheetSrc,
          cols: WORLD_BENEATH_LEADER_BOSS_GRID.cols,
          rows: WORLD_BENEATH_LEADER_BOSS_GRID.rows,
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

export function useTournamentStoryActPlate(actNumber?: number): string | undefined {
  const actKey = actNumber ? `act-${Math.max(1, Math.min(4, actNumber))}` : undefined;
  const cell = actKey ? TOURNAMENT_GILDED_LEDGER_ACTS[actKey] : undefined;
  return useAtlasSliceCell(
    cell
      ? {
          cacheKey: `tournament-story:${cell.id}`,
          src: tournamentGildedLedgerSheetSrc,
          cols: TOURNAMENT_GILDED_LEDGER_GRID.cols,
          rows: TOURNAMENT_GILDED_LEDGER_GRID.rows,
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

export function useTournamentDrillIcon(drillId?: string): string | undefined {
  const cell = drillId ? TOURNAMENT_DRILL_ICONS[drillId] : undefined;
  return useAtlasSliceCell(
    cell
      ? {
          cacheKey: `tournament-drill:${cell.id}`,
          src: tournamentPaddockIconsSheetSrc,
          cols: TOURNAMENT_PADDOCK_ICON_GRID.cols,
          rows: TOURNAMENT_PADDOCK_ICON_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.045,
          insetTopRatio: 0.045,
          insetBottomRatio: 0.045,
          outputMaxPx: 256,
        }
      : undefined
  );
}

export function useTournamentPressIcon(stanceId?: string): string | undefined {
  const cell = stanceId ? TOURNAMENT_PRESS_ICONS[stanceId] : undefined;
  return useAtlasSliceCell(
    cell
      ? {
          cacheKey: `tournament-press:${cell.id}`,
          src: tournamentPaddockIconsSheetSrc,
          cols: TOURNAMENT_PADDOCK_ICON_GRID.cols,
          rows: TOURNAMENT_PADDOCK_ICON_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.045,
          insetTopRatio: 0.045,
          insetBottomRatio: 0.045,
          outputMaxPx: 256,
        }
      : undefined
  );
}

export function useTournamentOutfitterIcon(itemId?: string): string | undefined {
  const cell = itemId ? TOURNAMENT_OUTFITTER_ICONS[itemId] : undefined;
  return useAtlasSliceCell(
    cell
      ? {
          cacheKey: `tournament-outfitter:${cell.id}`,
          src: tournamentOutfitterGearSheetSrc,
          cols: TOURNAMENT_OUTFITTER_GRID.cols,
          rows: TOURNAMENT_OUTFITTER_GRID.rows,
          col: cell.col,
          row: cell.row,
          insetXRatio: 0.02,
          insetTopRatio: 0.02,
          insetBottomRatio: 0.02,
          transparentWhiteBackdrop: true,
          outputMaxPx: 280,
        }
      : undefined
  );
}
