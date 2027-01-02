import { useEffect, useState } from 'react';
import sheetTrapsHazards from '../assets/images/sprite_traps_hazards_1796815769181.webp';
import sheetTerrainPatches from '../assets/images/sprite_terrain_patches_1796815772754.webp';
import sheetBarriersProps from '../assets/images/sprite_barriers_props_1796815775225.webp';
import sheetObjectivesLoot from '../assets/images/sprite_objectives_loot_1796815777594.webp';
import sheetMagicVfx from '../assets/images/sprite_magic_vfx_1796815779059.webp';
import sheetClassTacticalEntities from '../assets/images/sprite_class_tactical_entities_1796999269505.webp';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';

import { BATTLE_MAP_SHEET_METADATA, BATTLE_MAP_SPRITES, getSpriteBlendMode, getSpriteLayer, isBattleMapSpriteId, type BattleMapSheetId, type BattleMapSpriteId, type BattleMapSpriteRef, type SpriteBlendMode, type SpriteLayer, type BattleMapSheetDef as SheetMetadata } from './battleMapSpriteMetadata';
export { BATTLE_MAP_SPRITES, getSpriteBlendMode, getSpriteLayer, isBattleMapSpriteId } from './battleMapSpriteMetadata';
export type { BattleMapSheetId, BattleMapSpriteId, BattleMapSpriteRef, SpriteBlendMode, SpriteLayer } from './battleMapSpriteMetadata';
export interface BattleMapSheetDef extends SheetMetadata {src:string}
export const BATTLE_MAP_SPRITE_SHEETS: Record<BattleMapSheetId, BattleMapSheetDef> = {
  traps_hazards: {...BATTLE_MAP_SHEET_METADATA.traps_hazards,src:sheetTrapsHazards},
  terrain_patches: {...BATTLE_MAP_SHEET_METADATA.terrain_patches,src:sheetTerrainPatches},
  barriers_props: {...BATTLE_MAP_SHEET_METADATA.barriers_props,src:sheetBarriersProps},
  objectives_loot: {...BATTLE_MAP_SHEET_METADATA.objectives_loot,src:sheetObjectivesLoot},
  magic_vfx_emissive: {...BATTLE_MAP_SHEET_METADATA.magic_vfx_emissive,src:sheetMagicVfx},
  class_tactical_entities: {...BATTLE_MAP_SHEET_METADATA.class_tactical_entities,src:sheetClassTacticalEntities},
};

const sheetImageCache = new Map<BattleMapSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<BattleMapSpriteId, string>();
const slicedInflight = new Map<BattleMapSpriteId, Promise<string | undefined>>();

function loadSheetImage(sheetId: BattleMapSheetId): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImageCache.get(sheetId);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = BATTLE_MAP_SPRITE_SHEETS[sheetId].src;
  });
  sheetImageCache.set(sheetId, p);
  return p;
}

/**
 * Slices a single cell from its 4x4 sprite sheet on an offscreen canvas and caches the result.
 * Opaque white-backdrop cells run through the existing BFS cutout; screen/multiply cells stay intact.
 */
export async function resolveBattleMapSpriteUrl(
  spriteId: BattleMapSpriteId,
  cellOutputPx = 256
): Promise<string | undefined> {
  if (typeof window === 'undefined' || !isBattleMapSpriteId(spriteId)) return undefined;
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;
  const inflight = slicedInflight.get(spriteId);
  if (inflight) return inflight;

  const task = (async () => {
    const ref: BattleMapSpriteRef = BATTLE_MAP_SPRITES[spriteId];
    const sheet = BATTLE_MAP_SPRITE_SHEETS[ref.sheetId];
    const img = await loadSheetImage(ref.sheetId);
    if (!img) return undefined;

    const cellW = img.width / sheet.cols;
    const cellH = img.height / sheet.rows;
    const canvas = document.createElement('canvas');
    canvas.width = cellOutputPx;
    canvas.height = cellOutputPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const inset = sheet.sliceInsetPx ?? 0;
    ctx.drawImage(
      img,
      ref.col * cellW + inset,
      ref.row * cellH + inset,
      Math.max(1, cellW - inset * 2),
      Math.max(1, cellH - inset * 2),
      0,
      0,
      cellOutputPx,
      cellOutputPx
    );
    const mode = getSpriteBlendMode(spriteId);
    if (mode === 'screen') {
      // The tilted board isolates blending, so a black backdrop would show as a
      // box. Turn darkness into transparency instead of relying on the blend.
      const pixels = ctx.getImageData(0, 0, cellOutputPx, cellOutputPx);
      const d = pixels.data;
      // The painted backdrop is dark grey rather than black; measure it at the border.
      const border: number[] = [];
      for (let n = 0; n < cellOutputPx; n += 4) {
        for (const i of [n * 4, (n * cellOutputPx) * 4, ((n + 1) * cellOutputPx - 1) * 4, ((cellOutputPx - 1) * cellOutputPx + n) * 4]) {
          border.push(Math.max(d[i], d[i + 1], d[i + 2]));
        }
      }
      border.sort((a, b) => a - b);
      const floor = Math.min(120, border[Math.floor(border.length * 0.95)] + 10);
      const half = cellOutputPx / 2;
      for (let i = 0; i < d.length; i += 4) {
        const light = Math.max(d[i], d[i + 1], d[i + 2]);
        const px = (i / 4) % cellOutputPx;
        const py = Math.floor(i / 4 / cellOutputPx);
        // Wall segments must stay joined, so only free-standing glows fade at the rim.
        const rim = ref.rotatable ? 1 : Math.min(1, Math.max(0, (1 - Math.hypot(px - half, py - half) / half) * 6));
        const alpha = rim * Math.max(0, Math.min(1, (light - floor) / (225 - floor)));
        const gain = light > 0 ? 255 / light : 0;
        d[i] = Math.min(255, d[i] * gain);
        d[i + 1] = Math.min(255, d[i + 1] * gain);
        d[i + 2] = Math.min(255, d[i + 2] * gain);
        d[i + 3] = Math.round(alpha * d[i + 3]);
      }
      ctx.putImageData(pixels, 0, 0);
    }
    const rawDataUrl = canvas.toDataURL('image/png');
    const finalUrl =
      mode === 'cutout'
        ? await removeBackdropToTransparentPng(rawDataUrl, { maxDimension: cellOutputPx })
        : rawDataUrl;

    slicedSpriteCache.set(spriteId, finalUrl);
    return finalUrl;
  })().catch(() => undefined).finally(() => {
    slicedInflight.delete(spriteId);
  });

  slicedInflight.set(spriteId, task);
  return task;
}

/** React hook returning the sliced (and alpha-cutout when applicable) URL + CSS blend mode for a battle-map sprite. */
export function useBattleMapSprite(spriteId?: BattleMapSpriteId): {
  src: string | undefined;
  blendMode: SpriteBlendMode;
  layer: SpriteLayer;
} {
  const blendMode: SpriteBlendMode = spriteId ? getSpriteBlendMode(spriteId) : 'cutout';
  const layer: SpriteLayer = spriteId ? getSpriteLayer(spriteId) : 'object';
  const [loaded, setLoaded] = useState<{ id: BattleMapSpriteId; url: string | undefined }>();
  const src = spriteId ? slicedSpriteCache.get(spriteId) ?? (loaded?.id === spriteId ? loaded.url : undefined) : undefined;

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
    resolveBattleMapSpriteUrl(spriteId).then((url) => {
      if (alive) setLoaded({ id: spriteId, url });
    });
    return () => {
      alive = false;
    };
  }, [spriteId]);

  return { src, blendMode, layer };
}
