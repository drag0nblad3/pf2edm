import { useEffect, useState } from 'react';
import sheetBellsAct1 from '../assets/images/bells_token_sheet_1798314466928.webp';
import sheetBellsAct2to7 from '../assets/images/side_bells_act2_to_7_tokens_1798421190878.webp';
import sheetChainsAct1 from '../assets/images/chains_token_sheet_1798314466150.webp';
import sheetChainsAct2to7 from '../assets/images/side_chains_act2_to_7_tokens_1798421191546.webp';
import sheetFrontierRaidersWilds from '../assets/images/side_frontier_raiders_wilds_1798421194250.webp';
import sheetFrontierRuinsThreats from '../assets/images/side_frontier_ruins_threats_1798421196959.webp';
import sheetWbNarvothSekamina from '../assets/images/side_wb_narvoth_sekamina_1798421196200.webp';
import sheetWbOrvAbyss from '../assets/images/side_wb_orv_abyss_1798421197218.webp';
import sheetSeedBackdrops from '../assets/images/seed_campaign_backdrops_1798314454934.webp';
import sheetSeedPortraits from '../assets/images/seed_campaign_portraits_1798314458469.webp';
import sheetSeedRelics from '../assets/images/seed_campaign_relics_1798314460545.webp';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';
import type { CombatEncounterData } from '../types/pf2e';
import {
  SIDE_CAMPAIGN_SPRITE_LIST,
  SIDE_CAMPAIGN_SPRITES,
  SIDE_CAMPAIGN_SPRITE_SHEET_METADATA,
  SIDE_CAMPAIGN_SPRITE_SHEET_ORDER,
  getSideCampaignSheetsForCampaign,
  getSideCampaignSprites,
  isSideCampaignSpriteId,
  parseSideCampaignSpriteUri,
  resolveSideCampaignCreatureSpriteId,
  sideCampaignSpriteUri,
  type SideCampaignSpriteCampaignId,
  type SideCampaignSpriteCell,
  type SideCampaignSpriteId,
  type SideCampaignSpriteSheetId,
  type SideCampaignSpriteSheetMetadata,
} from './sideCampaignSpriteMetadata';

export {
  SIDE_CAMPAIGN_SPRITE_LIST,
  SIDE_CAMPAIGN_SPRITES,
  SIDE_CAMPAIGN_SPRITE_SHEET_METADATA,
  SIDE_CAMPAIGN_SPRITE_SHEET_ORDER,
  getSideCampaignSheetsForCampaign,
  getSideCampaignSprites,
  isSideCampaignSpriteId,
  parseSideCampaignSpriteUri,
  resolveSideCampaignCreatureSpriteId,
  sideCampaignSpriteUri,
  type SideCampaignSpriteCampaignId,
  type SideCampaignSpriteCell,
  type SideCampaignSpriteId,
  type SideCampaignSpriteSheetId,
  type SideCampaignSpriteSheetMetadata,
};

export interface SideCampaignSpriteSheetDef extends SideCampaignSpriteSheetMetadata {
  readonly src: string;
}

export const SIDE_CAMPAIGN_SPRITE_SHEETS: Readonly<
  Record<SideCampaignSpriteSheetId, SideCampaignSpriteSheetDef>
> = {
  bells_act1_tokens: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.bells_act1_tokens,
    src: sheetBellsAct1,
  },
  bells_act2_to_7_tokens: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.bells_act2_to_7_tokens,
    src: sheetBellsAct2to7,
  },
  chains_act1_tokens: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.chains_act1_tokens,
    src: sheetChainsAct1,
  },
  chains_act2_to_7_tokens: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.chains_act2_to_7_tokens,
    src: sheetChainsAct2to7,
  },
  frontier_raiders_wilds: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.frontier_raiders_wilds,
    src: sheetFrontierRaidersWilds,
  },
  frontier_ruins_threats: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.frontier_ruins_threats,
    src: sheetFrontierRuinsThreats,
  },
  wb_narvoth_sekamina: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.wb_narvoth_sekamina,
    src: sheetWbNarvothSekamina,
  },
  wb_orv_abyss: {
    ...SIDE_CAMPAIGN_SPRITE_SHEET_METADATA.wb_orv_abyss,
    src: sheetWbOrvAbyss,
  },
};

/** Shared bundled seed sheets containing Bells & Chains portraits, narrative backdrops, and relic tiers. */
export const SIDE_CAMPAIGN_SEED_ART_SHEETS = {
  backdrops: sheetSeedBackdrops,
  portraits: sheetSeedPortraits,
  relics: sheetSeedRelics,
} as const;

const sheetImageCache = new Map<SideCampaignSpriteSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<SideCampaignSpriteId, string>();
const slicedInflight = new Map<SideCampaignSpriteId, Promise<string | undefined>>();

function loadSheetImage(sheetId: SideCampaignSpriteSheetId): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImageCache.get(sheetId);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = SIDE_CAMPAIGN_SPRITE_SHEETS[sheetId].src;
  });
  sheetImageCache.set(sheetId, p);
  return p;
}

/**
 * Strips foreground pixel islands entering purely from a neighbor cell's outer left/right
 * boundary (e.g., an adjacent creature's spear tip or wingtip), while preserving the target
 * standee's full body, weapons, and floating aura effects.
 */
function pruneAdjacentCellBleed(
  canvas: HTMLCanvasElement,
  coreLeftPx: number,
  coreRightPx: number,
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;
  const isFg = new Uint8Array(total);
  for (let p = 0; p < total; p++) {
    const off = p * 4;
    if (data[off + 3] > 24 && (data[off] < 236 || data[off + 1] < 236 || data[off + 2] < 236)) {
      isFg[p] = 1;
    }
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const coreCenterX = (coreLeftPx + coreRightPx) * 0.5;
  const innerZoneHalf = Math.max(12, (coreRightPx - coreLeftPx) * 0.28);

  for (let start = 0; start < total; start++) {
    if (!isFg[start] || visited[start]) continue;
    let head = 0;
    let tail = 0;
    visited[start] = 1;
    queue[tail++] = start;

    let touchesOuterLeft = false;
    let touchesOuterRight = false;
    let overlapsInnerCore = false;
    let minX = w;
    let maxX = 0;

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (x <= 1) touchesOuterLeft = true;
      if (x >= w - 2) touchesOuterRight = true;
      if (Math.abs(x - coreCenterX) <= innerZoneHalf) overlapsInnerCore = true;

      if (x > 0 && isFg[p - 1] && !visited[p - 1]) {
        visited[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x < w - 1 && isFg[p + 1] && !visited[p + 1]) {
        visited[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (y > 0 && isFg[p - w] && !visited[p - w]) {
        visited[p - w] = 1;
        queue[tail++] = p - w;
      }
      if (y < h - 1 && isFg[p + w] && !visited[p + w]) {
        visited[p + w] = 1;
        queue[tail++] = p + w;
      }
    }

    const purelyInLeftMargin = maxX < coreLeftPx + 4;
    const purelyInRightMargin = minX > coreRightPx - 4;
    const neighborIntrusion =
      !overlapsInnerCore &&
      (touchesOuterLeft || touchesOuterRight || purelyInLeftMargin || purelyInRightMargin);

    if (neighborIntrusion) {
      for (let i = 0; i < tail; i++) {
        const off = queue[i] * 4;
        data[off] = 255;
        data[off + 1] = 255;
        data[off + 2] = 255;
        data[off + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Slices a single full-body tactical standee from its 4x2 sheet, prunes adjacent-cell
 * intrusion, and runs BFS white-backdrop cutout to return a transparent PNG data URL.
 */
export async function resolveSideCampaignSpriteUrl(
  spriteId: SideCampaignSpriteId,
  cellOutputPx = 360,
): Promise<string | undefined> {
  if (typeof window === 'undefined' || !isSideCampaignSpriteId(spriteId)) return undefined;
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;
  const inflight = slicedInflight.get(spriteId);
  if (inflight) return inflight;

  const task = (async () => {
    const cell = SIDE_CAMPAIGN_SPRITES[spriteId];
    const sheet = SIDE_CAMPAIGN_SPRITE_SHEETS[cell.sheetId];
    const img = await loadSheetImage(cell.sheetId);
    if (!img) return undefined;

    const cellW = img.width / sheet.cols;
    const cellH = img.height / sheet.rows;
    const padL = (cell.padLeftRatio ?? 0.04) * cellW;
    const padR = (cell.padRightRatio ?? 0.04) * cellW;

    const nomX = cell.col * cellW;
    const nomY = cell.row * cellH;
    const sx = Math.max(0, nomX - padL);
    const ex = Math.min(img.width, nomX + cellW + padR);
    const sw = Math.max(1, ex - sx);
    const sh = cellH;

    const scale = cellOutputPx / Math.max(sw, sh);
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, sx, nomY, sw, sh, 0, 0, outW, outH);

    const coreLeftPx = Math.round((nomX - sx) * scale);
    const coreRightPx = Math.round((nomX + cellW - sx) * scale);
    pruneAdjacentCellBleed(canvas, coreLeftPx, coreRightPx);

    const rawDataUrl = canvas.toDataURL('image/png');
    const finalUrl = await removeBackdropToTransparentPng(rawDataUrl, {
      maxDimension: cellOutputPx,
      tolerance: 40,
      featherRange: 28,
    });

    slicedSpriteCache.set(spriteId, finalUrl);
    return finalUrl;
  })()
    .catch(() => undefined)
    .finally(() => {
      slicedInflight.delete(spriteId);
    });

  slicedInflight.set(spriteId, task);
  return task;
}

/**
 * Hydrates every enemy in a compiled side-campaign encounter with a transparent
 * sliced PNG standee from the campaign's dedicated 4x2 sprite sheets.
 */
export async function hydrateSideCampaignEncounterSprites(
  encounter: CombatEncounterData,
  campaignId: SideCampaignSpriteCampaignId,
  opts?: { regionId?: string; stratum?: string },
): Promise<CombatEncounterData> {
  if (typeof window === 'undefined' || !encounter.enemies?.length) return encounter;

  const hydratedEnemies = await Promise.all(
    encounter.enemies.map(async (enemy, idx) => {
      const parsedId = parseSideCampaignSpriteUri(enemy.portraitUrl);
      const spriteId =
        parsedId ??
        resolveSideCampaignCreatureSpriteId({
          campaignId,
          creatureId: enemy.id,
          name: enemy.name,
          traits: enemy.traits,
          regionId: opts?.regionId,
          stratum: opts?.stratum,
          index: idx,
        });
      const dataUrl = await resolveSideCampaignSpriteUrl(spriteId);
      return dataUrl ? { ...enemy, portraitUrl: dataUrl } : enemy;
    }),
  );

  return {
    ...encounter,
    enemies: hydratedEnemies,
  };
}

/** React hook returning a transparent cutout PNG data URL for a side-campaign standee sprite. */
export function useSideCampaignSprite(spriteId?: string): string | undefined {
  const validId = isSideCampaignSpriteId(spriteId) ? spriteId : undefined;
  const [loaded, setLoaded] = useState<{ id: SideCampaignSpriteId; url: string | undefined }>();
  const src = validId
    ? slicedSpriteCache.get(validId) ?? (loaded?.id === validId ? loaded.url : undefined)
    : undefined;

  useEffect(() => {
    if (!validId) {
      setLoaded(undefined);
      return;
    }
    const cached = slicedSpriteCache.get(validId);
    if (cached) {
      setLoaded({ id: validId, url: cached });
      return;
    }
    let alive = true;
    resolveSideCampaignSpriteUrl(validId).then((url) => {
      if (alive) setLoaded({ id: validId, url });
    });
    return () => {
      alive = false;
    };
  }, [validId]);

  return src;
}
