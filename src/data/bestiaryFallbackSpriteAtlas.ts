import sheetHumanoids from '../assets/images/bestiary_fallback_humanoids_1798399286767.webp';
import sheetFeyPlants from '../assets/images/bestiary_fallback_fey_plants_1798399286413.webp';
import sheetGiantsKin from '../assets/images/bestiary_fallback_giants_kin_1798399290403.webp';
import sheetDragonsBeasts from '../assets/images/bestiary_fallback_dragons_beasts_1798399291273.webp';
import sheetPlanarsFiends from '../assets/images/bestiary_fallback_planars_fiends_1798399292410.webp';
import sheetAberrationsConstructs from '../assets/images/bestiary_fallback_aberrations_constructs_1798399293470.webp';
import sheetLowCrDungeonPest from '../assets/images/bestiary_low_cr_dungeon_pest_1798409394274.webp';
import sheetLowCrWilderness from '../assets/images/bestiary_low_cr_wilderness_1798409394402.webp';
import sheetLowCrCreepy from '../assets/images/bestiary_low_cr_creepy_1798409396393.webp';
import sheetLowCrKin from '../assets/images/bestiary_low_cr_kin_1798409398802.webp';
import sheetLowCrPlanars from '../assets/images/bestiary_low_cr_planars_1798409399843.webp';
import sheetLowCrLvl3Bosses from '../assets/images/bestiary_low_cr_lvl3_bosses_1798409401999.webp';
import sheetBossesDragonsWyrms from '../assets/images/bestiary_bosses_dragons_wyrms.webp';
import sheetBossesFiendLords from '../assets/images/bestiary_bosses_fiend_lords.webp';
import sheetBossesTitansColossi from '../assets/images/bestiary_bosses_titans_colossi.webp';
import sheetBossesEldritchPlanar from '../assets/images/bestiary_bosses_eldritch_planar.webp';
import sheetBossesUndeadOverlords from '../assets/images/bestiary_bosses_undead_overlords.webp';
import sheetBossesMortalVillains from '../assets/images/bestiary_bosses_mortal_villains.webp';
import sheetMidCrDungeonIcons from '../assets/images/bestiary_mid_cr_dungeon_icons.webp';
import sheetMidCrMonstrousBeasts from '../assets/images/bestiary_mid_cr_monstrous_beasts.webp';
import sheetMidCrMythicKin from '../assets/images/bestiary_mid_cr_mythic_kin.webp';
import sheetMidCrElementalsGenies from '../assets/images/bestiary_mid_cr_elementals_genies.webp';
import sheetMidCrFiendsHorrors from '../assets/images/bestiary_mid_cr_fiends_horrors.webp';
import sheetMidCrConstructsRaiders from '../assets/images/bestiary_mid_cr_constructs_raiders.webp';
import sheetUndeadSkeletalLegion from '../assets/images/bestiary_undead_skeletal_legion.webp';
import sheetUndeadIncorporealHorrors from '../assets/images/bestiary_undead_incorporeal_horrors.webp';
import sheetUndeadLordsExotics from '../assets/images/bestiary_undead_lords_exotics.webp';
import sheetHumanoidsGuardsMercs from '../assets/images/bestiary_humanoids_guards_mercs.webp';
import sheetHumanoidsRoguesPirates from '../assets/images/bestiary_humanoids_rogues_pirates.webp';
import sheetHumanoidsCastersFolk from '../assets/images/bestiary_humanoids_casters_folk.webp';
import { removeBackdropToTransparentPng } from '../lib/portraitRenderer';
import {
  BESTIARY_FALLBACK_SHEET_METADATA,
  BESTIARY_FALLBACK_SPRITES,
  type BestiaryFallbackSheetId,
  type BestiaryFallbackSpriteId,
} from './bestiaryFallbackSpriteMetadata';

const SHEET_URLS: Readonly<Record<BestiaryFallbackSheetId, string>> = {
  'bestiary-fallback-humanoids': sheetHumanoids,
  'bestiary-fallback-fey-plants': sheetFeyPlants,
  'bestiary-fallback-giants-kin': sheetGiantsKin,
  'bestiary-fallback-dragons-beasts': sheetDragonsBeasts,
  'bestiary-fallback-planars-fiends': sheetPlanarsFiends,
  'bestiary-fallback-aberrations-constructs': sheetAberrationsConstructs,
  'bestiary-low-cr-dungeon-pest': sheetLowCrDungeonPest,
  'bestiary-low-cr-wilderness': sheetLowCrWilderness,
  'bestiary-low-cr-creepy': sheetLowCrCreepy,
  'bestiary-low-cr-kin': sheetLowCrKin,
  'bestiary-low-cr-planars': sheetLowCrPlanars,
  'bestiary-low-cr-lvl3-bosses': sheetLowCrLvl3Bosses,
  'bestiary-bosses-dragons-wyrms': sheetBossesDragonsWyrms,
  'bestiary-bosses-fiend-lords': sheetBossesFiendLords,
  'bestiary-bosses-titans-colossi': sheetBossesTitansColossi,
  'bestiary-bosses-eldritch-planar': sheetBossesEldritchPlanar,
  'bestiary-bosses-undead-overlords': sheetBossesUndeadOverlords,
  'bestiary-bosses-mortal-villains': sheetBossesMortalVillains,
  'bestiary-mid-cr-dungeon-icons': sheetMidCrDungeonIcons,
  'bestiary-mid-cr-monstrous-beasts': sheetMidCrMonstrousBeasts,
  'bestiary-mid-cr-mythic-kin': sheetMidCrMythicKin,
  'bestiary-mid-cr-elementals-genies': sheetMidCrElementalsGenies,
  'bestiary-mid-cr-fiends-horrors': sheetMidCrFiendsHorrors,
  'bestiary-mid-cr-constructs-raiders': sheetMidCrConstructsRaiders,
  'bestiary-undead-skeletal-legion': sheetUndeadSkeletalLegion,
  'bestiary-undead-incorporeal-horrors': sheetUndeadIncorporealHorrors,
  'bestiary-undead-lords-exotics': sheetUndeadLordsExotics,
  'bestiary-humanoids-guards-mercs': sheetHumanoidsGuardsMercs,
  'bestiary-humanoids-rogues-pirates': sheetHumanoidsRoguesPirates,
  'bestiary-humanoids-casters-folk': sheetHumanoidsCastersFolk,
};

const loadedSheetCache = new Map<BestiaryFallbackSheetId, Promise<HTMLImageElement | null>>();
const slicedSpriteCache = new Map<BestiaryFallbackSpriteId, string>();
const inflightSpriteCache = new Map<BestiaryFallbackSpriteId, Promise<string | null>>();

function loadSheetImage(sheetId: BestiaryFallbackSheetId): Promise<HTMLImageElement | null> {
  const existing = loadedSheetCache.get(sheetId);
  if (existing) return existing;

  const url = SHEET_URLS[sheetId];
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    if (typeof window === 'undefined' || !url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

  loadedSheetCache.set(sheetId, promise);
  return promise;
}

export async function resolveBestiarySpriteUrl(
  spriteId: BestiaryFallbackSpriteId
): Promise<string | null> {
  const cached = slicedSpriteCache.get(spriteId);
  if (cached) return cached;

  const inflight = inflightSpriteCache.get(spriteId);
  if (inflight) return inflight;

  const cell = BESTIARY_FALLBACK_SPRITES[spriteId];
  if (!cell) return null;

  const meta = BESTIARY_FALLBACK_SHEET_METADATA[cell.sheetId];
  const task = (async (): Promise<string | null> => {
    if (typeof document === 'undefined') return null;
    const img = await loadSheetImage(cell.sheetId);
    if (!img) return null;

    const cellW = img.width / meta.cols;
    const cellH = img.height / meta.rows;
    const padX = cellW * meta.insetRatio;
    const padTop = cellH * meta.insetRatio;
    const padBottom = cellH * (meta.bottomInsetRatio ?? meta.insetRatio);

    const sx = Math.round(cell.col * cellW + padX);
    const sy = Math.round(cell.row * cellH + padTop);
    const sw = Math.max(1, Math.round(cellW - padX * 2));
    const sh = Math.max(1, Math.round(cellH - padTop - padBottom));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const rawDataUrl = canvas.toDataURL('image/png');
    const transparentUrl = meta.alreadyTransparent ? rawDataUrl : await removeBackdropToTransparentPng(rawDataUrl, {
      tolerance: 36,
      featherRange: 26,
      maxDimension: 512,
    });
    const finalUrl = transparentUrl || rawDataUrl;
    slicedSpriteCache.set(spriteId, finalUrl);
    return finalUrl;
  })().finally(() => {
    inflightSpriteCache.delete(spriteId);
  });

  inflightSpriteCache.set(spriteId, task);
  return task;
}
