import { useEffect, useState } from 'react';
import sheetTrapsHazards from '../assets/images/sprite_traps_hazards_1796815769181.jpg';
import sheetTerrainPatches from '../assets/images/sprite_terrain_patches_1796815772754.jpg';
import sheetBarriersProps from '../assets/images/sprite_barriers_props_1796815775225.jpg';
import sheetObjectivesLoot from '../assets/images/sprite_objectives_loot_1796815777594.jpg';
import sheetMagicVfx from '../assets/images/sprite_magic_vfx_1796815779059.jpg';
import sheetClassTacticalEntities from '../assets/images/sprite_class_tactical_entities_1796999269505.jpg';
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
    const rawDataUrl = canvas.toDataURL('image/png');
    const mode = getSpriteBlendMode(spriteId);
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
