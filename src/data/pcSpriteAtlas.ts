import { useEffect, useState } from 'react';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';
import { applySkinPaletteToPixels, type SkinPaletteId } from '../lib/pcSpritePaletteSwap';
import type {
  PcSpriteAncestry,
  PcSpriteArchetypeId,
  PcSpriteGender,
  PcSpriteSelection,
} from '../lib/pcSpriteMatcher';

export type PcSpriteSheetKey = `${PcSpriteAncestry}_${PcSpriteGender}`;

export interface PcSpriteArchetypeMeta {
  id: PcSpriteArchetypeId;
  label: string;
  shortLabel: string;
  group: 'Frontline' | 'Agile & Ranged' | 'Specialists' | 'Spell Traditions';
  col: 0 | 1 | 2 | 3;
  row: 0 | 1 | 2 | 3;
}

export const PC_SPRITE_ANCESTRIES: ReadonlyArray<{ id: PcSpriteAncestry; label: string }> = [
  { id: 'human', label: 'Human' },
  { id: 'elf', label: 'Elf' },
  { id: 'dwarf', label: 'Dwarf' },
  { id: 'gnome', label: 'Gnome' },
  { id: 'halfling', label: 'Halfling' },
  { id: 'goblin', label: 'Goblin' },
  { id: 'orc', label: 'Orc' },
  { id: 'leshy', label: 'Leshy' },
  { id: 'catfolk', label: 'Catfolk' },
  { id: 'kobold', label: 'Kobold' },
  { id: 'lizardfolk', label: 'Lizardfolk' },
  { id: 'tengu', label: 'Tengu' },
  { id: 'kitsune', label: 'Kitsune' },
  { id: 'ratfolk', label: 'Ratfolk' },
  { id: 'hobgoblin', label: 'Hobgoblin' },
  { id: 'kholo', label: 'Kholo' },
  { id: 'tripkee', label: 'Tripkee' },
  { id: 'fetchling', label: 'Fetchling' },
  { id: 'automaton', label: 'Automaton' },
  { id: 'sprite', label: 'Sprite' },
  { id: 'skeleton', label: 'Skeleton' },
  { id: 'minotaur', label: 'Minotaur' },
  { id: 'azarketi', label: 'Azarketi' },
  { id: 'kashrishi', label: 'Kashrishi' },
  { id: 'centaur', label: 'Centaur' },
  { id: 'poppet', label: 'Poppet' },
  { id: 'nagaji', label: 'Nagaji' },
  { id: 'jotunborn', label: 'Jotunborn' },
  { id: 'tanuki', label: 'Tanuki' },
  { id: 'bugbear', label: 'Bugbear' },
  { id: 'faun', label: 'Faun' },
  { id: 'vanara', label: 'Vanara' },
  { id: 'android', label: 'Android' },
  { id: 'samsaran', label: 'Samsaran' },
  { id: 'wayang', label: 'Wayang' },
  { id: 'athamaru', label: 'Athamaru' },
  { id: 'nymph', label: 'Nymph' },
  { id: 'merfolk', label: 'Merfolk' },
  { id: 'strix', label: 'Strix' },
  { id: 'vishkanya', label: 'Vishkanya' },
  { id: 'shoony', label: 'Shoony' },
  { id: 'anadi', label: 'Anadi' },
  { id: 'ghoran', label: 'Ghoran' },
  { id: 'shisk', label: 'Shisk' },
  { id: 'dragonet', label: 'Dragonet' },
  { id: 'sarangay', label: 'Sarangay' },
  { id: 'surki', label: 'Surki' },
  { id: 'yaksha', label: 'Yaksha' },
  { id: 'yaoguai', label: 'Yaoguai' },
  { id: 'gremlin', label: 'Gremlin' },
  { id: 'awakened_animal', label: 'Awakened Animal' },
  { id: 'conrasu', label: 'Conrasu' },
  { id: 'fleshwarp', label: 'Fleshwarp' },
  { id: 'goloma', label: 'Goloma' },
];

const SPRITE_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';

const pcSheetUrl = (key: PcSpriteSheetKey): string => `${SPRITE_BASE}sprites/pc/${key}.webp`;

export const PC_SPRITE_SHEETS: Record<PcSpriteSheetKey, string> = {
  human_male: pcSheetUrl('human_male'),
  human_female: pcSheetUrl('human_female'),
  elf_male: pcSheetUrl('elf_male'),
  elf_female: pcSheetUrl('elf_female'),
  dwarf_male: pcSheetUrl('dwarf_male'),
  dwarf_female: pcSheetUrl('dwarf_female'),
  gnome_male: pcSheetUrl('gnome_male'),
  gnome_female: pcSheetUrl('gnome_female'),
  halfling_male: pcSheetUrl('halfling_male'),
  halfling_female: pcSheetUrl('halfling_female'),
  goblin_male: pcSheetUrl('goblin_male'),
  goblin_female: pcSheetUrl('goblin_female'),
  orc_male: pcSheetUrl('orc_male'),
  orc_female: pcSheetUrl('orc_female'),
  leshy_male: pcSheetUrl('leshy_male'),
  leshy_female: pcSheetUrl('leshy_female'),
  catfolk_male: pcSheetUrl('catfolk_male'),
  catfolk_female: pcSheetUrl('catfolk_female'),
  kobold_male: pcSheetUrl('kobold_male'),
  kobold_female: pcSheetUrl('kobold_female'),
  lizardfolk_male: pcSheetUrl('lizardfolk_male'),
  lizardfolk_female: pcSheetUrl('lizardfolk_female'),
  tengu_male: pcSheetUrl('tengu_male'),
  tengu_female: pcSheetUrl('tengu_female'),
  kitsune_male: pcSheetUrl('kitsune_male'),
  kitsune_female: pcSheetUrl('kitsune_female'),
  ratfolk_male: pcSheetUrl('ratfolk_male'),
  ratfolk_female: pcSheetUrl('ratfolk_female'),
  hobgoblin_male: pcSheetUrl('hobgoblin_male'),
  hobgoblin_female: pcSheetUrl('hobgoblin_female'),
  kholo_male: pcSheetUrl('kholo_male'),
  kholo_female: pcSheetUrl('kholo_female'),
  tripkee_male: pcSheetUrl('tripkee_male'),
  tripkee_female: pcSheetUrl('tripkee_female'),
  fetchling_male: pcSheetUrl('fetchling_male'),
  fetchling_female: pcSheetUrl('fetchling_female'),
  automaton_male: pcSheetUrl('automaton_male'),
  automaton_female: pcSheetUrl('automaton_female'),
  sprite_male: pcSheetUrl('sprite_male'),
  sprite_female: pcSheetUrl('sprite_female'),
  skeleton_male: pcSheetUrl('skeleton_male'),
  skeleton_female: pcSheetUrl('skeleton_female'),
  minotaur_male: pcSheetUrl('minotaur_male'),
  minotaur_female: pcSheetUrl('minotaur_female'),
  azarketi_male: pcSheetUrl('azarketi_male'),
  azarketi_female: pcSheetUrl('azarketi_female'),
  kashrishi_male: pcSheetUrl('kashrishi_male'),
  kashrishi_female: pcSheetUrl('kashrishi_female'),
  centaur_male: pcSheetUrl('centaur_male'),
  centaur_female: pcSheetUrl('centaur_female'),
  poppet_male: pcSheetUrl('poppet_male'),
  poppet_female: pcSheetUrl('poppet_female'),
  nagaji_male: pcSheetUrl('nagaji_male'),
  nagaji_female: pcSheetUrl('nagaji_female'),
  jotunborn_male: pcSheetUrl('jotunborn_male'),
  jotunborn_female: pcSheetUrl('jotunborn_female'),
  tanuki_male: pcSheetUrl('tanuki_male'),
  tanuki_female: pcSheetUrl('tanuki_female'),
  bugbear_male: pcSheetUrl('bugbear_male'),
  bugbear_female: pcSheetUrl('bugbear_female'),
  faun_male: pcSheetUrl('faun_male'),
  faun_female: pcSheetUrl('faun_female'),
  vanara_male: pcSheetUrl('vanara_male'),
  vanara_female: pcSheetUrl('vanara_female'),
  android_male: pcSheetUrl('android_male'),
  android_female: pcSheetUrl('android_female'),
  samsaran_male: pcSheetUrl('samsaran_male'),
  samsaran_female: pcSheetUrl('samsaran_female'),
  wayang_male: pcSheetUrl('wayang_male'),
  wayang_female: pcSheetUrl('wayang_female'),
  athamaru_male: pcSheetUrl('athamaru_male'),
  athamaru_female: pcSheetUrl('athamaru_female'),
  nymph_male: pcSheetUrl('nymph_male'),
  nymph_female: pcSheetUrl('nymph_female'),
  merfolk_male: pcSheetUrl('merfolk_male'),
  merfolk_female: pcSheetUrl('merfolk_female'),
  strix_male: pcSheetUrl('strix_male'),
  strix_female: pcSheetUrl('strix_female'),
  vishkanya_male: pcSheetUrl('vishkanya_male'),
  vishkanya_female: pcSheetUrl('vishkanya_female'),
  shoony_male: pcSheetUrl('shoony_male'),
  shoony_female: pcSheetUrl('shoony_female'),
  anadi_male: pcSheetUrl('anadi_male'),
  anadi_female: pcSheetUrl('anadi_female'),
  ghoran_male: pcSheetUrl('ghoran_male'),
  ghoran_female: pcSheetUrl('ghoran_female'),
  shisk_male: pcSheetUrl('shisk_male'),
  shisk_female: pcSheetUrl('shisk_female'),
  dragonet_male: pcSheetUrl('dragonet_male'),
  dragonet_female: pcSheetUrl('dragonet_female'),
  sarangay_male: pcSheetUrl('sarangay_male'),
  sarangay_female: pcSheetUrl('sarangay_female'),
  surki_male: pcSheetUrl('surki_male'),
  surki_female: pcSheetUrl('surki_female'),
  yaksha_male: pcSheetUrl('yaksha_male'),
  yaksha_female: pcSheetUrl('yaksha_female'),
  yaoguai_male: pcSheetUrl('yaoguai_male'),
  yaoguai_female: pcSheetUrl('yaoguai_female'),
  gremlin_male: pcSheetUrl('gremlin_male'),
  gremlin_female: pcSheetUrl('gremlin_female'),
  awakened_animal_male: pcSheetUrl('awakened_animal_male'),
  awakened_animal_female: pcSheetUrl('awakened_animal_female'),
  conrasu_male: pcSheetUrl('conrasu_male'),
  conrasu_female: pcSheetUrl('conrasu_female'),
  fleshwarp_male: pcSheetUrl('fleshwarp_male'),
  fleshwarp_female: pcSheetUrl('fleshwarp_female'),
  goloma_male: pcSheetUrl('goloma_male'),
  goloma_female: pcSheetUrl('goloma_female'),
};

export const PC_SPRITE_ARCHETYPES: readonly PcSpriteArchetypeMeta[] = [
  // Row 0 — Frontline Heavy & Medium Martials
  { id: 'heavy_shield', label: 'Heavy Armor & Large Shield', shortLabel: 'Heavy + Shield', group: 'Frontline', col: 0, row: 0 },
  { id: 'heavy_two_hand', label: 'Heavy Armor & Two-Handed', shortLabel: 'Heavy 2H', group: 'Frontline', col: 1, row: 0 },
  { id: 'medium_shield', label: 'Medium Armor & Shield', shortLabel: 'Med + Shield', group: 'Frontline', col: 2, row: 0 },
  { id: 'medium_two_hand', label: 'Medium Armor & Two-Handed', shortLabel: 'Med 2H', group: 'Frontline', col: 3, row: 0 },
  // Row 1 — Agile, Ranged & Unarmored Martials
  { id: 'light_dual_wield', label: 'Light Armor & Two Agile Weapons', shortLabel: 'Dual Agile', group: 'Agile & Ranged', col: 0, row: 1 },
  { id: 'light_duelist', label: 'Light Armor & Finesse Blade', shortLabel: 'Duelist', group: 'Agile & Ranged', col: 1, row: 1 },
  { id: 'light_bow', label: 'Light Armor & Bow', shortLabel: 'Archer', group: 'Agile & Ranged', col: 2, row: 1 },
  { id: 'unarmored_monk', label: 'Unarmored Martial Artist', shortLabel: 'Monk', group: 'Agile & Ranged', col: 3, row: 1 },
  // Row 2 — Specialists & Hybrids
  { id: 'alchemist_bomber', label: 'Alchemist & Flasks', shortLabel: 'Alchemist', group: 'Specialists', col: 0, row: 2 },
  { id: 'gunslinger_crossbow', label: 'Crossbow / Firearm', shortLabel: 'Marksman', group: 'Specialists', col: 1, row: 2 },
  { id: 'spellblade_gish', label: 'Armored Spellblade', shortLabel: 'Spellblade', group: 'Specialists', col: 2, row: 2 },
  { id: 'bard_minstrel', label: 'Bard & Instrument', shortLabel: 'Bard', group: 'Specialists', col: 3, row: 2 },
  // Row 3 — Spellcasting Traditions
  { id: 'caster_arcane', label: 'Arcane Spellcaster', shortLabel: 'Arcane', group: 'Spell Traditions', col: 0, row: 3 },
  { id: 'caster_divine', label: 'Divine Spellcaster', shortLabel: 'Divine', group: 'Spell Traditions', col: 1, row: 3 },
  { id: 'caster_primal', label: 'Primal Spellcaster', shortLabel: 'Primal', group: 'Spell Traditions', col: 2, row: 3 },
  { id: 'caster_occult', label: 'Occult Spellcaster', shortLabel: 'Occult', group: 'Spell Traditions', col: 3, row: 3 },
] as const;

const ARCHETYPE_BY_ID = new Map<PcSpriteArchetypeId, PcSpriteArchetypeMeta>(
  PC_SPRITE_ARCHETYPES.map((a) => [a.id, a])
);

const sheetImgCache = new Map<PcSpriteSheetKey, Promise<HTMLImageElement | null>>();
const baseCutoutCache = new Map<string, string>();
const recoloredCache = new Map<string, string>();
const inflightCache = new Map<string, Promise<string | undefined>>();

function loadPcSheet(key: PcSpriteSheetKey): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = sheetImgCache.get(key);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = PC_SPRITE_SHEETS[key];
  });
  sheetImgCache.set(key, p);
  return p;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function resolveBaseCutout(
  sheetKey: PcSpriteSheetKey,
  archetype: PcSpriteArchetypeId,
  outputHeightPx: number
): Promise<string | undefined> {
  const baseKey = `${sheetKey}:${archetype}:${outputHeightPx}`;
  const cached = baseCutoutCache.get(baseKey);
  if (cached) return cached;

  const meta = ARCHETYPE_BY_ID.get(archetype);
  if (!meta) return undefined;

  const img = await loadPcSheet(sheetKey);
  if (!img) return undefined;

  const cellW = img.width / 4;
  const cellH = img.height / 4;
  const outH = outputHeightPx;
  const outW = Math.max(1, Math.round((cellW / cellH) * outH));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.drawImage(
    img,
    meta.col * cellW,
    meta.row * cellH,
    cellW,
    cellH,
    0,
    0,
    outW,
    outH
  );

  const rawDataUrl = canvas.toDataURL('image/png');
  const transparentUrl = await removeBackdropToTransparentPng(rawDataUrl, {
    maxDimension: outputHeightPx,
  });

  baseCutoutCache.set(baseKey, transparentUrl);
  return transparentUrl;
}

/**
 * Slices a single full-body character standee from its 4x4 ancestry sprite sheet,
 * removes the studio white backdrop to transparent PNG, and optionally applies
 * a painterly skin-tone palette swap.
 */
export async function resolvePcSpriteDataUrl(
  selection: PcSpriteSelection,
  outputHeightPx = 320
): Promise<string | undefined> {
  if (typeof window === 'undefined') return undefined;
  const sheetKey: PcSpriteSheetKey = `${selection.ancestry}_${selection.gender}`;
  const cacheKey = `${sheetKey}:${selection.archetype}:${selection.skinTone}:${outputHeightPx}`;
  const cached = recoloredCache.get(cacheKey);
  if (cached) return cached;

  const inflight = inflightCache.get(cacheKey);
  if (inflight) return inflight;

  const task = (async () => {
    const baseUrl = await resolveBaseCutout(sheetKey, selection.archetype, outputHeightPx);
    if (!baseUrl) return undefined;
    if (selection.skinTone === 'default') {
      recoloredCache.set(cacheKey, baseUrl);
      return baseUrl;
    }

    const cutoutImg = await loadImage(baseUrl);
    if (!cutoutImg) return baseUrl;

    const canvas = document.createElement('canvas');
    canvas.width = cutoutImg.width;
    canvas.height = cutoutImg.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return baseUrl;

    ctx.drawImage(cutoutImg, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applySkinPaletteToPixels(imageData.data, canvas.width, canvas.height, selection.skinTone, {
      allowBarefootLowerZone: selection.archetype === 'unarmored_monk',
      baseSkinFamily:
        selection.ancestry === 'goblin' ||
        selection.ancestry === 'hobgoblin' ||
        selection.ancestry === 'orc' ||
        selection.ancestry === 'leshy' ||
        selection.ancestry === 'lizardfolk' ||
        selection.ancestry === 'tripkee' ||
        selection.ancestry === 'nagaji' ||
        selection.ancestry === 'vishkanya' ||
        selection.ancestry === 'ghoran'
          ? 'green_skin'
          : 'humanoid',
    });
    ctx.putImageData(imageData, 0, 0);

    const swappedUrl = canvas.toDataURL('image/png');
    recoloredCache.set(cacheKey, swappedUrl);
    return swappedUrl;
  })().finally(() => {
    inflightCache.delete(cacheKey);
  });

  inflightCache.set(cacheKey, task);
  return task;
}

/** React hook returning the sliced, transparent, skin-swapped character standee PNG. */
export function usePcSprite(
  selection?: PcSpriteSelection,
  outputHeightPx = 320
): string | undefined {
  const key = selection
    ? `${selection.ancestry}_${selection.gender}:${selection.archetype}:${selection.skinTone}:${outputHeightPx}`
    : undefined;
  const [resolved, setResolved] = useState<{key:string;url:string|undefined}>();
  useEffect(() => {
    if (!selection || !key) return;
    let alive = true;
    resolvePcSpriteDataUrl(selection, outputHeightPx).then(
      url => { if (alive) setResolved({key,url}); },
      () => { if (alive) setResolved({key,url:undefined}); }
    );
    return () => { alive = false; };
  }, [key, outputHeightPx]);
  // Never show or commit an earlier selection while a new cutout is loading.
  return key ? recoloredCache.get(key) ?? (resolved?.key === key ? resolved.url : undefined) : undefined;
}
