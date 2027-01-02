import { useEffect, useState } from 'react';
import sheetIronScrapyard from '../assets/images/rivals_iron_scrapyard_1797017007820.webp';
import sheetRedtideLonghunt from '../assets/images/rivals_redtide_longhunt_1797017012758.webp';
import sheetCorsairsAssembly from '../assets/images/rivals_corsairs_assembly_1797017016123.webp';
import sheetDawnUnseen from '../assets/images/rivals_dawn_unseen_1797017017814.webp';
import sheetClockworkCataclysm from '../assets/images/rivals_clockwork_cataclysm_1797017021908.webp';
import sheetFourfoldSovereigns from '../assets/images/rivals_fourfold_sovereigns_1797017023943.webp';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';
import {
  TOURNAMENT_RIVAL_SHEET_METADATA,
  TOURNAMENT_RIVAL_SHEET_ORDER,
  TOURNAMENT_RIVAL_SPRITE_LIST,
  TOURNAMENT_RIVAL_SPRITES,
  getRivalTeamSprites,
  isTournamentRivalSpriteId,
  parseTournamentRivalSpriteUri,
  tournamentRivalSpriteUri,
  type TournamentRivalSheetId,
  type TournamentRivalSheetMetadata,
  type TournamentRivalSpriteCell,
  type TournamentRivalSpriteId,
} from './tournamentRivalSpriteMetadata';

export {
  TOURNAMENT_RIVAL_SHEET_METADATA,
  TOURNAMENT_RIVAL_SHEET_ORDER,
  TOURNAMENT_RIVAL_SPRITE_LIST,
  TOURNAMENT_RIVAL_SPRITES,
  getRivalTeamSprites,
  isTournamentRivalSpriteId,
  parseTournamentRivalSpriteUri,
  tournamentRivalSpriteUri,
  type TournamentRivalSheetId,
  type TournamentRivalSheetMetadata,
  type TournamentRivalSpriteCell,
  type TournamentRivalSpriteId,
};

export interface TournamentRivalSheetDef extends TournamentRivalSheetMetadata {
  readonly src: string;
}

export const TOURNAMENT_RIVAL_SPRITE_SHEETS: Readonly<Record<TournamentRivalSheetId, TournamentRivalSheetDef>> = {
  rivals_iron_scrapyard: { ...TOURNAMENT_RIVAL_SHEET_METADATA.rivals_iron_scrapyard, src: sheetIronScrapyard },
  rivals_redtide_longhunt: { ...TOURNAMENT_RIVAL_SHEET_METADATA.rivals_redtide_longhunt, src: sheetRedtideLonghunt },
  rivals_corsairs_assembly: { ...TOURNAMENT_RIVAL_SHEET_METADATA.rivals_corsairs_assembly, src: sheetCorsairsAssembly },
  rivals_dawn_unseen: { ...TOURNAMENT_RIVAL_SHEET_METADATA.rivals_dawn_unseen, src: sheetDawnUnseen },
  rivals_clockwork_cataclysm: { ...TOURNAMENT_RIVAL_SHEET_METADATA.rivals_clockwork_cataclysm, src: sheetClockworkCataclysm },
  rivals_fourfold_sovereigns: { ...TOURNAMENT_RIVAL_SHEET_METADATA.rivals_fourfold_sovereigns, src: sheetFourfoldSovereigns },
};

const sheetImageCache = new Map<TournamentRivalSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<TournamentRivalSpriteId, string>();
const slicedInflight = new Map<TournamentRivalSpriteId, Promise<string | undefined>>();

function loadSheetImage(sheetId: TournamentRivalSheetId): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImageCache.get(sheetId);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = TOURNAMENT_RIVAL_SPRITE_SHEETS[sheetId].src;
  });
  sheetImageCache.set(sheetId, p);
  return p;
}

/**
 * Strips foreground pixel islands that enter purely from an adjacent cell's outer left/right edge
 * (e.g., a neighbor's spear tip or axe head poking across the 1/4 grid boundary), while preserving
 * the target fighter's full body, weapon tips, and floating spell effects inside the cell.
 */
function pruneAdjacentCellBleed(
  canvas: HTMLCanvasElement,
  coreLeftPx: number,
  coreRightPx: number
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

      if (x > 0 && isFg[p - 1] && !visited[p - 1]) { visited[p - 1] = 1; queue[tail++] = p - 1; }
      if (x < w - 1 && isFg[p + 1] && !visited[p + 1]) { visited[p + 1] = 1; queue[tail++] = p + 1; }
      if (y > 0 && isFg[p - w] && !visited[p - w]) { visited[p - w] = 1; queue[tail++] = p - w; }
      if (y < h - 1 && isFg[p + w] && !visited[p + w]) { visited[p + w] = 1; queue[tail++] = p + w; }
    }

    const purelyInLeftMargin = maxX < coreLeftPx + 4;
    const purelyInRightMargin = minX > coreRightPx - 4;
    const neighborIntrusion =
      !overlapsInnerCore && (touchesOuterLeft || touchesOuterRight || purelyInLeftMargin || purelyInRightMargin);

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
 * Slices a single rival fighter from its 4x2 sheet with weapon-safe horizontal padding,
 * prunes any neighboring figure's edge intrusion, and runs BFS white-backdrop cutout.
 */
export async function resolveTournamentRivalSpriteUrl(
  spriteId: TournamentRivalSpriteId,
  cellOutputPx = 384
): Promise<string | undefined> {
  if (typeof window === 'undefined' || !isTournamentRivalSpriteId(spriteId)) return undefined;
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;
  const inflight = slicedInflight.get(spriteId);
  if (inflight) return inflight;

  const task = (async () => {
    const cell = TOURNAMENT_RIVAL_SPRITES[spriteId];
    const sheet = TOURNAMENT_RIVAL_SPRITE_SHEETS[cell.sheetId];
    const img = await loadSheetImage(cell.sheetId);
    if (!img) return undefined;

    const cellW = img.width / sheet.cols;
    const cellH = img.height / sheet.rows;
    const padL = (cell.padLeftRatio ?? 0.05) * cellW;
    const padR = (cell.padRightRatio ?? 0.05) * cellW;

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
  })().catch(() => undefined).finally(() => {
    slicedInflight.delete(spriteId);
  });

  slicedInflight.set(spriteId, task);
  return task;
}

export function useTournamentRivalSprite(memberId?: string): string | undefined {
  const validId = isTournamentRivalSpriteId(memberId) ? memberId : undefined;
  const [loaded, setLoaded] = useState<{ id: TournamentRivalSpriteId; url: string | undefined }>();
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
    resolveTournamentRivalSpriteUrl(validId).then((url) => {
      if (alive) setLoaded({ id: validId, url });
    });
    return () => {
      alive = false;
    };
  }, [validId]);

  return src;
}
