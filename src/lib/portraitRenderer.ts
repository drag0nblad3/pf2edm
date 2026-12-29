import { useEffect, useState } from 'react';
import { isCompanionSpriteUri, parseCompanionSpriteUri } from '../data/companionSpriteMetadata';
import {
  isAshesSpriteUri,
  parseAshesSpriteUri,
} from '../data/campaigns/ashes-of-the-whispering-tyrant/artMetadata';
import {
  isBestiarySpriteUri,
  parseBestiarySpriteUri,
} from '../data/bestiaryFallbackSpriteMetadata';
import { currentArtUrl } from './savedArt';
import { WOOD_STAIN_DISC_HUE, type WoodStain } from './tabletopView';

function isVirtualSpriteUri(src?: string | null): boolean {
  return Boolean(
    src && (isCompanionSpriteUri(src) || isAshesSpriteUri(src) || isBestiarySpriteUri(src))
  );
}

const transparentCache = new Map<string, string>();
const inflightCache = new Map<string, Promise<string>>();

export interface BakedWoodenTokenTextures {
  /** Where the cut wood sits in the square picture, as fractions, so a standing piece can rest on its feet. */
  bounds: { left: number; top: number; right: number; bottom: number };
  readonly sideUrl: string;
  readonly topUrl: string;
  readonly shadowUrl: string;
}

const woodenTextureCache = new Map<string, BakedWoodenTokenTextures>();
const woodenTextureInflight = new Map<string, Promise<BakedWoodenTokenTextures | null>>();

/**
 * Extracts crisp 1-2 character initials for a clean typographic fallback
 * when a custom character has not yet uploaded or generated artwork.
 */
export function getCharacterInitials(name: string): string {
  const parts = (name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Loads an image and strips its solid outer backdrop (e.g., pure white studio cutout)
 * into a true alpha-transparent PNG via edge-connected BFS flood fill with
 * anti-aliased edge feathering and white-fringe attenuation.
 *
 * - If the image already has transparent corners, it is returned unchanged.
 * - Because removal floods strictly from image borders, light highlights, white hair,
 *   or bright metal enclosed inside dark ink outlines remain 100% intact.
 */
export function removeBackdropToTransparentPng(
  srcUrl: string,
  options?: { tolerance?: number; featherRange?: number; maxDimension?: number }
): Promise<string> {
  if (!srcUrl || typeof window === 'undefined') {
    return Promise.resolve(srcUrl);
  }
  if (srcUrl.startsWith('data:image/svg+xml')) {
    return Promise.resolve('');
  }

  const cached = transparentCache.get(srcUrl);
  if (cached) return Promise.resolve(cached);

  const existingPromise = inflightCache.get(srcUrl);
  if (existingPromise) return existingPromise;

  const companionSpriteId = parseCompanionSpriteUri(srcUrl);
  if (companionSpriteId) {
    const spriteTask = import('../data/companionSpriteAtlas')
      .then((m) => m.resolveCompanionSpriteUrl(companionSpriteId))
      .then((out) => {
        if (out) transparentCache.set(srcUrl, out);
        return out ?? '';
      })
      .catch(() => '')
      .finally(() => {
        inflightCache.delete(srcUrl);
      });
    inflightCache.set(srcUrl, spriteTask);
    return spriteTask;
  }

  const ashesSpriteId = parseAshesSpriteUri(srcUrl);
  if (ashesSpriteId) {
    const ashesTask = import('../data/campaigns/ashes-of-the-whispering-tyrant/artAtlas')
      .then((m) => m.resolveAshesSpriteUrl(ashesSpriteId))
      .then((out) => {
        if (out) transparentCache.set(srcUrl, out);
        return out ?? '';
      })
      .catch(() => '')
      .finally(() => {
        inflightCache.delete(srcUrl);
      });
    inflightCache.set(srcUrl, ashesTask);
    return ashesTask;
  }

  const bestiarySpriteId = parseBestiarySpriteUri(srcUrl);
  if (bestiarySpriteId) {
    const bestiaryTask = import('../data/bestiaryFallbackSpriteAtlas')
      .then((m) => m.resolveBestiarySpriteUrl(bestiarySpriteId))
      .then((out) => {
        if (out) transparentCache.set(srcUrl, out);
        return out ?? '';
      })
      .catch(() => '')
      .finally(() => {
        inflightCache.delete(srcUrl);
      });
    inflightCache.set(srcUrl, bestiaryTask);
    return bestiaryTask;
  }

  const tolerance = options?.tolerance ?? 36;
  const featherRange = options?.featherRange ?? 26;
  const maxDimension = options?.maxDimension ?? 512;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(srcUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // Sample the 4 corners to determine if backdrop is already transparent or solid-light
        const corners = [
          0,
          (w - 1) * 4,
          (h - 1) * w * 4,
          ((h - 1) * w + (w - 1)) * 4,
        ];

        const transparentCorners = corners.filter((idx) => data[idx + 3] < 24).length;
        if (transparentCorners >= 3) {
          transparentCache.set(srcUrl, srcUrl);
          resolve(srcUrl);
          return;
        }

        // Only auto-cutout when at least 3 corners are bright/near-white studio backdrop
        // (avoids punching holes in full-scene painted portraits with dark backgrounds)
        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        let brightCorners = 0;
        for (const idx of corners) {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          if (r >= 225 && g >= 225 && b >= 225) {
            brightCorners += 1;
            bgR += r;
            bgG += g;
            bgB += b;
          }
        }
        if (brightCorners < 3) {
          transparentCache.set(srcUrl, srcUrl);
          resolve(srcUrl);
          return;
        }

        bgR = Math.round(bgR / brightCorners);
        bgG = Math.round(bgG / brightCorners);
        bgB = Math.round(bgB / brightCorners);

        const totalPixels = w * h;
        const visited = new Uint8Array(totalPixels);
        const bgMask = new Uint8Array(totalPixels);
        const queue = new Int32Array(totalPixels);
        let head = 0;
        let tail = 0;

        const colorDist = (pixelIndex: number): number => {
          const off = pixelIndex * 4;
          const dr = data[off] - bgR;
          const dg = data[off + 1] - bgG;
          const db = data[off + 2] - bgB;
          return Math.sqrt(dr * dr + dg * dg + db * db);
        };

        const trySeed = (px: number, py: number) => {
          const p = py * w + px;
          if (visited[p]) return;
          if (colorDist(p) <= tolerance) {
            visited[p] = 1;
            bgMask[p] = 1;
            queue[tail++] = p;
          }
        };

        // Seed all 4 outer edges
        for (let x = 0; x < w; x++) {
          trySeed(x, 0);
          trySeed(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          trySeed(0, y);
          trySeed(w - 1, y);
        }

        // 4-connected flood fill through matching background pixels
        while (head < tail) {
          const p = queue[head++];
          const px = p % w;
          const py = (p - px) / w;

          if (px > 0) {
            const np = p - 1;
            if (!visited[np] && colorDist(np) <= tolerance) {
              visited[np] = 1;
              bgMask[np] = 1;
              queue[tail++] = np;
            }
          }
          if (px < w - 1) {
            const np = p + 1;
            if (!visited[np] && colorDist(np) <= tolerance) {
              visited[np] = 1;
              bgMask[np] = 1;
              queue[tail++] = np;
            }
          }
          if (py > 0) {
            const np = p - w;
            if (!visited[np] && colorDist(np) <= tolerance) {
              visited[np] = 1;
              bgMask[np] = 1;
              queue[tail++] = np;
            }
          }
          if (py < h - 1) {
            const np = p + w;
            if (!visited[np] && colorDist(np) <= tolerance) {
              visited[np] = 1;
              bgMask[np] = 1;
              queue[tail++] = np;
            }
          }
        }

        // Clear confirmed background pixels and soften 1px outer contour fringe
        for (let p = 0; p < totalPixels; p++) {
          const off = p * 4;
          if (bgMask[p]) {
            data[off + 3] = 0;
            continue;
          }
          const px = p % w;
          const py = (p - px) / w;
          const touchesBg =
            (px > 0 && bgMask[p - 1]) ||
            (px < w - 1 && bgMask[p + 1]) ||
            (py > 0 && bgMask[p - w]) ||
            (py < h - 1 && bgMask[p + w]);
          if (touchesBg) {
            const d = colorDist(p);
            if (d < tolerance + featherRange) {
              const t = Math.max(0, Math.min(1, (d - tolerance * 0.55) / (featherRange + tolerance * 0.45)));
              data[off + 3] = Math.round(data[off + 3] * t);
              // Gentle white-fringe darkening on semi-transparent contour pixels
              if (t < 0.85) {
                data[off] = Math.round(data[off] * (0.65 + 0.35 * t));
                data[off + 1] = Math.round(data[off + 1] * (0.65 + 0.35 * t));
                data[off + 2] = Math.round(data[off + 2] * (0.65 + 0.35 * t));
              }
            }
          }
        }

        // Tightly crop transparent margins (leaving 4% breathing room) so full-body standees scale crisply
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);

        let outUrl: string;
        if (maxX > minX && maxY > minY) {
          const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.03);
          const cx = Math.max(0, minX - pad);
          const cy = Math.max(0, minY - pad);
          const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
          const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
          const cropped = document.createElement('canvas');
          cropped.width = cw;
          cropped.height = ch;
          const cctx = cropped.getContext('2d');
          if (cctx) {
            cctx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
            outUrl = cropped.toDataURL('image/png');
          } else {
            outUrl = canvas.toDataURL('image/png');
          }
        } else {
          outUrl = canvas.toDataURL('image/png');
        }

        transparentCache.set(srcUrl, outUrl);
        resolve(outUrl);
      } catch {
        resolve(srcUrl);
      }
    };
    img.onerror = () => resolve(srcUrl);
    img.src = srcUrl;
  }).finally(() => {
    inflightCache.delete(srcUrl);
  });

  inflightCache.set(srcUrl, task);
  return task;
}

/**
 * React hook returning a transparent-background PNG URL for full-body combat standees.
 * Caches cutout results globally across re-renders and encounters.
 */
export function useTransparentTokenSrc(savedSrc?: string): string | undefined {
  const src = currentArtUrl(savedSrc);
  const [resolved, setResolved] = useState<string | undefined>(() => {
    if (!src || src.startsWith('data:image/svg+xml')) return undefined;
    const cached = transparentCache.get(src);
    if (cached) return cached;
    return isVirtualSpriteUri(src) ? undefined : src;
  });

  useEffect(() => {
    if (!src || src.startsWith('data:image/svg+xml')) {
      setResolved(undefined);
      return;
    }
    const cached = transparentCache.get(src);
    if (cached) {
      setResolved(cached);
      return;
    }
    let alive = true;
    setResolved(isVirtualSpriteUri(src) ? undefined : src);
    removeBackdropToTransparentPng(src).then((out) => {
      if (alive && out) setResolved(out);
    });
    return () => {
      alive = false;
    };
  }, [src]);

  return resolved;
}

/**
 * Resolves virtual `sprite://` URIs (e.g. `sprite://ashes/...` portraits and backdrops)
 * into cached image data URLs while passing ordinary URLs through untouched without BFS cutout.
 */
export function useResolvedArtSrc(savedSrc?: string | null): string | undefined {
  const src = currentArtUrl(savedSrc ?? undefined);
  const virtual = isVirtualSpriteUri(src);
  const [resolved, setResolved] = useState<string | undefined>(() => {
    if (!src) return undefined;
    if (!virtual) return src;
    return transparentCache.get(src);
  });

  useEffect(() => {
    if (!src) {
      setResolved(undefined);
      return;
    }
    if (!virtual) {
      setResolved(src);
      return;
    }
    const cached = transparentCache.get(src);
    if (cached) {
      setResolved(cached);
      return;
    }
    let alive = true;
    setResolved(undefined);
    removeBackdropToTransparentPng(src).then((out) => {
      if (alive && out) setResolved(out);
    });
    return () => {
      alive = false;
    };
  }, [src, virtual]);

  return resolved;
}

/**
 * Resizes an uploaded image file while preserving PNG alpha transparency
 * (never flattens transparent PNGs onto opaque black JPEG).
 * If the uploaded image has a pure solid white backdrop, optionally strips it to transparent PNG.
 */
export function compressUploadedPortraitFile(
  file: File,
  maxDim = 512,
  autoRemoveWhiteBackdrop = true
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = async () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        // Preserve PNG transparency whenever file is PNG/WebP or auto-cutout is requested
        const isTransparentCapable =
          file.type === 'image/png' || file.type === 'image/webp' || autoRemoveWhiteBackdrop;
        const rawUrl = isTransparentCapable
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.88);

        if (autoRemoveWhiteBackdrop) {
          const cutout = await removeBackdropToTransparentPng(rawUrl, { maxDimension: maxDim });
          resolve(cutout || rawUrl);
        } else {
          resolve(rawUrl);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

const WOOD_BAKE_SIZE = 160;
const WOOD_BAKE_INSET = WOOD_BAKE_SIZE * 0.08;
const WOOD_BAKE_INNER = WOOD_BAKE_SIZE - WOOD_BAKE_INSET * 2;
const WOOD_BAKE_RIM_PX = 6;
const DILATE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707],
];

function stainColor(stain: WoodStain, lightnessPct: number): string {
  const hue = WOOD_STAIN_DISC_HUE[stain];
  const sat = stain === 'enemy' ? 50 : 38;
  return `hsl(${hue} ${sat}% ${lightnessPct}%)`;
}

/**
 * Pre-bakes a dilated stained-wood side silhouette, top rim, and soft contact
 * shadow on an offscreen canvas once per (src, stain), eliminating per-frame
 * CSS filter chains (drop-shadow / blur / sepia / hue-rotate) during combat.
 */
export function bakeWoodenTokenTextures(
  src: string,
  stain: WoodStain
): Promise<BakedWoodenTokenTextures | null> {
  if (!src || typeof document === 'undefined') return Promise.resolve(null);
  const key = `${stain}:${src}`;
  const cached = woodenTextureCache.get(key);
  if (cached) return Promise.resolve(cached);
  const inflight = woodenTextureInflight.get(key);
  if (inflight) return inflight;

  const task = new Promise<BakedWoodenTokenTextures | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || img.width || 1;
        const ih = img.naturalHeight || img.height || 1;
        const fitScale = Math.min(WOOD_BAKE_INNER / iw, WOOD_BAKE_INNER / ih);
        const dw = iw * fitScale;
        const dh = ih * fitScale;
        const dx = (WOOD_BAKE_SIZE - dw) * 0.5;
        const dy = (WOOD_BAKE_SIZE - dh) * 0.5;

        // 1. Solid black base silhouette at exact inner art placement
        const base = document.createElement('canvas');
        base.width = WOOD_BAKE_SIZE;
        base.height = WOOD_BAKE_SIZE;
        const bctx = base.getContext('2d');
        if (!bctx) {
          resolve(null);
          return;
        }
        bctx.drawImage(img, dx, dy, dw, dh);
        bctx.globalCompositeOperation = 'source-in';
        bctx.fillStyle = '#000';
        bctx.fillRect(0, 0, WOOD_BAKE_SIZE, WOOD_BAKE_SIZE);

        // 2. Dilated black mask (two rings so no gaps appear around thin edges)
        const mask = document.createElement('canvas');
        mask.width = WOOD_BAKE_SIZE;
        mask.height = WOOD_BAKE_SIZE;
        const mctx = mask.getContext('2d');
        if (!mctx) {
          resolve(null);
          return;
        }
        mctx.drawImage(base, 0, 0);
        for (const r of [WOOD_BAKE_RIM_PX * 0.5, WOOD_BAKE_RIM_PX]) {
          for (const [ox, oy] of DILATE_OFFSETS) {
            mctx.drawImage(base, ox * r, oy * r);
          }
        }

        const px = mctx.getImageData(0, 0, WOOD_BAKE_SIZE, WOOD_BAKE_SIZE).data;
        let l = WOOD_BAKE_SIZE, t = WOOD_BAKE_SIZE, r = 0, b = 0;
        for (let y = 0; y < WOOD_BAKE_SIZE; y++) for (let x = 0; x < WOOD_BAKE_SIZE; x++) {
          if (px[(y * WOOD_BAKE_SIZE + x) * 4 + 3] < 96) continue;
          l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1);
        }
        if (r <= l) { l = t = 0; r = b = WOOD_BAKE_SIZE; }

        const tint = (fillStyle: string, blurPx = 0, alpha = 1): string => {
          const out = document.createElement('canvas');
          out.width = WOOD_BAKE_SIZE;
          out.height = WOOD_BAKE_SIZE;
          const octx = out.getContext('2d');
          if (!octx) return '';
          if (blurPx > 0) octx.filter = `blur(${blurPx}px)`;
          octx.globalAlpha = alpha;
          octx.drawImage(mask, 0, 0);
          octx.filter = 'none';
          octx.globalAlpha = 1;
          octx.globalCompositeOperation = 'source-in';
          octx.fillStyle = fillStyle;
          octx.fillRect(0, 0, WOOD_BAKE_SIZE, WOOD_BAKE_SIZE);
          return out.toDataURL('image/png');
        };

        const baked: BakedWoodenTokenTextures = {
          bounds: { left: l / WOOD_BAKE_SIZE, top: t / WOOD_BAKE_SIZE, right: r / WOOD_BAKE_SIZE, bottom: b / WOOD_BAKE_SIZE },
          sideUrl: tint(stainColor(stain, 26)),
          topUrl: tint(stainColor(stain, 37)),
          shadowUrl: tint('rgba(0, 0, 0, 0.52)', 3, 1),
        };
        if (baked.sideUrl && baked.topUrl && baked.shadowUrl) {
          woodenTextureCache.set(key, baked);
          resolve(baked);
        } else {
          resolve(null);
        }
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  }).finally(() => {
    woodenTextureInflight.delete(key);
  });

  woodenTextureInflight.set(key, task);
  return task;
}

export function useWoodenTokenTextures(
  src: string | undefined,
  stain: WoodStain
): BakedWoodenTokenTextures | null {
  const key = src ? `${stain}:${src}` : '';
  const [textures, setTextures] = useState<BakedWoodenTokenTextures | null>(() =>
    key ? woodenTextureCache.get(key) ?? null : null
  );

  useEffect(() => {
    if (!src) {
      setTextures(null);
      return;
    }
    const cached = woodenTextureCache.get(`${stain}:${src}`);
    if (cached) {
      setTextures(cached);
      return;
    }
    let alive = true;
    bakeWoodenTokenTextures(src, stain).then((baked) => {
      if (alive && baked) setTextures(baked);
    });
    return () => {
      alive = false;
    };
  }, [src, stain]);

  return textures;
}

