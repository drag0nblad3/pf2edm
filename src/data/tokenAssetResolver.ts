import tokenValerosFullbody from '../assets/images/token_valeros_fullbody_1796067565456.webp';
import tokenKyraFullbody from '../assets/images/token_kyra_fullbody_1796067566533.webp';
import tokenEzrenFullbody from '../assets/images/token_ezren_fullbody_1796067567545.webp';
import tokenMerisielFullbody from '../assets/images/token_merisiel_fullbody_1796067568368.webp';
import tokenHarskFullbody from '../assets/images/token_harsk_fullbody.webp';
import tokenTaliaFullbody from '../assets/images/token_talia_fullbody.webp';
import tokenAmiriFullbody from '../assets/images/token_amiri_fullbody.webp';
import tokenSeelahFullbody from '../assets/images/token_seelah_fullbody.webp';
import tokenLemFullbody from '../assets/images/token_lem_fullbody.webp';
import tokenLiniFullbody from '../assets/images/token_lini_fullbody.webp';
import tokenSeoniFullbody from '../assets/images/token_seoni_fullbody.webp';
import tokenSajanFullbody from '../assets/images/token_sajan_fullbody.webp';
import tokenFumbusFullbody from '../assets/images/token_fumbus_fullbody.webp';
import tokenFeiyaFullbody from '../assets/images/token_feiya_fullbody.webp';
import tokenDroogamiFullbody from '../assets/images/token_droogami_fullbody.webp';
import tokenEmberwingFullbody from '../assets/images/token_emberwing_fullbody.webp';
import tokenBrambleFullbody from '../assets/images/token_bramble_fullbody.webp';
import tokenDajiFullbody from '../assets/images/token_daji_fullbody.webp';
import tokenHorseCompanionFullbody from '../assets/images/token_horse_companion_1796426846254.webp';
import tokenBirdCompanionFullbody from '../assets/images/token_bird_companion_1796429136402.webp';
import tokenBearCompanionFullbody from '../assets/images/token_bear_companion_1796429137920.webp';
import tokenBeastEidolonFullbody from '../assets/images/token_beast_eidolon_1796429139859.webp';
import tokenAngelEidolonFullbody from '../assets/images/token_angel_eidolon_1796429141920.webp';
import npcAmbrusValsin from '../assets/images/npc_ambrus_valsin_1796062574844.webp';
import npcTessaVane from '../assets/images/npc_tessa_vane_1796062575743.webp';
import npcMarcosFarabellus from '../assets/images/npc_marcos_farabellus_1796062577529.webp';
import npcKreightonShaine from '../assets/images/npc_kreighton_shaine_1796062577526.webp';
import npcSorrinaWestyr from '../assets/images/npc_sorrina_westyr_1796210132883.webp';
import npcDalenKorr from '../assets/images/npc_dalen_korr_1796209803344.webp';
import npcCalisroBenarry from '../assets/images/npc_calisro_benarry_1796209806180.webp';
import npcStellaFane from '../assets/images/npc_stella_fane_1796261763643.webp';
import npcNordenBalentiir from '../assets/images/npc_norden_balentiir_1796261764646.webp';
import npcDecemvirateEnvoy from '../assets/images/npc_decemvirate_envoy_1796262645294.webp';
import npcWatchClerkSela from '../assets/images/npc_watch_clerk_sela_1796322955199.webp';
import npcFreightClerkMarek from '../assets/images/npc_freight_clerk_marek_1796322955478.webp';
import npcReliefNera from '../assets/images/npc_relief_nera_1796322958814.webp';
import npcWardenTorren from '../assets/images/npc_warden_torren_1796322957318.webp';
import npcEscadarCommander from '../assets/images/npc_escadar_commander_1796328885029.webp';
import npcDwarvenArtificer from '../assets/images/npc_dwarven_artificer_1796331120471.webp';
import npcNexianEnvoy from '../assets/images/npc_nexian_envoy_1796331119910.webp';
import npcQuartermasterBreena from '../assets/images/npc_quartermaster_breena_1796333236298.webp';
import npcBargePilotOren from '../assets/images/npc_barge_pilot_oren_1796333239431.webp';
import npcCaravanHalrik from '../assets/images/npc_caravan_halrik_1796333239677.webp';
import npcTrackerYsra from '../assets/images/npc_tracker_ysra_1796333241270.webp';
import npcOysterBaron from '../assets/images/npc_oyster_baron_1796334962934.webp';
import npcShipwreckCartographer from '../assets/images/npc_shipwreck_cartographer_1796334964179.webp';
import npcEscadarWatchCaptain from '../assets/images/npc_escadar_watch_captain_1796334965003.webp';

import {resolveBroadTokenFallback,resolveStapleTokenFallback} from './tokenAssetFallback';
import {resolveEncounterTokenExpansion} from './tokenAssetCatalogExpansion';
import {resolveEncounterTokenEarly} from './tokenAssetEncounterEarly';
import {resolveEncounterTokenLate} from './tokenAssetEncounterLate';
import {resolveHoldingTokenAsset} from './artHolding/tokenArtHolding';
import {resolveEarlierActHoldingTokenAsset} from './artHolding/earlierActTokenArtHolding';
import {resolveEnemySpriteUrl} from './enemySpriteMap';

/**
 * Checks whether a portrait URL is legacy SVG code art so saved rosters
 * automatically upgrade to real generated artwork.
 */
export function isLegacyCodeArtUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('data:image/svg+xml');
}

/**
 * Resolves a real pre-generated full-body token or NPC portrait asset
 * for all 14 iconic characters, every encounter enemy, companions, and key NPCs.
 * Returns undefined for custom/unmatched characters (never produces code-drawn art).
 */
export function resolveGeneratedTokenUrl(input: {
  compendiumId?: string;
  id?: string;
  name?: string;
  className?: string;
  traits?: string[];
  role?: string;
}): string | undefined {
  const mappedEnemySprite = resolveEnemySpriteUrl(input.compendiumId);
  if (mappedEnemySprite) return mappedEnemySprite;

  const hay = `${input.id ?? ''} ${input.name ?? ''} ${input.className ?? ''} ${(input.traits ?? []).join(' ')} ${input.role ?? ''}`.toLowerCase();

  // All 14 Named Iconic PCs
  if (hay.includes('valeros')) return tokenValerosFullbody;
  if (hay.includes('kyra')) return tokenKyraFullbody;
  if (hay.includes('ezren')) return tokenEzrenFullbody;
  if (hay.includes('merisiel')) return tokenMerisielFullbody;
  if (hay.includes('harsk')) return tokenHarskFullbody;
  if (hay.includes('talia')) return tokenTaliaFullbody;
  if (hay.includes('amiri')) return tokenAmiriFullbody;
  if (hay.includes('seelah')) return tokenSeelahFullbody;
  if (hay.includes('iconic-lem') || /\blem\b/.test(hay)) return tokenLemFullbody;
  if (hay.includes('lini')) return tokenLiniFullbody;
  if (hay.includes('seoni')) return tokenSeoniFullbody;
  if (hay.includes('sajan')) return tokenSajanFullbody;
  if (hay.includes('fumbus')) return tokenFumbusFullbody;
  if (hay.includes('feiya')) return tokenFeiyaFullbody;

  // Custom PC Class Fallbacks (only when className is explicitly provided for a player character)
  const cls = (input.className ?? '').trim().toLowerCase();
  if (cls) {
    if (cls.includes('fighter') || cls.includes('magus')) return tokenValerosFullbody;
    if (cls.includes('cleric')) return tokenKyraFullbody;
    if (cls.includes('wizard') || cls.includes('thaumaturge')) return tokenEzrenFullbody;
    if (cls.includes('rogue') || cls.includes('swashbuckler')) return tokenMerisielFullbody;
    if (cls.includes('ranger')) return tokenHarskFullbody;
    if (cls.includes('barbarian')) return tokenAmiriFullbody;
    if (cls.includes('champion')) return tokenSeelahFullbody;
    if (cls.includes('bard')) return tokenLemFullbody;
    if (cls.includes('druid')) return tokenLiniFullbody;
    if (cls.includes('sorcerer') || cls.includes('kineticist')) return tokenSeoniFullbody;
    if (cls.includes('monk')) return tokenSajanFullbody;
    if (cls.includes('alchemist')) return tokenFumbusFullbody;
    if (cls.includes('witch')) return tokenFeiyaFullbody;
    if (cls.includes('summoner') || cls.includes('investigator')) return tokenTaliaFullbody;
    return tokenValerosFullbody;
  }

  // Companions, Eidolons & Familiars
  if (hay.includes('droogami') || hay.includes('snow leopard') || (hay.includes('cat') && hay.includes('companion'))) {
    return tokenDroogamiFullbody;
  }
  if (hay.includes('bramble') || hay.includes('badger')) {
    return tokenBrambleFullbody;
  }
  if (hay.includes('aurex') || hay.includes('emberwing') || hay.includes('dragon eidolon')) {
    return tokenEmberwingFullbody;
  }
  if (hay.includes('beast eidolon') || (hay.includes('vael') && hay.includes('eidolon'))) {
    return tokenBeastEidolonFullbody;
  }
  if (
    hay.includes('angel eidolon') ||
    hay.includes('seraphiel') ||
    hay.includes('celestial eidolon') ||
    (/\bangel(ic)?\b/.test(hay) && hay.includes('eidolon'))
  ) {
    return tokenAngelEidolonFullbody;
  }
  if (hay.includes('daji') || hay.includes('fox') || hay.includes('familiar')) {
    return tokenDajiFullbody;
  }
  if (
    hay.includes('horse') ||
    hay.includes('warhorse') ||
    hay.includes('pony') ||
    hay.includes('steed') ||
    hay.includes('destrier')
  ) {
    return tokenHorseCompanionFullbody;
  }
  if (
    /\bbird(s)?\b/.test(hay) ||
    hay.includes('hawk') ||
    hay.includes('falcon') ||
    hay.includes('eagle') ||
    hay.includes('owl') ||
    hay.includes('raven') ||
    hay.includes('raptor') ||
    (hay.includes('talon') && hay.includes('companion'))
  ) {
    return tokenBirdCompanionFullbody;
  }
  if (
    /\bbear(s)?\b/.test(hay) ||
    hay.includes('grizzly') ||
    hay.includes('ursine') ||
    (hay.includes('koda') && hay.includes('companion'))
  ) {
    return tokenBearCompanionFullbody;
  }

  // Named Lodge NPCs
  if (hay.includes('ambrus') || hay.includes('valsin')) return npcAmbrusValsin;
  if (hay.includes('tessa') || hay.includes('vane')) return npcTessaVane;
  if (hay.includes('marcos') || hay.includes('farabellus')) return npcMarcosFarabellus;
  if (hay.includes('kreighton') || hay.includes('shaine')) return npcKreightonShaine;
  if (hay.includes('sorrina') || hay.includes('westyr')) return npcSorrinaWestyr;
  if (hay.includes('dalen') || hay.includes('korr')) return npcDalenKorr;
  if (hay.includes('calisro') || hay.includes('benarry')) return npcCalisroBenarry;
  if (hay.includes('stella') || hay.includes('fane')) return npcStellaFane;
  if (hay.includes('norden') || hay.includes('balentiir')) return npcNordenBalentiir;
  if (hay.includes('decemvirate') || hay.includes('three deans')) return npcDecemvirateEnvoy;
  if (hay.includes('sela marr') || hay.includes('watch-clerk') || hay.includes('watch clerk')) return npcWatchClerkSela;
  if (hay.includes('marek pell') || hay.includes('freed-clerk') || hay.includes('freight clerk')) return npcFreightClerkMarek;
  if (hay.includes('nera voss') || hay.includes('relief-coordinator') || hay.includes('relief coordinator')) return npcReliefNera;
  if (hay.includes('warden torren') || hay.includes('road-warden') || hay.includes('road warden')) return npcWardenTorren;
  if (
    hay.includes('escadar watch') ||
    hay.includes('signal lieutenant') ||
    hay.includes('harbor lieutenant') ||
    hay.includes('escadar lieutenant')
  ) {
    return npcEscadarWatchCaptain;
  }
  if (
    hay.includes('escadar') ||
    hay.includes('signal commander') ||
    hay.includes('signal officer') ||
    hay.includes('semaphore officer') ||
    hay.includes('double-agent') ||
    hay.includes('double agent')
  ) {
    return npcEscadarCommander;
  }
  if (hay.includes('oyster baron') || hay.includes('oyster-baron') || hay.includes('diobel factor') || hay.includes('harbor factor')) {
    return npcOysterBaron;
  }
  if (hay.includes('shipwreck cartographer') || hay.includes('survey captain') || hay.includes('hydrographer') || hay.includes('pathfinder cartographer')) {
    return npcShipwreckCartographer;
  }
  if (hay.includes('dwarven artificer') || hay.includes('dwarf artificer') || hay.includes('smogstack artificer')) {
    return npcDwarvenArtificer;
  }
  if (hay.includes('nexian envoy') || hay.includes('nexian scholar') || hay.includes('quantium')) {
    return npcNexianEnvoy;
  }
  if (hay.includes('breena') || hay.includes('inf-s3-breena')) return npcQuartermasterBreena;
  if (hay.includes('barge-pilot oren') || hay.includes('barge pilot oren') || hay.includes('inf-s3-oren')) return npcBargePilotOren;
  if (hay.includes('halrik') || hay.includes('inf-s4-halrik')) return npcCaravanHalrik;
  if (hay.includes('ysra') || hay.includes('inf-s4-ysra')) return npcTrackerYsra;

  const campaignArt = resolveHoldingTokenAsset(hay) ??
    resolveEarlierActHoldingTokenAsset(hay) ??
    resolveEncounterTokenExpansion(hay);
  if (campaignArt) return campaignArt;
  // An unmodified species/role name should not inherit unrelated campaign art.
  const exactStaple = resolveStapleTokenFallback(input.name ?? input.id ?? '', true);
  if (exactStaple) return exactStaple;
  const existing = (
    resolveEncounterTokenEarly(hay) ??
    resolveEncounterTokenLate(hay)
  );
  // Retain bespoke campaign tokens, but improve previously generic atlas matches.
  if (!existing || /^sprite:\/\/bestiary\/(fb_|low_)/.test(existing)) {
    return resolveStapleTokenFallback(hay) ?? existing ?? resolveBroadTokenFallback(hay);
  }
  return existing;
}

