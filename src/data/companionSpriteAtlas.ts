import { useEffect, useState } from 'react';
import sheetCompanionsSmallMedium from '../assets/images/sprite_companions_small_medium_1796999260559.webp';
import sheetCompanionsLargeMounts from '../assets/images/sprite_companions_large_mounts_1796999263232.webp';
import sheetInventorConstructs from '../assets/images/sprite_inventor_constructs_1796999265205.webp';
import sheetSummonerEidolons from '../assets/images/sprite_summoner_eidolons_1796999266534.webp';
import sheetFamiliarsSpecific from '../assets/images/sprite_familiars_specific_1796999270545.webp';
import sheetClassTacticalEntities from '../assets/images/sprite_class_tactical_entities_1796999269505.webp';
import sheetSummonsElementalsUndead from '../assets/images/sprite_summons_elementals_undead_1797029410647.webp';
import sheetSummonsPlanarsApparitions from '../assets/images/sprite_summons_planars_apparitions_1797029412644.webp';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';
import {
  COMPANION_SHEET_METADATA,
  COMPANION_SHEET_ORDER,
  COMPANION_SPRITE_LIST,
  COMPANION_SPRITES,
  companionSpriteUri,
  isCompanionSpriteId,
  isCompanionSpriteUri,
  parseCompanionSpriteUri,
  resolveCompanionSpriteId,
  resolveCompanionSpriteUri,
  type CompanionSheetId,
  type CompanionSheetMetadata,
  type CompanionSpriteCategory,
  type CompanionSpriteCell,
  type CompanionSpriteId,
  type CompanionSpriteMatchInput,
  type CompanionSpriteSize,
} from './companionSpriteMetadata';

export {
  COMPANION_SHEET_METADATA,
  COMPANION_SHEET_ORDER,
  COMPANION_SPRITE_LIST,
  COMPANION_SPRITES,
  companionSpriteUri,
  isCompanionSpriteId,
  isCompanionSpriteUri,
  parseCompanionSpriteUri,
  resolveCompanionSpriteId,
  resolveCompanionSpriteUri,
  type CompanionSheetId,
  type CompanionSheetMetadata,
  type CompanionSpriteCategory,
  type CompanionSpriteCell,
  type CompanionSpriteId,
  type CompanionSpriteMatchInput,
  type CompanionSpriteSize,
};

export interface CompanionSheetDef extends CompanionSheetMetadata {
  readonly src: string;
}

export const COMPANION_SPRITE_SHEETS: Readonly<Record<CompanionSheetId, CompanionSheetDef>> = {
  companions_small_medium: { ...COMPANION_SHEET_METADATA.companions_small_medium, src: sheetCompanionsSmallMedium },
  companions_large_mounts: { ...COMPANION_SHEET_METADATA.companions_large_mounts, src: sheetCompanionsLargeMounts },
  inventor_constructs: { ...COMPANION_SHEET_METADATA.inventor_constructs, src: sheetInventorConstructs },
  summoner_eidolons: { ...COMPANION_SHEET_METADATA.summoner_eidolons, src: sheetSummonerEidolons },
  familiars_specific: { ...COMPANION_SHEET_METADATA.familiars_specific, src: sheetFamiliarsSpecific },
  class_tactical_entities: { ...COMPANION_SHEET_METADATA.class_tactical_entities, src: sheetClassTacticalEntities },
  summons_elementals_undead: { ...COMPANION_SHEET_METADATA.summons_elementals_undead, src: sheetSummonsElementalsUndead },
  summons_planars_apparitions: { ...COMPANION_SHEET_METADATA.summons_planars_apparitions, src: sheetSummonsPlanarsApparitions },
};

const sheetImageCache = new Map<CompanionSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<CompanionSpriteId, string>();
const slicedInflight = new Map<CompanionSpriteId, Promise<string | undefined>>();

function loadSheetImage(sheetId: CompanionSheetId): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImageCache.get(sheetId);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = COMPANION_SPRITE_SHEETS[sheetId].src;
  });
  sheetImageCache.set(sheetId, p);
  return p;
}

export function getCachedCompanionSpriteUrl(spriteId?: CompanionSpriteId): string | undefined {
  return spriteId ? slicedSpriteCache.get(spriteId) : undefined;
}

/**
 * Slices a single cell from its 4x4 companion/class sprite sheet, trimming any grid hairlines
 * (`sliceInsetPx`) and printed caption strips (`bottomTrimRatio`), then runs the BFS cutout.
 */
export async function resolveCompanionSpriteUrl(
  spriteId: CompanionSpriteId,
  cellOutputPx = 320
): Promise<string | undefined> {
  if (typeof window === 'undefined' || !isCompanionSpriteId(spriteId)) return undefined;
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;
  const inflight = slicedInflight.get(spriteId);
  if (inflight) return inflight;

  const task = (async () => {
    const cell = COMPANION_SPRITES[spriteId];
    const sheet = COMPANION_SPRITE_SHEETS[cell.sheetId];
    const img = await loadSheetImage(cell.sheetId);
    if (!img) return undefined;

    const cellW = img.width / sheet.cols;
    const cellH = img.height / sheet.rows;
    const inset = Math.min(sheet.sliceInsetPx, Math.floor(Math.min(cellW, cellH) * 0.1));
    const trimBottom = sheet.bottomTrimRatio ? Math.round(cellH * sheet.bottomTrimRatio) : 0;

    const sx = cell.col * cellW + inset;
    const sy = cell.row * cellH + inset;
    const sw = Math.max(1, cellW - inset * 2);
    const sh = Math.max(1, cellH - inset * 2 - trimBottom);

    const outW = cellOutputPx;
    const outH = Math.max(1, Math.round((cellOutputPx * sh) / sw));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    const rawDataUrl = canvas.toDataURL('image/png');
    const finalUrl = await removeBackdropToTransparentPng(rawDataUrl, {
      maxDimension: cellOutputPx,
      tolerance: 42,
      featherRange: 28,
    });

    slicedSpriteCache.set(spriteId, finalUrl);
    return finalUrl;
  })().catch(() => undefined).finally(() => {
    slicedInflight.delete(spriteId);
  });

  slicedInflight.set(spriteId, task);
  return task;
}

/** React hook returning a transparent cutout PNG data URL for a companion/construct/eidolon/familiar/class sprite. */
export function useCompanionSprite(spriteId?: CompanionSpriteId): string | undefined {
  const [loaded, setLoaded] = useState<{ id: CompanionSpriteId; url: string | undefined }>();
  const src = spriteId
    ? slicedSpriteCache.get(spriteId) ?? (loaded?.id === spriteId ? loaded.url : undefined)
    : undefined;

  useEffect(() => {
    if (!spriteId) {
      setLoaded(undefined);
      return;
    }
    const cached = slicedSpriteCache.get(spriteId);
    if (cached) {
      setLoaded({ id: spriteId, url: cached });
      return;
    }
    let alive = true;
    resolveCompanionSpriteUrl(spriteId).then((url) => {
      if (alive) setLoaded({ id: spriteId, url });
    });
    return () => {
      alive = false;
    };
  }, [spriteId]);

  return src;
}
