import sheetTokensAct1 from '../../../assets/images/ashes_token_sheet_1798314465319.webp';
import sheetTokensAct2 from '../../../assets/images/ashes_tokens_act2_ustalav_1798334499679.webp';
import sheetTokensAct3 from '../../../assets/images/ashes_tokens_act3_gravelands_1798334501975.webp';
import sheetTokensAct4to5 from '../../../assets/images/ashes_tokens_act4_to_5_1798334504295.webp';
import sheetTokensAct6to7 from '../../../assets/images/ashes_tokens_act6_to_7_1798334508225.webp';
import sheetTokensUndeadLow from '../../../assets/images/ashes_tokens_undead_low_1798391250807.webp';
import sheetTokensUndeadMid1 from '../../../assets/images/ashes_tokens_undead_mid1_1798391253476.webp';
import sheetTokensUndeadMid2 from '../../../assets/images/ashes_tokens_undead_mid2_1798391253790.webp';
import sheetTokensUndeadHigh from '../../../assets/images/ashes_tokens_undead_high_1798391258242.webp';
import sheetTokensUndeadEndgame from '../../../assets/images/ashes_tokens_undead_endgame_1798391257940.webp';
import sheetPortraitsCore from '../../../assets/images/seed_campaign_portraits_1798314458469.webp';
import sheetPortraitsAct2to7 from '../../../assets/images/ashes_portraits_cast_act2_to_7_1798334510453.webp';
import sheetBackdropsAct1 from '../../../assets/images/seed_campaign_backdrops_1798314454934.webp';
import sheetBackdropsAct2to7 from '../../../assets/images/ashes_backdrops_act2_to_7_1798334511613.webp';
import sheetRelics from '../../../assets/images/seed_campaign_relics_1798314460545.webp';
import { removeBackdropToTransparentPng } from '../../../lib/portraitRenderer';
import {
  ASHES_SHEET_METADATA,
  ASHES_SPRITES,
  isAshesSpriteId,
  type AshesSheetId,
  type AshesSpriteId,
} from './artMetadata';

export const ASHES_SHEET_SRCS: Readonly<Record<AshesSheetId, string>> = {
  'ashes-tokens-act1': sheetTokensAct1,
  'ashes-tokens-act2': sheetTokensAct2,
  'ashes-tokens-act3': sheetTokensAct3,
  'ashes-tokens-act4-5': sheetTokensAct4to5,
  'ashes-tokens-act6-7': sheetTokensAct6to7,
  'ashes-tokens-undead-low': sheetTokensUndeadLow,
  'ashes-tokens-undead-mid1': sheetTokensUndeadMid1,
  'ashes-tokens-undead-mid2': sheetTokensUndeadMid2,
  'ashes-tokens-undead-high': sheetTokensUndeadHigh,
  'ashes-tokens-undead-endgame': sheetTokensUndeadEndgame,
  'ashes-portraits-core': sheetPortraitsCore,
  'ashes-portraits-act2-7': sheetPortraitsAct2to7,
  'ashes-backdrops-act1': sheetBackdropsAct1,
  'ashes-backdrops-act2-7': sheetBackdropsAct2to7,
  'ashes-relics': sheetRelics,
};

const sheetImageCache = new Map<AshesSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<AshesSpriteId, string>();
const slicedInflight = new Map<AshesSpriteId, Promise<string | undefined>>();

function loadSheetImage(sheetId: AshesSheetId): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImageCache.get(sheetId);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = ASHES_SHEET_SRCS[sheetId];
  });
  sheetImageCache.set(sheetId, p);
  return p;
}

export function getCachedAshesSpriteUrl(spriteId?: AshesSpriteId): string | undefined {
  return spriteId ? slicedSpriteCache.get(spriteId) : undefined;
}

/**
 * Slices a single cell from its packaged Ashes of the Whispering Tyrant sprite sheet,
 * applying grid-safe inset margins and running BFS white-backdrop removal for full-body
 * combat tokens and relic icons (while preserving painted backgrounds for portraits/backdrops).
 */
export async function resolveAshesSpriteUrl(spriteId: AshesSpriteId): Promise<string | undefined> {
  if (typeof window === 'undefined' || !isAshesSpriteId(spriteId)) return undefined;
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;
  const inflight = slicedInflight.get(spriteId);
  if (inflight) return inflight;

  const task = (async () => {
    const cell = ASHES_SPRITES[spriteId];
    const sheet = ASHES_SHEET_METADATA[cell.sheetId];
    const img = await loadSheetImage(cell.sheetId);
    if (!img) return undefined;

    const cellW = img.width / sheet.cols;
    const cellH = img.height / sheet.rows;
    const insetX = Math.round(cellW * sheet.insetRatio);
    const insetY = Math.round(cellH * sheet.insetRatio);

    const sx = cell.col * cellW + insetX;
    const sy = cell.row * cellH + insetY;
    const sw = Math.max(1, cellW - insetX * 2);
    const sh = Math.max(1, cellH - insetY * 2);

    const scale = Math.min(1, sheet.outputMaxPx / Math.max(sw, sh, 1));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    let finalUrl: string;
    if (sheet.transparentWhiteBackdrop) {
      const rawDataUrl = canvas.toDataURL('image/png');
      finalUrl = await removeBackdropToTransparentPng(rawDataUrl, {
        tolerance: 38,
        featherRange: 26,
        maxDimension: sheet.outputMaxPx,
      });
    } else {
      finalUrl = canvas.toDataURL('image/jpeg', 0.9);
    }

    if (finalUrl) {
      slicedSpriteCache.set(spriteId, finalUrl);
    }
    return finalUrl || undefined;
  })().finally(() => {
    slicedInflight.delete(spriteId);
  });

  slicedInflight.set(spriteId, task);
  return task;
}
